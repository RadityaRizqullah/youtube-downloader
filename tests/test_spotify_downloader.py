import asyncio
from pathlib import Path
import threading
from unittest.mock import AsyncMock, MagicMock, patch
import uuid
import pytest
from youtube_downloader.database import SessionLocal
from youtube_downloader.downloader import run_download_job
from youtube_downloader.models import DownloadJob, JobState


def test_run_spotify_download_job_success(tmp_path):
    job_id = f"job-{uuid.uuid4()}"
    db = SessionLocal()
    job = DownloadJob(
        id=job_id,
        url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        title="Never Gonna Give You Up",
        uploader="Rick Astley",
        duration_s=213,
        thumbnail="https://i.scdn.co/image/sample.jpg",
        format="mp3",
        quality="320k",
        audio_only=True,
        state=JobState.PENDING.value,
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.close()

    broadcast_messages = []

    async def mock_broadcast(msg):
        broadcast_messages.append(msg)

    loop = asyncio.new_event_loop()

    # Simulate spotdl stdout lines
    stdout_lines = [
        "Processing query: https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT\n",
        "Rick Astley - Never Gonna Give You Up: Searching for song\n",
        "Rick Astley - Never Gonna Give You Up: Getting audio meta\n",
        "Rick Astley - Never Gonna Give You Up: Downloading\n",
        "Rick Astley - Never Gonna Give You Up: Embedding metadata\n",
        "Rick Astley - Never Gonna Give You Up: Done\n",
        "Downloaded \"Rick Astley - Never Gonna Give You Up\":\n",
        "https://music.youtube.com/watch?v=lYBUbBu4W08\n",
    ]

    expected_file = tmp_path / "Rick Astley - Never Gonna Give You Up.mp3"
    expected_file.write_text("dummy mp3 content")

    mock_proc = MagicMock()
    mock_proc.stdout = iter(stdout_lines)
    mock_proc.poll.return_value = 0
    mock_proc.wait.return_value = 0
    mock_proc.returncode = 0

    with patch("youtube_downloader.downloader.get_default_output_folder", return_value=tmp_path), \
         patch("youtube_downloader.spotify.subprocess.Popen", return_value=mock_proc) as mock_popen, \
         patch("youtube_downloader.downloader.manager.broadcast", side_effect=mock_broadcast):
        run_download_job(job_id, loop)
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    mock_popen.assert_called_once()
    called_cmd = mock_popen.call_args[0][0]
    assert "download" in called_cmd
    assert "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT" in called_cmd

    db = SessionLocal()
    try:
        updated_job = db.query(DownloadJob).filter(DownloadJob.id == job_id).first()
        assert updated_job is not None
        assert updated_job.state == JobState.DONE.value
        assert updated_job.progress == 100.0
        assert updated_job.output_path == str(expected_file)
    finally:
        db.close()

    states = [m["state"] for m in broadcast_messages]
    assert JobState.DOWNLOADING.value in states
    assert JobState.DONE.value in states


def test_run_spotify_download_job_cancelled(tmp_path):
    job_id = f"job-{uuid.uuid4()}"
    db = SessionLocal()
    job = DownloadJob(
        id=job_id,
        url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        title="Never Gonna Give You Up",
        uploader="Rick Astley",
        duration_s=213,
        thumbnail="https://i.scdn.co/image/sample.jpg",
        format="mp3",
        quality="320k",
        audio_only=True,
        state=JobState.PENDING.value,
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.close()

    cancel_event = threading.Event()
    cancel_event.set()

    mock_proc = MagicMock()
    mock_proc.stdout = iter(["Searching for song\n"])
    mock_proc.poll.return_value = None
    mock_proc.wait.return_value = -15
    mock_proc.returncode = -15

    loop = asyncio.new_event_loop()

    with patch("youtube_downloader.downloader.get_default_output_folder", return_value=tmp_path), \
         patch("youtube_downloader.spotify.subprocess.Popen", return_value=mock_proc):
        run_download_job(job_id, loop, cancel_event=cancel_event)
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    db = SessionLocal()
    try:
        updated_job = db.query(DownloadJob).filter(DownloadJob.id == job_id).first()
        assert updated_job is not None
        assert updated_job.state == JobState.CANCELLED.value
    finally:
        db.close()


def test_run_spotify_download_flac_omits_bitrate(tmp_path):
    job_id = f"job-{uuid.uuid4()}"
    db = SessionLocal()
    job = DownloadJob(
        id=job_id,
        url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        title="Never Gonna Give You Up",
        uploader="Rick Astley",
        duration_s=213,
        thumbnail="https://i.scdn.co/image/sample.jpg",
        format="flac",
        quality="best",
        audio_only=True,
        state=JobState.PENDING.value,
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.close()

    expected_file = tmp_path / "Rick Astley - Never Gonna Give You Up.flac"
    expected_file.write_text("dummy flac content")

    mock_proc = MagicMock()
    mock_proc.stdout = iter(["Done\n"])
    mock_proc.wait.return_value = 0
    mock_proc.returncode = 0

    loop = asyncio.new_event_loop()
    with patch("youtube_downloader.downloader.get_default_output_folder", return_value=tmp_path), \
         patch("youtube_downloader.downloader.manager.broadcast", new_callable=AsyncMock), \
         patch("youtube_downloader.spotify.manager.broadcast", new_callable=AsyncMock), \
         patch("youtube_downloader.spotify.subprocess.Popen", return_value=mock_proc) as mock_popen:
        run_download_job(job_id, loop)
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    called_cmd = mock_popen.call_args[0][0]
    assert "--format" in called_cmd
    assert "flac" in called_cmd
    assert "--bitrate" not in called_cmd


def test_run_spotify_download_file_not_found_raises(tmp_path):
    job_id = f"job-{uuid.uuid4()}"
    db = SessionLocal()
    job = DownloadJob(
        id=job_id,
        url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        title="Never Gonna Give You Up",
        uploader="Rick Astley",
        duration_s=213,
        thumbnail="https://i.scdn.co/image/sample.jpg",
        format="mp3",
        quality="320k",
        audio_only=True,
        state=JobState.PENDING.value,
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.close()

    mock_proc = MagicMock()
    mock_proc.stdout = iter(["Done\n"])
    mock_proc.wait.return_value = 0
    mock_proc.returncode = 0

    loop = asyncio.new_event_loop()
    with patch("youtube_downloader.downloader.get_default_output_folder", return_value=tmp_path), \
         patch("youtube_downloader.downloader.manager.broadcast", new_callable=AsyncMock), \
         patch("youtube_downloader.spotify.manager.broadcast", new_callable=AsyncMock), \
         patch("youtube_downloader.spotify.subprocess.Popen", return_value=mock_proc):
        run_download_job(job_id, loop)
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    db = SessionLocal()
    try:
        updated_job = db.query(DownloadJob).filter(DownloadJob.id == job_id).first()
        assert updated_job is not None
        assert updated_job.state == JobState.FAILED.value
        assert "not found" in (updated_job.error or "").lower()
    finally:
        db.close()
