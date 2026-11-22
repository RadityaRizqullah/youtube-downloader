import json
from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from spotapi.models.catalogue.playlist_track import PlaylistTrack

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
    mock_track = MagicMock()
    mock_track.name = "Never Gonna Give You Up"
    mock_track.duration = MagicMock(total_milliseconds=213000)
    mock_track.track_number = 1
    
    mock_artist_profile = MagicMock()
    mock_artist_profile.name = "Rick Astley"
    mock_artist = MagicMock()
    mock_artist.profile = mock_artist_profile
    mock_track.first_artist = MagicMock()
    mock_track.first_artist.items = [mock_artist]
    mock_track.other_artists = None
    
    mock_album = MagicMock()
    mock_album.name = "Whenever You Need Somebody"
    mock_album.cover_art = MagicMock(sources=[MagicMock(url="https://i.scdn.co/image/ab67616d0000b273baf89eb11ec7c657805d2da0")])
    mock_album.date = MagicMock(year=1987)
    mock_track.album_of_track = mock_album

    with patch("youtube_downloader.spotify.Public.get_track", new_callable=AsyncMock) as mock_get_track:
        mock_get_track.return_value = mock_track
        data = extract_spotify_track_info("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")

        assert data["title"] == "Never Gonna Give You Up"
        assert data["artist"] == "Rick Astley"
        assert data["album"] == "Whenever You Need Somebody"
        assert data["duration_s"] == 213
        assert data["release_year"] == 1987
        assert data["cover_url"] == "https://i.scdn.co/image/ab67616d0000b273baf89eb11ec7c657805d2da0"
        assert data["url"] == "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"


def test_extract_spotify_track_info_subprocess_failure():
    with patch("youtube_downloader.spotify.Public.get_track", new_callable=AsyncMock) as mock_get_track:
        mock_get_track.side_effect = Exception("Track not found")
        with pytest.raises(ValueError, match="SpotAPI failed to fetch track metadata"):
            extract_spotify_track_info("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")


def test_extract_spotify_track_binary_not_found():
    with patch("youtube_downloader.spotify.Public.get_track", new_callable=AsyncMock) as mock_get_track:
        mock_get_track.side_effect = Exception("Network error")
        with pytest.raises(ValueError, match="SpotAPI failed to fetch track metadata"):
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
    mock_playlist = MagicMock()
    mock_playlist.name = "My Great Playlist"
    mock_owner_data = MagicMock()
    mock_owner_data.name = "Curator User"
    mock_owner_v2 = MagicMock()
    mock_owner_v2.data = mock_owner_data
    mock_playlist.owner_v2 = mock_owner_v2
    mock_playlist.images = MagicMock()
    mock_playlist.images.items = [MagicMock(sources=[MagicMock(url="https://i.scdn.co/image/art1.jpg")])]

    mock_track1 = MagicMock(spec=PlaylistTrack)
    mock_track1.name = "Song One"
    mock_track1.uri = "https://open.spotify.com/track/track1111111111111111"
    mock_track1.track_number = 1
    mock_track1.artists = MagicMock()
    artist1_profile = MagicMock()
    artist1_profile.name = "Artist A"
    mock_track1.artists.items = [MagicMock(profile=artist1_profile)]
    mock_track1.album_of_track = MagicMock(
        name="Album X",
        cover_art=MagicMock(sources=[MagicMock(url="https://i.scdn.co/image/art1.jpg")]),
    )
    mock_track1.duration = MagicMock(total_milliseconds=180000)

    mock_track2 = MagicMock(spec=PlaylistTrack)
    mock_track2.name = "Song Two"
    mock_track2.uri = "https://open.spotify.com/track/track2222222222222222"
    mock_track2.track_number = 2
    mock_track2.artists = MagicMock()
    artist2_profile = MagicMock()
    artist2_profile.name = "Artist B"
    mock_track2.artists.items = [MagicMock(profile=artist2_profile)]
    mock_track2.album_of_track = MagicMock(
        name="Album Y",
        cover_art=MagicMock(sources=[MagicMock(url="https://i.scdn.co/image/art2.jpg")]),
    )
    mock_track2.duration = MagicMock(total_milliseconds=240000)

    mock_entries = [
        MagicMock(item=mock_track1),
        MagicMock(item=mock_track2),
    ]

    async def mock_iter(*args, **kwargs):
        for entry in mock_entries:
            yield entry

    with patch("youtube_downloader.spotify.Public.get_playlist", new_callable=AsyncMock) as mock_get_playlist, \
         patch("youtube_downloader.spotify.Public.iter_playlist_items", side_effect=mock_iter):
        mock_get_playlist.return_value = mock_playlist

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
    mock_album = MagicMock()
    mock_album.name = "The Masterpiece"
    mock_album.cover_art = MagicMock(sources=[MagicMock(url="https://i.scdn.co/image/album_art.jpg")])
    mock_album.date = MagicMock(year=2024)
    mock_album.artists = MagicMock()
    album_artist_profile = MagicMock()
    album_artist_profile.name = "The Band"
    mock_album.artists.items = [MagicMock(profile=album_artist_profile)]

    mock_track = MagicMock()
    mock_track.name = "Track Alpha"
    mock_track.uri = "https://open.spotify.com/track/trackAlpha1111111111"
    mock_track.track_number = 1
    mock_track.duration = MagicMock(total_milliseconds=195000)
    mock_track.artists = MagicMock()
    track_artist_profile = MagicMock()
    track_artist_profile.name = "The Band"
    mock_track.artists.items = [MagicMock(profile=track_artist_profile)]

    mock_album.tracks = MagicMock()
    mock_album.tracks.items = [mock_track]

    with patch("youtube_downloader.spotify.Public.get_album", new_callable=AsyncMock) as mock_get_album:
        mock_get_album.return_value = mock_album

        manifest = extract_spotify_playlist_metadata("https://open.spotify.com/album/5Z9iiGl2FcIfa3BMiv6OIw")

        assert manifest["title"] == "The Masterpiece"
        assert manifest["owner"] == "The Band"
        assert manifest["track_count"] == 1
        assert manifest["cover_url"] == "https://i.scdn.co/image/album_art.jpg"
        assert manifest["tracks"][0]["title"] == "Track Alpha"

