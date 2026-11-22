from unittest.mock import patch
from httpx import ASGITransport, AsyncClient
import pytest
from youtube_downloader.database import SessionLocal
from youtube_downloader.main import app
from youtube_downloader.models import DownloadJob, JobState


@pytest.mark.asyncio
async def test_spotify_info_endpoint_invalid_url():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/spotify/info", params={"url": "https://invalid.com/song"})
        assert response.status_code == 400
        assert "Invalid Spotify URL" in response.json()["detail"]


@pytest.mark.asyncio
async def test_spotify_info_endpoint_success():
    mock_data = {
        "url": "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        "title": "Never Gonna Give You Up",
        "artist": "Rick Astley",
        "album": "Whenever You Need Somebody",
        "duration_s": 213,
        "cover_url": "https://i.scdn.co/image/sample.jpg",
        "release_year": 1987,
        "track_number": 1,
    }
    with patch("youtube_downloader.main.extract_spotify_track_info", return_value=mock_data):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get(
                "/api/spotify/info",
                params={"url": "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"},
            )
            assert response.status_code == 200
            data = response.json()
            assert data["title"] == "Never Gonna Give You Up"
            assert data["artist"] == "Rick Astley"
            assert data["album"] == "Whenever You Need Somebody"
            assert data["duration_s"] == 213
            assert data["cover_url"] == "https://i.scdn.co/image/sample.jpg"
            assert data["release_year"] == 1987


@pytest.mark.asyncio
async def test_create_spotify_download_job_persists_in_queue():
    payload = {
        "url": "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        "title": "Never Gonna Give You Up",
        "uploader": "Rick Astley",
        "duration_s": 213,
        "thumbnail": "https://i.scdn.co/image/sample.jpg",
        "format": "mp3",
        "quality": "320k",
        "audio_only": True,
    }
    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post("/api/jobs", json=payload)
            assert response.status_code == 201
            job_data = response.json()
            assert job_data["url"] == payload["url"]
            assert job_data["title"] == payload["title"]
            assert job_data["state"] == JobState.PENDING.value
            assert job_data["audio_only"] is True

            db = SessionLocal()
            try:
                persisted = db.query(DownloadJob).filter(DownloadJob.id == job_data["id"]).first()
                assert persisted is not None
                assert persisted.title == "Never Gonna Give You Up"
                assert persisted.state == JobState.PENDING.value
                mock_enqueue.assert_called_once_with(str(persisted.id))
            finally:
                db.close()
