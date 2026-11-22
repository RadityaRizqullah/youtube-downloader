import json
from unittest.mock import MagicMock, patch
import pytest

from youtube_downloader.spotify import extract_spotify_track_info, is_valid_spotify_track_url


def test_is_valid_spotify_track_url():
    assert is_valid_spotify_track_url("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT") is True
    assert is_valid_spotify_track_url("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc123xyz") is True
    assert is_valid_spotify_track_url("http://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT") is True
    assert is_valid_spotify_track_url("spotify:track:4cOdK2wGLETKBW3PvgPWqT") is True

    # Invalid URLs
    assert is_valid_spotify_track_url("https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw") is False
    assert is_valid_spotify_track_url("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M") is False
    assert is_valid_spotify_track_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ") is False
    assert is_valid_spotify_track_url("not a url") is False


def test_extract_spotify_track_info_success():
    sample_spotdl_output = json.dumps([
        {
            "name": "Never Gonna Give You Up",
            "artists": ["Rick Astley"],
            "artist": "Rick Astley",
            "album_name": "Whenever You Need Somebody",
            "duration": 213,
            "year": 1987,
            "track_number": 1,
            "song_id": "4cOdK2wGLETKBW3PvgPWqT",
            "url": "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
            "cover_url": "https://i.scdn.co/image/ab67616d0000b273baf89eb11ec7c657805d2da0",
        }
    ])

    with patch("youtube_downloader.spotify.subprocess.run") as mock_run:
        mock_run.return_value = MagicMock(returncode=0, stdout=sample_spotdl_output, stderr="")
        data = extract_spotify_track_info("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")

        assert data["title"] == "Never Gonna Give You Up"
        assert data["artist"] == "Rick Astley"
        assert data["album"] == "Whenever You Need Somebody"
        assert data["duration_s"] == 213
        assert data["release_year"] == 1987
        assert data["cover_url"] == "https://i.scdn.co/image/ab67616d0000b273baf89eb11ec7c657805d2da0"
        assert data["url"] == "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"


def test_extract_spotify_track_info_subprocess_failure():
    with patch("youtube_downloader.spotify.subprocess.run") as mock_run:
        mock_run.return_value = MagicMock(returncode=1, stdout="", stderr="Error: Track not found")
        with pytest.raises(ValueError, match="SpotDL failed to fetch metadata"):
            extract_spotify_track_info("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")


def test_extract_spotify_track_binary_not_found():
    with patch("youtube_downloader.spotify.subprocess.run", side_effect=FileNotFoundError):
        with pytest.raises(ValueError, match="SpotDL binary not found"):
            extract_spotify_track_info("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")
