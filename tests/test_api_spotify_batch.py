import pytest
from httpx import ASGITransport, AsyncClient
from unittest.mock import patch

from youtube_downloader.main import app


@pytest.mark.asyncio
async def test_batch_spotify_tracks_success():
    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            payload = {
                "urls": [
                    "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
                    "https://open.spotify.com/track/1111111111111111111111",
                ],
                "format": "mp3",
                "quality": "320k",
                "audio_only": False,
            }
            response = await client.post("/api/jobs/batch", json=payload)
            assert response.status_code == 201
            data = response.json()
            assert data["total_submitted"] == 2
            assert data["total_queued"] == 2
            assert data["total_failed"] == 0
            assert len(data["queued"]) == 2
            assert len(data["failed"]) == 0

            for job in data["queued"]:
                assert job["state"] == "PENDING"
                assert job["audio_only"] is True
                assert job["format"] == "mp3"
                assert job["quality"] == "320k"

            assert mock_enqueue.call_count == 2


@pytest.mark.asyncio
async def test_batch_mixed_youtube_spotify():
    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            payload = {
                "urls": [
                    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                    "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
                    "invalid-url",
                ],
                "format": "mp4",
                "quality": "best",
                "audio_only": False,
            }
            response = await client.post("/api/jobs/batch", json=payload)
            assert response.status_code == 201
            data = response.json()
            assert data["total_submitted"] == 3
            assert data["total_queued"] == 2
            assert data["total_failed"] == 1
            assert len(data["queued"]) == 2
            assert len(data["failed"]) == 1
            assert data["failed"][0]["url"] == "invalid-url"
            assert "Invalid YouTube or Spotify URL" in data["failed"][0]["error"]

            yt_job = [j for j in data["queued"] if "youtube" in j["url"]][0]
            spot_job = [j for j in data["queued"] if "spotify" in j["url"]][0]

            assert yt_job["audio_only"] is False
            assert yt_job["format"] == "mp4"
            assert spot_job["audio_only"] is True
            assert spot_job["format"] == "mp3"

            assert mock_enqueue.call_count == 2


@pytest.mark.asyncio
async def test_batch_spotify_playlist_url():
    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            payload = {
                "urls": [
                    "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
                ],
                "format": "flac",
                "quality": "best",
                "audio_only": False,
            }
            response = await client.post("/api/jobs/batch", json=payload)
            assert response.status_code == 201
            data = response.json()
            assert data["total_submitted"] == 1
            assert data["total_queued"] == 1
            assert data["total_failed"] == 0
            
            job = data["queued"][0]
            assert job["audio_only"] is True
            assert job["format"] == "flac"
            assert mock_enqueue.call_count == 1


@pytest.mark.asyncio
async def test_batch_spotify_album_url():
    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            payload = {
                "urls": [
                    "https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw",
                ],
                "format": "m4a",
                "quality": "256k",
                "audio_only": False,
            }
            response = await client.post("/api/jobs/batch", json=payload)
            assert response.status_code == 201
            data = response.json()
            assert data["total_submitted"] == 1
            assert data["total_queued"] == 1
            assert data["total_failed"] == 0
            
            job = data["queued"][0]
            assert job["audio_only"] is True
            assert job["format"] == "m4a"
            assert job["quality"] == "256k"
            assert mock_enqueue.call_count == 1


@pytest.mark.asyncio
async def test_batch_spotify_invalid_format_resolved():
    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            payload = {
                "urls": [
                    "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
                ],
                "format": "webm",
                "quality": "best",
                "audio_only": False,
            }
            response = await client.post("/api/jobs/batch", json=payload)
            assert response.status_code == 201
            data = response.json()
            assert data["total_queued"] == 1
            
            job = data["queued"][0]
            assert job["format"] == "mp3"
            assert mock_enqueue.call_count == 1
