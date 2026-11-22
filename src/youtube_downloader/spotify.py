import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import threading
from typing import Any
import asyncio

from spotapi import Public
from spotapi.models.catalogue.playlist_track import PlaylistTrack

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


async def _fetch_spotify_track_metadata(url: str) -> dict[str, Any]:
    """SpotAPI-based track fetch. No subprocess, no credentials."""
    if not is_valid_spotify_track_url(url):
        raise ValueError("Invalid Spotify track URL format")

    try:
        track = await Public.get_track(url)
        
        # Collect artist names from first_artist and other_artists
        artist_names_list = []
        if track.first_artist and track.first_artist.items:
            for artist in track.first_artist.items:
                if artist.profile:
                    artist_names_list.append(artist.profile.name)
        if track.other_artists and track.other_artists.items:
            for artist in track.other_artists.items:
                if artist.profile:
                    artist_names_list.append(artist.profile.name)
        
        artist_names = ", ".join(artist_names_list) if artist_names_list else "Unknown Artist"
        album_name = track.album_of_track.name if track.album_of_track else "Unknown Album"
        cover_url = ""
        if track.album_of_track and track.album_of_track.cover_art and track.album_of_track.cover_art.sources:
            cover_url = track.album_of_track.cover_art.sources[0].url
        release_year = 0
        if track.album_of_track and track.album_of_track.date:
            release_year = track.album_of_track.date.year or 0
        
        return {
            "url": url,
            "title": track.name or "Unknown Title",
            "artist": artist_names,
            "album": album_name,
            "duration_s": int(track.duration.total_milliseconds / 1000) if track.duration else 0,
            "cover_url": cover_url,
            "release_year": release_year,
            "track_number": track.track_number,
        }
    except Exception as exc:
        raise ValueError(f"SpotAPI failed to fetch track metadata: {exc}")


def extract_spotify_track_metadata(url: str) -> dict[str, Any]:
    """Synchronous wrapper for async SpotAPI call."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(_fetch_spotify_track_metadata(url))
    finally:
        loop.close()


extract_spotify_track_info = extract_spotify_track_metadata


async def _fetch_spotify_playlist_metadata(url: str) -> dict[str, Any]:
    """SpotAPI-based playlist/album fetch. No subprocess, no credentials for public playlists."""
    if not is_valid_spotify_collection_url(url):
        raise ValueError("Invalid Spotify playlist or album URL format")

    is_album = is_valid_spotify_album_url(url)

    def uri_to_url(uri: str) -> str:
        """Convert spotify:track:ID to https://open.spotify.com/track/ID"""
        if uri.startswith("spotify:track:"):
            track_id = uri.split(":")[-1]
            return f"https://open.spotify.com/track/{track_id}"
        return uri

    try:
        if is_album:
            album = await Public.get_album(url)
            tracks = []
            if album.tracks and album.tracks.items:
                for track in album.tracks.items:
                    artist_names = ", ".join(a.profile.name for a in track.artists.items if a.profile) if track.artists else "Unknown Artist"
                    tracks.append({
                        "url": uri_to_url(track.uri) if track.uri else "",
                        "title": track.name or "Unknown Title",
                        "artist": artist_names,
                        "album": album.name or "Unknown Album",
                        "duration_s": int(track.duration.total_milliseconds / 1000) if track.duration else 0,
                        "cover_url": album.cover_art.sources[0].url if album.cover_art and album.cover_art.sources else "",
                        "release_year": album.date.year if album.date else 0,
                        "track_number": track.track_number,
                    })

            owner = ", ".join(a.profile.name for a in album.artists.items if a.profile) if album.artists else "Unknown Artist"
            cover_url = album.cover_art.sources[0].url if album.cover_art and album.cover_art.sources else ""

            return {
                "url": url,
                "title": album.name or "Spotify Album",
                "owner": owner,
                "cover_url": cover_url,
                "track_count": len(tracks),
                "tracks": tracks,
            }
        else:
            playlist = await Public.get_playlist(url)
            tracks = []
            
            async for entry in Public.iter_playlist_items(url, limit=100):
                if entry.item and isinstance(entry.item, PlaylistTrack):
                    track = entry.item
                    artist_names = ", ".join(a.profile.name for a in track.artists.items if a.profile) if track.artists else "Unknown Artist"
                    album_name = track.album_of_track.name if track.album_of_track else "Unknown Album"
                    cover = ""
                    if track.album_of_track and track.album_of_track.cover_art and track.album_of_track.cover_art.sources:
                        cover = track.album_of_track.cover_art.sources[0].url
                    release_year = 0

                    tracks.append({
                        "url": uri_to_url(track.uri) if track.uri else "",
                        "title": track.name or "Unknown Title",
                        "artist": artist_names,
                        "album": album_name,
                        "duration_s": int(track.duration.total_milliseconds / 1000) if track.duration else 0,
                        "cover_url": cover,
                        "release_year": release_year,
                        "track_number": None,
                    })

            owner = playlist.owner_v2.data.name if playlist.owner_v2 and playlist.owner_v2.data else "Unknown"
            cover_url = playlist.images.items[0].sources[0].url if playlist.images and playlist.images.items and playlist.images.items[0].sources else ""

            return {
                "url": url,
                "title": playlist.name or "Spotify Playlist",
                "owner": owner,
                "cover_url": cover_url,
                "track_count": len(tracks),
                "tracks": tracks,
            }
    except Exception as exc:
        raise ValueError(f"SpotAPI failed to fetch metadata: {exc}")


def extract_spotify_playlist_metadata(url: str) -> dict[str, Any]:
    """Synchronous wrapper for async SpotAPI call."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(_fetch_spotify_playlist_metadata(url))
    finally:
        loop.close()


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

    raise RuntimeError(f"Downloaded Spotify track file (*.{fmt}) not found in {out_dir}. No new files detected.")
