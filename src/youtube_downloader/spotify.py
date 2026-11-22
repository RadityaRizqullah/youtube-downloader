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
SPOTIFY_PLAYLIST_PATTERN = re.compile(
    r"^(https?://open\.spotify\.com/(intl-[a-z]{2}/)?playlist/|spotify:playlist:)([a-zA-Z0-9]{22})(\?.*)?$"
)
SPOTIFY_ALBUM_PATTERN = re.compile(
    r"^(https?://open\.spotify\.com/(intl-[a-z]{2}/)?album/|spotify:album:)([a-zA-Z0-9]{22})(\?.*)?$"
)

SUPPORTED_SPOTIFY_FORMATS = ("mp3", "flac", "m4a", "opus", "wav")
SUPPORTED_SPOTIFY_BITRATES = ("320k", "256k", "192k", "128k")


def resolve_spotify_format(fmt: str) -> str:
    return fmt if fmt in SUPPORTED_SPOTIFY_FORMATS else "mp3"


def is_valid_spotify_track_url(url: str) -> bool:
    return bool(SPOTIFY_TRACK_PATTERN.match(url.strip()))


def is_valid_spotify_playlist_url(url: str) -> bool:
    return bool(SPOTIFY_PLAYLIST_PATTERN.match(url.strip()))


def is_valid_spotify_album_url(url: str) -> bool:
    return bool(SPOTIFY_ALBUM_PATTERN.match(url.strip()))


def is_valid_spotify_collection_url(url: str) -> bool:
    u = url.strip()
    return bool(SPOTIFY_PLAYLIST_PATTERN.match(u) or SPOTIFY_ALBUM_PATTERN.match(u))


def get_spotdl_binary() -> str:
    local_bin = Path.home() / ".local" / "bin" / ("spotdl.exe" if sys.platform == "win32" else "spotdl")
    if local_bin.is_file():
        return str(local_bin)
    found = shutil.which("spotdl")
    if found:
        return found
    return "spotdl"


def kill_process_tree(proc: subprocess.Popen) -> None:
    try:
        if sys.platform == "win32":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                check=False,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            proc.terminate()
            try:
                proc.wait(timeout=2)
            except subprocess.TimeoutExpired:
                proc.kill()
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass


# ponytail: save to stdout parse JSON directly; upgrade to cached tokenized spotipy client if rate limits hit
def extract_spotify_track_metadata(url: str) -> dict[str, Any]:
    if not is_valid_spotify_track_url(url):
        raise ValueError("Invalid Spotify track URL format")

    cmd = [get_spotdl_binary(), "save", url, "--save-file", "-"]
    try:
        res = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=False,
        )
    except FileNotFoundError:
        raise ValueError("SpotDL binary not found. Please install SpotDL via uv tool install spotdl.")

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


extract_spotify_track_info = extract_spotify_track_metadata


# ponytail: save to stdout parse JSON directly; upgrade to cached tokenized spotipy client if rate limits hit
def extract_spotify_playlist_metadata(url: str) -> dict[str, Any]:
    if not is_valid_spotify_collection_url(url):
        raise ValueError("Invalid Spotify playlist or album URL format")

    cmd = [get_spotdl_binary(), "save", url, "--save-file", "-"]
    try:
        res = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=False,
        )
    except FileNotFoundError:
        raise ValueError("SpotDL binary not found. Please install SpotDL via uv tool install spotdl.")

    if res.returncode != 0:
        raise ValueError(f"SpotDL failed to fetch metadata: {res.stderr.strip() or 'Unknown error'}")

    raw = res.stdout.strip()
    idx = raw.find("[")
    last_idx = raw.rfind("]")
    if idx == -1 or last_idx == -1 or last_idx < idx:
        raise ValueError("No JSON metadata found in SpotDL output")

    try:
        data = json.loads(raw[idx : last_idx + 1])
    except Exception as exc:
        raise ValueError(f"Failed to parse SpotDL metadata JSON: {exc}")

    if not isinstance(data, list) or len(data) == 0:
        raise ValueError("Empty or invalid playlist/album metadata returned by SpotDL")

    tracks = []
    for item in data:
        if not isinstance(item, dict):
            continue
        tracks.append({
            "url": item.get("url") or "",
            "title": item.get("name") or "Unknown Title",
            "artist": item.get("artist") or (item.get("artists") and item["artists"][0]) or "Unknown Artist",
            "album": item.get("album_name") or "Unknown Album",
            "duration_s": int(item.get("duration") or 0),
            "cover_url": item.get("cover_url") or "",
            "release_year": int(item.get("year") or 0),
            "track_number": item.get("track_number"),
        })

    first = data[0] if data else {}
    is_album = is_valid_spotify_album_url(url)

    title = ""
    owner = ""
    if is_album:
        title = first.get("album_name") or "Spotify Album"
        owner = first.get("album_artist") or first.get("artist") or "Unknown Artist"
    else:
        song_list = first.get("song_list")
        if isinstance(song_list, dict):
            title = song_list.get("name") or ""
            owner = song_list.get("author") or song_list.get("owner") or ""
        if not title:
            title = "Spotify Playlist"
        if not owner:
            owner = first.get("artist") or "Spotify"

    cover_url = next((t["cover_url"] for t in tracks if t.get("cover_url")), "")

    return {
        "url": url,
        "title": title,
        "owner": owner,
        "cover_url": cover_url,
        "track_count": len(tracks),
        "tracks": tracks,
    }


# ponytail: CLI subprocess wrapper with stdout regex; upgrade to spotdl daemon if process spawning latency is high
def download_spotify_track(
    job: Any,
    out_dir: Path,
    loop: asyncio.AbstractEventLoop,
    cancel_event: threading.Event | None = None,
    db: Any = None,
) -> str:
    fmt = job.format if job.format in SUPPORTED_SPOTIFY_FORMATS else "mp3"
    bitrate = job.quality if job.quality in SUPPORTED_SPOTIFY_BITRATES else "320k"

    output_tmpl = str(out_dir / "{artist} - {title}.{output-ext}")
    cmd = [
        get_spotdl_binary(),
        "download",
        job.url,
        "--output",
        output_tmpl,
        "--format",
        fmt,
    ]
    # Only supply --bitrate for lossy formats (mp3, m4a, opus)
    if fmt in ("mp3", "m4a", "opus"):
        cmd.extend(["--bitrate", bitrate])

    cmd.append("--simple-tui")

    before_files = set(out_dir.glob(f"*.{fmt}")) if out_dir.exists() else set()

    try:
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
    except FileNotFoundError:
        raise RuntimeError("SpotDL executable not found. Ensure SpotDL is installed via uv tool install spotdl.")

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
                kill_process_tree(proc)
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

    # Find the newly created output file
    after_files = set(out_dir.glob(f"*.{fmt}")) if out_dir.exists() else set()
    new_files = after_files - before_files
    if new_files:
        return str(max(new_files, key=lambda p: p.stat().st_mtime))

    # Match by title among existing files
    clean_title = re.sub(r'[^\w\s-]', '', job.title or '').strip().lower()
    for p in after_files:
        if clean_title and clean_title in p.stem.lower():
            return str(p)

    raise RuntimeError(f"Downloaded Spotify track file (*.{fmt}) not found in {out_dir}")
