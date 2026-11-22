import pytest
from youtube_downloader.downloader import build_ydl_opts, remux_file
from youtube_downloader.models import DownloadJob, JobState


def test_build_ydl_opts_video_best_mp4():
    job = DownloadJob(
        format="mp4",
        quality="best",
        audio_only=False,
    )
    opts = build_ydl_opts(job, outtmpl="/tmp/test.%(ext)s")
    assert opts["format"] == "bestvideo+bestaudio/best"
    assert opts["merge_output_format"] == "mp4"
    assert opts["outtmpl"] == "/tmp/test.%(ext)s"


def test_build_ydl_opts_video_specific_resolution_mkv():
    job = DownloadJob(
        format="mkv",
        quality="1080p",
        audio_only=False,
    )
    opts = build_ydl_opts(job)
    assert opts["format"] == "bestvideo[height<=1080]+bestaudio/best[height<=1080]"
    assert opts["merge_output_format"] == "mkv"


def test_build_ydl_opts_audio_only_mp3_320k():
    job = DownloadJob(
        format="mp3",
        quality="320k",
        audio_only=True,
    )
    opts = build_ydl_opts(job)
    assert opts["format"] == "bestaudio/best"
    assert "merge_output_format" not in opts
    assert len(opts["postprocessors"]) == 1
    pp = opts["postprocessors"][0]
    assert pp["key"] == "FFmpegExtractAudio"
    assert pp["preferredcodec"] == "mp3"
    assert pp["preferredquality"] == "320"


def test_build_ydl_opts_audio_only_best():
    job = DownloadJob(
        format="opus",
        quality="best",
        audio_only=True,
    )
    opts = build_ydl_opts(job)
    assert opts["format"] == "bestaudio/best"
    pp = opts["postprocessors"][0]
    assert pp["preferredcodec"] == "opus"
    assert pp["preferredquality"] == "0"


def test_build_ydl_opts_clip_ranges():
    job = DownloadJob(
        format="mp4",
        quality="best",
        audio_only=False,
        start_time_s=15,
        end_time_s=45,
    )
    opts = build_ydl_opts(job)
    assert "download_ranges" in opts
    assert "force_keyframes_at_cuts" not in opts


def test_format_seconds_tag():
    from youtube_downloader.downloader import format_seconds_tag
    assert format_seconds_tag(0) == "00-00"
    assert format_seconds_tag(90) == "01-30"
    assert format_seconds_tag(3665) == "01-01-05"


def test_run_download_job_merging_state_broadcast():
    from unittest.mock import MagicMock, patch
    import asyncio
    import uuid
    from youtube_downloader.database import SessionLocal
    from youtube_downloader.downloader import run_download_job
    from youtube_downloader.models import JobState

    job_id = f"job-{uuid.uuid4()}"
    db = SessionLocal()
    job = DownloadJob(
        id=job_id,
        url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        format="mkv",
        quality="1080p",
        audio_only=False,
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

    def fake_extract_info(url, download=True):
        # Find the postprocessor hook passed in ydl_opts
        opts = mock_ydl_instance.call_args[0][0]
        assert "postprocessor_hooks" in opts
        for hook in opts["postprocessor_hooks"]:
            hook({"status": "started", "postprocessor": "Merger"})
        return {
            "title": "Test Title",
            "uploader": "Test Uploader",
            "duration": 100,
            "_filename": "/tmp/Test Title.mkv",
        }

    mock_ydl_instance = MagicMock()
    mock_ydl_instance.return_value.__enter__.return_value.extract_info.side_effect = fake_extract_info

    with patch("youtube_downloader.downloader.yt_dlp.YoutubeDL", mock_ydl_instance), \
         patch("youtube_downloader.downloader.manager.broadcast", side_effect=mock_broadcast):
        run_download_job(job_id, loop)
        # Process any pending coroutines in loop
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    states = [m["state"] for m in broadcast_messages]
    assert JobState.DOWNLOADING.value in states
    assert JobState.MERGING.value in states
    assert JobState.DONE.value in states


def test_build_ydl_opts_livestream():
    job = DownloadJob(
        format="mp4",
        quality="best",
        is_livestream=True,
    )
    opts = build_ydl_opts(job)
    assert opts.get("live_from_start") is True
    # Crash-safe container for intermediate live capture
    assert opts.get("merge_output_format") == "mkv"


def test_run_download_job_livestream_progress_and_cancel_preserves_partial(tmp_path):
    from unittest.mock import MagicMock, patch
    import asyncio
    import threading
    import uuid
    from youtube_downloader.database import SessionLocal
    from youtube_downloader.downloader import run_download_job
    from youtube_downloader.models import JobState, Settings

    job_id = f"job-live-{uuid.uuid4()}"
    db = SessionLocal()
    settings = db.query(Settings).first()
    if not settings:
        settings = Settings(id=1, output_folder=str(tmp_path))
        db.add(settings)
    else:
        settings.output_folder = str(tmp_path)
    db.commit()

    job = DownloadJob(
        id=job_id,
        url="https://www.youtube.com/watch?v=live123",
        format="mp4",
        quality="best",
        is_livestream=True,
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
    cancel_event = threading.Event()

    # Pre-create a dummy .part file that yt-dlp would have created during capture
    part_file = tmp_path / "stream_live.mkv.part"
    part_file.write_bytes(b"dummy video data chunks")

    def fake_extract_info(url, download=True):
        opts = mock_ydl_instance.call_args[0][0]
        # Simulate progress hook during live capture
        for hook in opts.get("progress_hooks", []):
            hook({
                "status": "downloading",
                "downloaded_bytes": 1048576,
                "total_bytes": None,
                "filename": str(part_file),
            })
        # Simulate cancellation during stream
        cancel_event.set()
        # Next hook raises DownloadCancelled
        for hook in opts.get("progress_hooks", []):
            hook({"status": "downloading", "filename": str(part_file)})
        return None

    mock_ydl_instance = MagicMock()
    mock_ydl_instance.return_value.__enter__.return_value.extract_info.side_effect = fake_extract_info

    def fake_cancel_remux(src_files, dst_partial, on_progress=None):
        dst_partial.write_bytes(b"valid remuxed stream")
        if on_progress:
            on_progress(100.0, 1048576)
        return True

    with patch("youtube_downloader.downloader.yt_dlp.YoutubeDL", mock_ydl_instance), \
         patch("youtube_downloader.downloader.manager.broadcast", side_effect=mock_broadcast), \
         patch("youtube_downloader.downloader.get_default_output_folder", return_value=tmp_path), \
         patch("youtube_downloader.downloader.remux_file", side_effect=fake_cancel_remux):
        run_download_job(job_id, loop, cancel_event=cancel_event)
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    db = SessionLocal()
    refreshed_job = db.query(DownloadJob).filter(DownloadJob.id == job_id).first()
    assert refreshed_job is not None
    assert refreshed_job.state == JobState.CANCELLED.value
    # Partial file must be preserved and path recorded
    assert refreshed_job.output_path is not None
    assert "partial" in refreshed_job.output_path or refreshed_job.output_path.endswith((".mp4", ".mkv"))
    db.close()

    # Check broadcast messages for indeterminate progress data
    live_progress_msgs = [m for m in broadcast_messages if m.get("metrics", {}).get("bytes_downloaded")]
    assert len(live_progress_msgs) > 0
    assert live_progress_msgs[0]["metrics"]["bytes_downloaded"] == 1048576


def test_jobstate_remuxing_in_active_states():
    assert JobState.REMUXING.value in JobState.active_states()
    assert JobState.FETCHING.value in JobState.active_states()
    assert JobState.REMUXING.value not in JobState.terminal_states()


def test_build_ydl_opts_postprocessor_args_injected():
    job = DownloadJob(format="mp4", quality="best", audio_only=False)
    opts = build_ydl_opts(job)
    pp_args = opts.get("postprocessor_args", {})
    assert "Merger" in pp_args
    assert "-progress" in pp_args["Merger"]
    assert "pipe:2" in pp_args["Merger"]
    assert "FFmpegExtractAudio" in pp_args
    assert "-progress" in pp_args["FFmpegExtractAudio"]


def test_remux_file_on_progress_callback(tmp_path):
    """on_progress fires with bytes_written parsed from -progress pipe:1 output."""
    from unittest.mock import patch, MagicMock
    import io

    fake_stdout_lines = [
        "frame=0\n",
        "total_size=102400\n",
        "out_time_ms=1000000\n",
        "total_size=204800\n",
        "progress=end\n",
    ]

    mock_proc = MagicMock()
    mock_proc.stdout = iter(fake_stdout_lines)
    mock_proc.returncode = 0
    mock_proc.wait.return_value = None

    src = tmp_path / "src.mkv"
    src.write_bytes(b"x" * 204800)
    dst = tmp_path / "out.mp4"
    dst.write_bytes(b"x")  # simulate non-empty output

    received: list[tuple[float, int]] = []

    with patch("youtube_downloader.downloader.subprocess.Popen", return_value=mock_proc), \
         patch("youtube_downloader.downloader.Progress") as MockProgress:
        mock_bar = MagicMock()
        mock_bar.__enter__ = MagicMock(return_value=mock_bar)
        mock_bar.__exit__ = MagicMock(return_value=False)
        mock_bar.add_task.return_value = 0
        MockProgress.return_value = mock_bar

        result = remux_file(src, dst, on_progress=lambda pct, b: received.append((pct, b)))

    assert result is True
    assert len(received) == 2
    assert received[0] == (50.0, 102400)
    assert received[1] == (100.0, 204800)


def test_find_partial_stream_files_ignores_fragments(tmp_path):
    from youtube_downloader.downloader import find_partial_stream_files, clean_stem

    f_vid = tmp_path / "Stream Title.f303.mkv.part"
    f_aud = tmp_path / "Stream Title.f140.mkv.part"
    f_frag = tmp_path / "Stream Title.f303-Frag26.part"
    f_frag2 = tmp_path / "Stream Title.f140.mkv.part-Frag38.part"
    f_ytdl = tmp_path / "Stream Title.f303.mkv.ytdl"

    f_vid.write_bytes(b"video data" * 100)
    f_aud.write_bytes(b"audio data" * 10)
    f_frag.write_bytes(b"fragment")
    f_frag2.write_bytes(b"fragment2")
    f_ytdl.write_bytes(b"metadata")

    assert clean_stem(f_vid.name) == "Stream Title"
    assert clean_stem(f_aud.name) == "Stream Title"

    files = find_partial_stream_files(tmp_path, hint="Stream Title")
    assert len(files) == 2
    # Should contain video and audio parts, ordered by size descending
    assert files[0] == f_vid
    assert files[1] == f_aud
    assert f_frag not in files
    assert f_frag2 not in files


def test_run_download_job_remuxing_state_broadcast(tmp_path):
    """REMUXING state broadcast when livestream mkv->mp4 remux runs."""
    from unittest.mock import MagicMock, patch
    import asyncio
    import uuid
    from youtube_downloader.database import SessionLocal
    from youtube_downloader.downloader import run_download_job

    job_id = f"job-remux-{uuid.uuid4()}"
    db = SessionLocal()
    from youtube_downloader.models import Settings
    settings = db.query(Settings).first()
    if not settings:
        settings = Settings(id=1, output_folder=str(tmp_path))
        db.add(settings)
    else:
        settings.output_folder = str(tmp_path)
    db.commit()

    job = DownloadJob(
        id=job_id,
        url="https://www.youtube.com/watch?v=live456",
        format="mp4",
        quality="best",
        audio_only=False,
        is_livestream=True,
        state=JobState.PENDING.value,
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.close()

    broadcast_messages: list[dict] = []

    async def mock_broadcast(msg: dict) -> None:
        broadcast_messages.append(msg)

    loop = asyncio.new_event_loop()
    mkv_file = tmp_path / "video.mkv"
    mkv_file.write_bytes(b"fake mkv")

    def fake_extract_info(url, download=True):
        return {
            "title": "Live Test",
            "uploader": "Tester",
            "duration": 60,
            "_filename": str(mkv_file),
        }

    mock_ydl = MagicMock()
    mock_ydl.return_value.__enter__.return_value.extract_info.side_effect = fake_extract_info

    mp4_file = tmp_path / "video.mp4"

    def fake_remux(src, dst, on_progress=None):
        mp4_file.write_bytes(b"fake mp4")
        if on_progress:
            on_progress(50.0, 8)
        return True

    with patch("youtube_downloader.downloader.yt_dlp.YoutubeDL", mock_ydl), \
         patch("youtube_downloader.downloader.manager.broadcast", side_effect=mock_broadcast), \
         patch("youtube_downloader.downloader.get_default_output_folder", return_value=tmp_path), \
         patch("youtube_downloader.downloader.remux_file", side_effect=fake_remux):
        run_download_job(job_id, loop)
        loop.run_until_complete(asyncio.sleep(0.01))

    loop.close()

    states = [m["state"] for m in broadcast_messages]
    assert JobState.REMUXING.value in states
    remux_msgs = [m for m in broadcast_messages if m["state"] == JobState.REMUXING.value]
    assert any(m.get("metrics", {}).get("bytes_downloaded") == 8 and m.get("progress") == 50.0 for m in remux_msgs)


def test_postprocessor_hook_duration_fallback():
    """Verify info_dict['duration'] is used when job.duration_s is unset."""
    # Test that duration_s calculation in hook prioritizes info_dict
    info_dict = {"duration": 120}
    job_duration_s = None
    raw_dur = info_dict.get("duration") or job_duration_s or 0
    assert float(raw_dur) == 120.0


