import json
from unittest.mock import MagicMock, patch
import pytest

from youtube_downloader.spotify import (
    extract_spotify_playlist_metadata,
    extract_spotify_track_info,
    is_valid_spotify_album_url,
    is_valid_spotify_collection_url,
    is_valid_spotify_playlist_url,
    is_valid_spotify_track_url,
)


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


def test_is_valid_spotify_playlist_and_album_urls():
    assert is_valid_spotify_playlist_url("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M") is True
    assert is_valid_spotify_playlist_url("https://open.spotify.com/intl-es/playlist/37i9dQZF1DXcBWIGoYBM5M?si=123") is True
    assert is_valid_spotify_playlist_url("spotify:playlist:37i9dQZF1DXcBWIGoYBM5M") is True
    assert is_valid_spotify_playlist_url("https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw") is False

    assert is_valid_spotify_album_url("https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw") is True
    assert is_valid_spotify_album_url("https://open.spotify.com/intl-de/album/5Z9iiGl2FcIfa3BMiv6OIw?si=xyz") is True
    assert is_valid_spotify_album_url("spotify:album:5Z9iiGl2FcIfa3BMiv6OIw") is True
    assert is_valid_spotify_album_url("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M") is False

    assert is_valid_spotify_collection_url("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M") is True
    assert is_valid_spotify_collection_url("https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw") is True
    assert is_valid_spotify_collection_url("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT") is False
    assert is_valid_spotify_collection_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ") is False


def test_extract_spotify_playlist_metadata_success():
    sample_spotdl_output = json.dumps([
        {
            "name": "Song One",
            "artists": ["Artist A"],
            "artist": "Artist A",
            "album_name": "Album X",
            "duration": 180,
            "year": 2021,
            "track_number": 1,
            "song_id": "track1111111111111111",
            "url": "https://open.spotify.com/track/track1111111111111111",
            "cover_url": "https://i.scdn.co/image/art1.jpg",
            "song_list": {
                "name": "My Great Playlist",
                "author": "Curator User",
                "url": "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
            },
        },
        {
            "name": "Song Two",
            "artists": ["Artist B", "Artist C"],
            "artist": "Artist B",
            "album_name": "Album Y",
            "duration": 240,
            "year": 2022,
            "track_number": 2,
            "song_id": "track2222222222222222",
            "url": "https://open.spotify.com/track/track2222222222222222",
            "cover_url": "https://i.scdn.co/image/art2.jpg",
            "song_list": {
                "name": "My Great Playlist",
                "author": "Curator User",
                "url": "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
            },
        },
    ])

    with patch("youtube_downloader.spotify.subprocess.run") as mock_run:
        mock_run.return_value = MagicMock(returncode=0, stdout=sample_spotdl_output, stderr="")
        manifest = extract_spotify_playlist_metadata("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M")

        assert manifest["title"] == "My Great Playlist"
        assert manifest["owner"] == "Curator User"
        assert manifest["track_count"] == 2
        assert manifest["cover_url"] == "https://i.scdn.co/image/art1.jpg"
        assert len(manifest["tracks"]) == 2

        t1 = manifest["tracks"][0]
        assert t1["title"] == "Song One"
        assert t1["artist"] == "Artist A"
        assert t1["duration_s"] == 180
        assert t1["url"] == "https://open.spotify.com/track/track1111111111111111"
        assert t1["cover_url"] == "https://i.scdn.co/image/art1.jpg"

        t2 = manifest["tracks"][1]
        assert t2["title"] == "Song Two"
        assert t2["artist"] == "Artist B"
        assert t2["duration_s"] == 240


def test_extract_spotify_album_info_success():
    sample_spotdl_output = json.dumps([
        {
            "name": "Track Alpha",
            "artists": ["The Band"],
            "artist": "The Band",
            "album_name": "The Masterpiece",
            "album_artist": "The Band",
            "duration": 195,
            "year": 2024,
            "track_number": 1,
            "song_id": "trackAlpha1111111111",
            "url": "https://open.spotify.com/track/trackAlpha1111111111",
            "cover_url": "https://i.scdn.co/image/album_art.jpg",
        }
    ])

    with patch("youtube_downloader.spotify.subprocess.run") as mock_run:
        mock_run.return_value = MagicMock(returncode=0, stdout=sample_spotdl_output, stderr="")
        manifest = extract_spotify_playlist_metadata("https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw")

        assert manifest["title"] == "The Masterpiece"
        assert manifest["owner"] == "The Band"
        assert manifest["track_count"] == 1
        assert manifest["cover_url"] == "https://i.scdn.co/image/album_art.jpg"
        assert manifest["tracks"][0]["title"] == "Track Alpha"

