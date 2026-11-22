import asyncio
from collections.abc import Callable
from pathlib import Path
import re
import shutil
import subprocess
import threading
import time
from typing import Any
import yt_dlp  # type: ignore[import-untyped]
from yt_dlp.utils import download_range_func  # type: ignore[import-untyped]
from rich.progress import Progress, BarColumn, TextColumn, TimeElapsedColumn

from sqlalchemy.orm import Session
from youtube_downloader.database import SessionLocal
from youtube_downloader.models import DownloadJob, JobState, Settings
from youtube_downloader.spotify import download_spotify_track, is_valid_spotify_track_url
from youtube_downloader.ws import manager


def clean_stem(name: str) -> str:
    """Extract clean title stem from a yt-dlp partial or format-tagged filename."""
    s = name
    if s.endswith(".part"):
        s = s[:-5]
    if s.endswith(".ytdl"):
        s = s[:-5]
    # Strip extension
    s = re.sub(r"\.(mkv|mp4|webm|m4a|ts|mp3|opus)$", "", s, flags=re.IGNORECASE)
    # Strip yt-dlp format tag (e.g. .f303, .f140, .f299)
    s = re.sub(r"\.f[a-zA-Z0-9_-]+$", "", s)
    return s.strip()


def find_partial_stream_files(out_dir: Path, hint: str | None = None) -> list[Path]:
    """Find the real partial stream files (.part) belonging to a job, ignoring temporary fragment chunks."""
    if not out_dir.exists():
        return []

    hint_stem = clean_stem(Path(hint).name) if hint else ""

    # Look for non-fragment .part files in out_dir
    candidates: list[Path] = []
    for p in out_dir.iterdir():
        if not p.is_file() or not p.name.endswith(".part"):
            continue
        # Exclude temporary DASH/HLS fragment chunks (e.g. -Frag26.part or .part-Frag38.part)
        if "-Frag" in p.name:
            continue
        if p.stat().st_size <= 0:
            continue
        candidates.append(p)

    if not candidates:
        return []

    if hint_stem:
        matched = [p for p in candidates if clean_stem(p.name) == hint_stem]
        if matched:
            candidates = matched

    # Sort so video streams come first, audio streams follow (or by size descending)
    candidates.sort(key=lambda p: p.stat().st_size, reverse=True)
    return candidates


def is_valid_media(path: Path) -> bool:
    """Verify with ffprobe if the container and streams are playable."""
    try:
        res = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", str(path)],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=False,
        )
        return res.returncode == 0
    except Exception:
        return False


def remux_file(
    src_paths: Path | list[Path],
    dst_path: Path,
    on_progress: Callable[[float, int], None] | None = None,
) -> bool:
    """Remux src_paths -> dst_path (stream copy). Calls on_progress(pct, bytes_written) live."""
    try:
        inputs = [src_paths] if isinstance(src_paths, Path) else src_paths
        if not inputs or not any(p.exists() and p.stat().st_size > 0 for p in inputs):
            return False

        cmd = ["ffmpeg", "-y"]
        for p in inputs:
            cmd.extend(["-i", str(p)])
        cmd.extend([
            "-c", "copy",
            "-progress", "pipe:1",
            "-nostats",
            str(dst_path),
        ])

        total_input_bytes = sum(p.stat().st_size for p in inputs if p.exists())

        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
        )
        if proc.stdout is None:
            return False
        with Progress(
            TextColumn("[bold cyan]Remuxing"),
            BarColumn(),
            TextColumn("{task.fields[info]}"),
            TimeElapsedColumn(),
        ) as bar:
            task = bar.add_task("remux", total=100.0, info="")
            for line in proc.stdout:
                line = line.strip()
                if line.startswith("total_size="):
                    try:
                        written = int(line.split("=", 1)[1])
                        pct = min(round(written / total_input_bytes * 100, 1), 100.0) if total_input_bytes > 0 else 0.0
                        bar.update(task, completed=pct, info=f"{written // 1024} KB ({pct:.1f}%)")
                        if on_progress:
                            on_progress(pct, written)
                    except ValueError:
                        pass
        proc.wait()
        valid = (proc.returncode == 0 or is_valid_media(dst_path)) and dst_path.exists() and dst_path.stat().st_size > 0
        return valid
    except Exception:
        return False


def cleanup_recording_artifacts(out_dir: Path, stem: str, keep_path: Path | None = None) -> None:
    """Remove leftover .part, .ytdl, and -Frag files for the given stem."""
    if not out_dir.exists() or not stem:
        return
    for p in out_dir.iterdir():
        if keep_path and p.resolve() == keep_path.resolve():
            continue
        if clean_stem(p.name) == stem:
            if p.name.endswith(".ytdl") or p.name.endswith(".part") or "-Frag" in p.name:
                try:
                    p.unlink(missing_ok=True)
                except Exception:
                    pass


def get_default_output_folder(db: Session | None = None) -> Path:
    close_db = False
    if db is None:
        db = SessionLocal()
        close_db = True
    try:
        settings = db.query(Settings).first()
        folder_str = settings.output_folder if settings and settings.output_folder else "~/Downloads/youtube-downloader"
        path = Path(folder_str).expanduser()
        path.mkdir(parents=True, exist_ok=True)
        return path
    finally:
        if close_db:
            db.close()


def format_seconds_tag(seconds: int) -> str:
    h = seconds // 3600
    m = (seconds % 3600) // 60
    s = seconds % 60
    if h > 0:
        return f"{h:02d}-{m:02d}-{s:02d}"
    return f"{m:02d}-{s:02d}"


def build_ydl_opts(job: DownloadJob, outtmpl: str | None = None, cookies_from_browser: str | None = None, cookies_file: str | None = None) -> dict[str, Any]:
    opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
    }
    if outtmpl:
        opts["outtmpl"] = outtmpl

    if cookies_file:
        opts["cookiefile"] = cookies_file
    elif cookies_from_browser:
        opts["cookiesfrombrowser"] = (cookies_from_browser,)

    if job.start_time_s is not None and job.end_time_s is not None:
        opts["download_ranges"] = download_range_func(None, [(job.start_time_s, job.end_time_s)])
        # ponytail: keyframe-copy trim (nearest keyframe); add force_keyframes_at_cuts=True only if frame-exact cuts are required (triggers full re-encode)

    if job.audio_only:
        opts["format"] = "bestaudio/best"
        codec = job.format if job.format in ("mp3", "m4a", "opus") else "mp3"
        quality_str = "0" if job.quality == "best" else job.quality.rstrip("k")
        opts["postprocessors"] = [{
            "key": "FFmpegExtractAudio",
            "preferredcodec": codec,
            "preferredquality": quality_str,
        }]
    else:
        container = job.format if job.format in ("mp4", "webm", "mkv", "ts") else "mp4"
        if job.is_livestream and container == "mp4":
            container = "mkv"
        opts["merge_output_format"] = container
        if job.quality == "best" or not job.quality:
            opts["format"] = "bestvideo+bestaudio/best"
        else:
            height = job.quality.rstrip("p")
            opts["format"] = f"bestvideo[height<={height}]+bestaudio/best[height<={height}]"

    if job.is_livestream:
        opts["live_from_start"] = True

    # Inject -progress pipe:2 into FFmpeg merge/extract calls so stderr carries
    # structured out_time_ms= lines for real-time progress tracking.
    opts["postprocessor_args"] = {
        "Merger": ["-progress", "pipe:2"],
        "FFmpegExtractAudio": ["-progress", "pipe:2"],
    }

    return opts


class DownloadCancelled(Exception):
    pass


class LivestreamLimitReached(Exception):
    pass


def run_download_job(
    job_id: str,
    loop: asyncio.AbstractEventLoop,
    cancel_event: threading.Event | None = None,
) -> None:
    db = SessionLocal()
    job: DownloadJob | None = None
    try:
        job = db.query(DownloadJob).filter(DownloadJob.id == job_id).first()
        if not job:
            return

        settings = db.query(Settings).first()
        out_dir = get_default_output_folder(db)
        tmpl = settings.filename_template if settings and settings.filename_template else "%(title)s.%(ext)s"
        cookies_from_browser = settings.cookies_from_browser if settings else None
        cookies_file = settings.cookies_file if settings else None
        p_tmpl = Path(tmpl)
        if (
            tmpl.startswith(("/", "\\"))
            or p_tmpl.is_absolute()
            or (len(tmpl) > 1 and tmpl[1] == ":")
            or ".." in p_tmpl.parts
        ):
            tmpl = "%(title)s.%(ext)s"

        if job.start_time_s is not None and job.end_time_s is not None:
            start_str = format_seconds_tag(job.start_time_s)
            end_str = format_seconds_tag(job.end_time_s)
            clip_suffix = f" [{start_str}_{end_str}]"
            if ".%(ext)s" in tmpl:
                tmpl = tmpl.replace(".%(ext)s", f"{clip_suffix}.%(ext)s")
            else:
                tmpl = f"{tmpl}{clip_suffix}"

        template = str(out_dir / tmpl)

        job.state = JobState.DOWNLOADING.value
        db.commit()

        asyncio.run_coroutine_threadsafe(
            manager.broadcast({
                "id": job.id,
                "state": job.state,
                "progress": job.progress,
                "error": None,
                "output_path": None,
            }),
            loop,
        )

        if is_valid_spotify_track_url(job.url):
            spotify_out_file = download_spotify_track(job, out_dir, loop, cancel_event, db)
            job.output_path = spotify_out_file
            job.state = JobState.DONE.value
            job.progress = 100.0
            db.commit()
            asyncio.run_coroutine_threadsafe(
                manager.broadcast({
                    "id": job.id,
                    "state": job.state,
                    "progress": 100.0,
                    "error": None,
                    "output_path": job.output_path,
                }),
                loop,
            )
            return

        final_path: list[str] = []
        last_download_file: list[str] = []
        _active_bars: list[Progress] = []
        _stderr_threads: list[threading.Thread] = []
        start_time = time.time()
        max_duration = job.max_duration_s or (settings.max_livestream_duration_s if settings else 14400)

        def progress_hook(d: dict[str, Any]) -> None:
            if not job:
                return
            if cancel_event and cancel_event.is_set():
                raise DownloadCancelled("Job cancelled by user")
            status = d.get("status")
            fn = d.get("filename")
            if fn:
                last_download_file.append(fn)

            if job.is_livestream:
                now = time.time()
                elapsed = int(now - start_time)
                if max_duration and elapsed >= max_duration:
                    raise LivestreamLimitReached(f"Maximum duration reached ({max_duration}s)")
                try:
                    free_bytes = shutil.disk_usage(out_dir).free
                    if free_bytes < 1024 * 1024 * 1024:
                        raise LivestreamLimitReached("Free disk space below 1 GB threshold")
                except Exception:
                    pass

                downloaded = int(d.get("downloaded_bytes") or 0)
                asyncio.run_coroutine_threadsafe(
                    manager.broadcast({
                        "id": job.id,
                        "state": JobState.DOWNLOADING.value,
                        "progress": 0.0,
                        "metrics": {
                            "bytes_downloaded": downloaded,
                            "elapsed_s": elapsed,
                        },
                        "error": None,
                        "output_path": None,
                    }),
                    loop,
                )
                return

            if status == "downloading":
                total = float(d.get("total_bytes") or d.get("total_bytes_estimate") or 0.0)
                downloaded_f = float(d.get("downloaded_bytes") or 0.0)
                pct = round((downloaded_f / total * 100), 1) if total > 0 else 0.0
                job.progress = pct
                db.commit()
                asyncio.run_coroutine_threadsafe(
                    manager.broadcast({
                        "id": job.id,
                        "state": JobState.DOWNLOADING.value,
                        "progress": pct,
                        "error": None,
                        "output_path": None,
                    }),
                    loop,
                )
            elif status == "finished":
                filename = d.get("filename")
                if filename:
                    final_path.append(filename)

        def postprocessor_hook(d: dict[str, Any]) -> None:
            if not job:
                return
            if cancel_event and cancel_event.is_set():
                raise DownloadCancelled("Job cancelled by user")
            status = d.get("status")
            if status == "started":
                job.state = JobState.MERGING.value
                db.commit()
                asyncio.run_coroutine_threadsafe(
                    manager.broadcast({
                        "id": job.id,
                        "state": JobState.MERGING.value,
                        "progress": 0.0,
                        "error": None,
                        "output_path": None,
                    }),
                    loop,
                )

                info_dict = d.get("info_dict") or {}
                raw_dur = info_dict.get("duration") or job.duration_s or 0
                duration_s = float(raw_dur)

                bar = Progress(
                    TextColumn("[bold cyan]{task.description}"),
                    BarColumn(),
                    TextColumn("{task.percentage:>5.1f}%"),
                    TimeElapsedColumn(),
                )
                pp_name = d.get("postprocessor", "FFmpeg")
                label = "Extracting audio" if "Audio" in pp_name else "Merging"
                merge_task = bar.add_task(label, total=100.0)
                bar.start()
                _active_bars.append(bar)

                def _read_ffmpeg_stderr(proc_stderr: Any) -> None:
                    for raw in proc_stderr:
                        line = raw.strip() if isinstance(raw, str) else raw.decode(errors="replace").strip()
                        if line.startswith("out_time_ms="):
                            try:
                                out_us = int(line.split("=", 1)[1])
                                out_s = out_us / 1_000_000
                                pct = min(round(out_s / duration_s * 100, 1), 100.0) if duration_s > 0 else 0.0
                                bar.update(merge_task, completed=pct)
                                asyncio.run_coroutine_threadsafe(
                                    manager.broadcast({
                                        "id": job.id,
                                        "state": JobState.MERGING.value,
                                        "progress": pct,
                                        "error": None,
                                        "output_path": None,
                                    }),
                                    loop,
                                )
                            except ValueError:
                                pass

                # yt-dlp exposes the FFmpeg subprocess handle via info_dict when
                # postprocessor_args injects -progress pipe:2; stderr is pipe:2 = fd 2.
                # ponytail: yt-dlp doesn't surface the Popen handle publicly; we hook
                # stderr via the info_dict's __ydl_params or fall back to no sub-progress.
                info_dict = d.get("info_dict") or {}
                ffmpeg_proc = info_dict.get("__ffmpeg_proc")
                if ffmpeg_proc and hasattr(ffmpeg_proc, "stderr") and ffmpeg_proc.stderr:
                    t = threading.Thread(
                        target=_read_ffmpeg_stderr,
                        args=(ffmpeg_proc.stderr,),
                        daemon=True,
                    )
                    t.start()
                    _stderr_threads.append(t)

            elif status == "finished":
                # Drain any running stderr threads before closing bars
                for t in _stderr_threads:
                    t.join(timeout=5)
                _stderr_threads.clear()
                for b in _active_bars:
                    b.stop()
                _active_bars.clear()

                info_dict = d.get("info_dict") or {}
                filename = info_dict.get("filepath") or d.get("filepath") or d.get("filename")
                if filename:
                    final_path.append(filename)

        ydl_opts = build_ydl_opts(job, outtmpl=template, cookies_from_browser=cookies_from_browser, cookies_file=cookies_file)
        ydl_opts.setdefault("progress_hooks", []).append(progress_hook)
        ydl_opts.setdefault("postprocessor_hooks", []).append(postprocessor_hook)

        if cancel_event and cancel_event.is_set():
            raise DownloadCancelled("Job cancelled by user")

        info: dict[str, Any] | None = None
        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(job.url, download=True)
        except (DownloadCancelled, LivestreamLimitReached):
            raise
        except Exception:
            if cancel_event and cancel_event.is_set():
                raise DownloadCancelled("Job cancelled by user")
            if job.is_livestream and ydl_opts.get("live_from_start"):
                ydl_opts["live_from_start"] = False
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    info = ydl.extract_info(job.url, download=True)
            else:
                raise

        if info:
            if not job.title:
                job.title = info.get("title")
            if not job.uploader:
                job.uploader = info.get("uploader")
            if not job.duration_s:
                job.duration_s = int(info.get("duration") or 0)
            if not job.thumbnail:
                job.thumbnail = info.get("thumbnail")

            out_file: str | None = None
            if final_path:
                out_file = final_path[-1]
            elif "_filename" in info:
                out_file = info["_filename"]

            if out_file and job.is_livestream and not job.audio_only and job.format == "mp4" and out_file.endswith(".mkv"):
                p_mkv = Path(out_file)
                p_mp4 = p_mkv.with_suffix(".mp4")
                job.state = JobState.REMUXING.value
                job.progress = 0.0
                db.commit()
                asyncio.run_coroutine_threadsafe(
                    manager.broadcast({
                        "id": job.id,
                        "state": JobState.REMUXING.value,
                        "progress": 0.0,
                        "error": None,
                        "output_path": None,
                    }),
                    loop,
                )

                def _remux_progress_done(pct: float, written: int) -> None:
                    job.progress = pct
                    asyncio.run_coroutine_threadsafe(
                        manager.broadcast({
                            "id": job.id,
                            "state": JobState.REMUXING.value,
                            "progress": pct,
                            "metrics": {"bytes_downloaded": written},
                            "error": None,
                            "output_path": None,
                        }),
                        loop,
                    )

                if remux_file(p_mkv, p_mp4, on_progress=_remux_progress_done):
                    try:
                        p_mkv.unlink(missing_ok=True)
                    except Exception:
                        pass
                    out_file = str(p_mp4)

            job.output_path = out_file

        if cancel_event and cancel_event.is_set():
            raise DownloadCancelled("Job cancelled by user")

        job.state = JobState.DONE.value
        job.progress = 100.0
        db.commit()

        asyncio.run_coroutine_threadsafe(
            manager.broadcast({
                "id": job.id,
                "state": job.state,
                "progress": 100.0,
                "error": None,
                "output_path": job.output_path,
            }),
            loop,
        )

    except DownloadCancelled:
        if job:
            job.state = JobState.CANCELLED.value
            job.error = "Cancelled by user"
            if job.is_livestream:
                hint = last_download_file[-1] if last_download_file else (job.title or "")
                stream_files = find_partial_stream_files(out_dir, hint)

                if stream_files:
                    job.state = JobState.REMUXING.value
                    job.progress = 0.0
                    db.commit()
                    asyncio.run_coroutine_threadsafe(
                        manager.broadcast({
                            "id": job.id,
                            "state": JobState.REMUXING.value,
                            "progress": 0.0,
                            "error": None,
                            "output_path": None,
                        }),
                        loop,
                    )

                    stem_clean = clean_stem(stream_files[0].name)
                    ext = job.format if job.format in ("mp4", "webm", "mkv", "mp3", "m4a", "opus") else "mkv"
                    dst_partial = out_dir / f"{stem_clean}_partial.{ext}"

                    def _cancel_remux_progress(pct: float, written: int) -> None:
                        job.progress = pct
                        asyncio.run_coroutine_threadsafe(
                            manager.broadcast({
                                "id": job.id,
                                "state": JobState.REMUXING.value,
                                "progress": pct,
                                "metrics": {"bytes_downloaded": written},
                                "error": None,
                                "output_path": None,
                            }),
                            loop,
                        )

                    if remux_file(stream_files, dst_partial, on_progress=_cancel_remux_progress):
                        cleanup_recording_artifacts(out_dir, stem_clean, keep_path=dst_partial)
                        job.output_path = str(dst_partial)
                        job.state = JobState.CANCELLED.value
                        job.progress = 100.0
                        job.error = "Cancelled by user (partial recording saved)"
                    else:
                        job.state = JobState.CANCELLED.value
                        job.progress = 0.0
                        job.error = "Cancelled by user (failed to finalize partial recording)"
            db.commit()
            asyncio.run_coroutine_threadsafe(
                manager.broadcast({
                    "id": job.id,
                    "state": job.state,
                    "progress": job.progress,
                    "error": job.error,
                    "output_path": job.output_path,
                }),
                loop,
            )
    except LivestreamLimitReached as lim_exc:
        if job:
            job.state = JobState.DONE.value
            job.error = str(lim_exc)
            job.progress = 100.0
            hint = last_download_file[-1] if last_download_file else (job.title or "")
            stream_files = find_partial_stream_files(out_dir, hint)

            if stream_files:
                job.state = JobState.REMUXING.value
                job.progress = 0.0
                db.commit()
                asyncio.run_coroutine_threadsafe(
                    manager.broadcast({
                        "id": job.id,
                        "state": JobState.REMUXING.value,
                        "progress": 0.0,
                        "error": None,
                        "output_path": None,
                    }),
                    loop,
                )

                stem_c = clean_stem(stream_files[0].name)
                ext = job.format if job.format in ("mp4", "webm", "mkv", "mp3", "m4a", "opus") else "mkv"
                final_dest = out_dir / f"{stem_c}.{ext}"

                def _limit_remux_progress(pct: float, written: int) -> None:
                    job.progress = pct
                    asyncio.run_coroutine_threadsafe(
                        manager.broadcast({
                            "id": job.id,
                            "state": JobState.REMUXING.value,
                            "progress": pct,
                            "metrics": {"bytes_downloaded": written},
                            "error": None,
                            "output_path": None,
                        }),
                        loop,
                    )

                if remux_file(stream_files, final_dest, on_progress=_limit_remux_progress):
                    cleanup_recording_artifacts(out_dir, stem_c, keep_path=final_dest)
                    job.output_path = str(final_dest)
                    job.state = JobState.DONE.value
                    job.progress = 100.0
                else:
                    job.state = JobState.FAILED.value
                    job.error = f"{lim_exc} (failed to finalize recording)"
            db.commit()
            asyncio.run_coroutine_threadsafe(
                manager.broadcast({
                    "id": job.id,
                    "state": job.state,
                    "progress": job.progress,
                    "error": job.error,
                    "output_path": job.output_path,
                }),
                loop,
            )
    except Exception as exc:
        if job:
            job.state = JobState.FAILED.value
            job.error = str(exc)
            db.commit()
            asyncio.run_coroutine_threadsafe(
                manager.broadcast({
                    "id": job.id,
                    "state": job.state,
                    "progress": job.progress,
                    "error": job.error,
                    "output_path": None,
                }),
                loop,
            )
    finally:
        db.close()
