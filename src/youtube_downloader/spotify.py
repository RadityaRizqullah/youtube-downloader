import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import threading
from typing import Any
import asyncio

from youtube_downloader.ws import manager

SPOTIFY_TRACK_PATTERN = re.compile(
    r"^(https?://open\.spotify\.com/(intl-[a-z]{2}/)?track/|spotify:track:)([a-zA-Z0-9]{22})(\?.*)?$"
)


def is_valid_spotify_track_url(url: str) -> bool:
    return bool(SPOTIFY_TRACK_PATTERN.match(url.strip()))


def get_spotdl_binary() -> str:
    found = shutil.which("spotdl")
    if found:
        return found
    local_bin = Path.home() / ".local" / "bin" / ("spotdl.exe" if sys.platform == "win32" else "spotdl")
    if local_bin.is_file():
        return str(local_bin)
    return "spotdl"


# ponytail: save to stdout parse JSON directly; upgrade to cached tokenized spotipy client if rate limits hit
def extract_spotify_track_info(url: str) -> dict[str, Any]:
    if not is_valid_spotify_track_url(url):
        raise ValueError("Invalid Spotify track URL format")

    cmd = [get_spotdl_binary(), "save", url, "--save-file", "-"]
    res = subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        raise ValueError(f"SpotDL failed to fetch metadata: {res.stderr.strip() or 'Unknown error'}")

    raw = res.stdout.strip()
    idx = raw.find("[")
    if idx == -1:
        raise ValueError("No JSON metadata found in SpotDL output")

    try:
        data = json.loads(raw[idx:])
    except Exception as exc:
        raise ValueError(f"Failed to parse SpotDL metadata JSON: {exc}")

    if not data or not isinstance(data, list):
        raise ValueError("Empty or invalid track metadata returned by SpotDL")

    track = data[0]
    return {
        "url": track.get("url") or url,
        "title": track.get("name") or "Unknown Title",
        "artist": track.get("artist") or (track.get("artists") and track["artists"][0]) or "Unknown Artist",
        "album": track.get("album_name") or "Unknown Album",
        "duration_s": int(track.get("duration") or 0),
        "cover_url": track.get("cover_url") or "",
        "release_year": int(track.get("year") or 0),
        "track_number": track.get("track_number"),
    }


# ponytail: CLI subprocess wrapper with stdout regex; upgrade to spotdl daemon if process spawning latency is high
def download_spotify_track(
    job: Any,
    out_dir: Path,
    loop: asyncio.AbstractEventLoop,
    cancel_event: threading.Event | None = None,
    db: Any = None,
) -> str | None:
    fmt = job.format if job.format in ("mp3", "flac", "m4a", "opus", "wav") else "mp3"
    bitrate = job.quality if job.quality in ("320k", "256k", "192k", "128k") else "320k"

    output_tmpl = str(out_dir / "{artist} - {title}.{output-ext}")
    cmd = [
        get_spotdl_binary(),
        "download",
        job.url,
        "--output",
        output_tmpl,
        "--format",
        fmt,
        "--bitrate",
        bitrate,
        "--simple-tui",
    ]

    before_files = set(out_dir.glob(f"*.{fmt}")) if out_dir.exists() else set()

    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    stage_progress = {
        "Searching for song": 15.0,
        "Getting audio meta": 30.0,
        "Downloading": 55.0,
        "Embedding metadata": 85.0,
        "Done": 100.0,
    }

    last_pct = 0.0

    if proc.stdout:
        for line in proc.stdout:
            if cancel_event and cancel_event.is_set():
                proc.terminate()
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    proc.kill()
                from youtube_downloader.downloader import DownloadCancelled
                raise DownloadCancelled("Job cancelled by user")

            for stage, pct in stage_progress.items():
                if stage in line and pct > last_pct:
                    last_pct = pct
                    if db:
                        job.progress = pct
                        db.commit()
                    asyncio.run_coroutine_threadsafe(
                        manager.broadcast({
                            "id": job.id,
                            "state": "DOWNLOADING",
                            "progress": pct,
                            "error": None,
                            "output_path": None,
                        }),
                        loop,
                    )
                    break

    ret = proc.wait()
    if cancel_event and cancel_event.is_set():
        from youtube_downloader.downloader import DownloadCancelled
        raise DownloadCancelled("Job cancelled by user")

    if ret != 0:
        raise RuntimeError(f"SpotDL subprocess exited with code {ret}")

    # Find the output file
    after_files = set(out_dir.glob(f"*.{fmt}")) if out_dir.exists() else set()
    new_files = after_files - before_files
    if new_files:
        return str(max(new_files, key=lambda p: p.stat().st_mtime))

    # Fallback to checking title match
    clean_title = re.sub(r'[^\w\s-]', '', job.title or '').strip().lower()
    for p in after_files:
        if clean_title and clean_title in p.stem.lower():
            return str(p)

    return str(next(iter(after_files))) if after_files else None

