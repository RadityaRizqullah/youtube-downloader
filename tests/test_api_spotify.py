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


@pytest.mark.asyncio
async def test_spotify_playlist_endpoint_invalid_url():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/spotify/playlist", params={"url": "https://invalid.com/playlist"})
        assert response.status_code == 400
        assert "Invalid Spotify URL" in response.json()["detail"]


@pytest.mark.asyncio
async def test_spotify_playlist_endpoint_success():
    mock_manifest = {
        "url": "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
        "title": "Today's Top Hits",
        "owner": "Spotify",
        "cover_url": "https://i.scdn.co/image/cover.jpg",
        "track_count": 2,
        "tracks": [
            {
                "url": "https://open.spotify.com/track/1111111111111111111111",
                "title": "Song One",
                "artist": "Artist A",
                "album": "Album A",
                "duration_s": 200,
                "cover_url": "https://i.scdn.co/image/cover.jpg",
                "release_year": 2024,
                "track_number": 1,
            },
            {
                "url": "https://open.spotify.com/track/2222222222222222222222",
                "title": "Song Two",
                "artist": "Artist B",
                "album": "Album B",
                "duration_s": 180,
                "cover_url": "https://i.scdn.co/image/cover.jpg",
                "release_year": 2024,
                "track_number": 2,
            },
        ],
    }

    with patch("youtube_downloader.main.extract_spotify_playlist_metadata", return_value=mock_manifest):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get(
                "/api/spotify/playlist",
                params={"url": "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"},
            )
            assert response.status_code == 200
            data = response.json()
            assert data["title"] == "Today's Top Hits"
            assert data["track_count"] == 2
            assert len(data["tracks"]) == 2
            assert data["tracks"][0]["title"] == "Song One"
            assert data["tracks"][1]["artist"] == "Artist B"


@pytest.mark.asyncio
async def test_spotify_album_endpoint_success():
    mock_manifest = {
        "url": "https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw",
        "title": "Random Access Memories",
        "owner": "Daft Punk",
        "cover_url": "https://i.scdn.co/image/ram.jpg",
        "track_count": 1,
        "tracks": [
            {
                "url": "https://open.spotify.com/track/1111111111111111111111",
                "title": "Get Lucky",
                "artist": "Daft Punk",
                "album": "Random Access Memories",
                "duration_s": 248,
                "cover_url": "https://i.scdn.co/image/ram.jpg",
                "release_year": 2013,
                "track_number": 1,
            }
        ],
    }

    with patch("youtube_downloader.main.extract_spotify_playlist_metadata", return_value=mock_manifest):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get(
                "/api/spotify/playlist",
                params={"url": "https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw"},
            )
            assert response.status_code == 200
            data = response.json()
            assert data["title"] == "Random Access Memories"
            assert data["owner"] == "Daft Punk"
            assert data["track_count"] == 1


@pytest.mark.asyncio
async def test_multi_job_queue_expansion_for_spotify_playlist_selection():
    payload = {
        "videos": [
            {
                "url": "https://open.spotify.com/track/1111111111111111111111",
                "title": "Song One",
                "uploader": "Artist A",
                "duration_s": 200,
                "thumbnail": "https://i.scdn.co/image/cover1.jpg",
            },
            {
                "url": "https://open.spotify.com/track/2222222222222222222222",
                "title": "Song Two",
                "uploader": "Artist B",
                "duration_s": 180,
                "thumbnail": "https://i.scdn.co/image/cover2.jpg",
            },
        ],
        "format": "mp3",
        "quality": "320k",
        "audio_only": True,
    }

    with patch("youtube_downloader.main.queue_manager.enqueue") as mock_enqueue:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post("/api/jobs/playlist", json=payload)
            assert response.status_code == 201
            data = response.json()
            assert data["total_submitted"] == 2
            assert data["total_queued"] == 2
            assert data["total_failed"] == 0
            assert len(data["queued"]) == 2

            job_ids = [j["id"] for j in data["queued"]]
            assert len(job_ids) == 2
            assert mock_enqueue.call_count == 2

            db = SessionLocal()
            try:
                for j in data["queued"]:
                    db_job = db.query(DownloadJob).filter(DownloadJob.id == j["id"]).first()
                    assert db_job is not None
                    assert db_job.audio_only is True
                    assert db_job.format == "mp3"
                    assert db_job.state == JobState.PENDING.value
            finally:
                db.close()

