import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SpotifyView } from './SpotifyView'

describe('SpotifyView Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('displays inline validation error for invalid Spotify URL', async () => {
    render(<SpotifyView />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })

    fireEvent.change(input, { target: { value: 'https://youtube.com/watch?v=123' } })
    fireEvent.click(inspectBtn)

    expect(await screen.findByText(/Invalid Spotify track URL/i)).toBeInTheDocument()
  })

  it('fetches real TrackMetadata from /api/spotify/info and displays title, artist, album, duration, and cover art', async () => {
    const mockTrack = {
      url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
      title: 'Never Gonna Give You Up',
      artist: 'Rick Astley',
      album: 'Whenever You Need Somebody',
      duration_s: 213,
      cover_url: 'https://i.scdn.co/image/mock-art.jpg',
      release_year: 1987,
      track_number: 1,
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockTrack,
    } as Response)

    render(<SpotifyView />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/spotify/info?url=' +
          encodeURIComponent('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT')
      )
    })

    expect(await screen.findByText('Never Gonna Give You Up')).toBeInTheDocument()
    expect(screen.getByText('Rick Astley')).toBeInTheDocument()
    expect(screen.getByText(/Whenever You Need Somebody/i)).toBeInTheDocument()
    expect(screen.getByText(/03:33/)).toBeInTheDocument()

    const coverImg = screen.getByAltText('Never Gonna Give You Up')
    expect(coverImg).toHaveAttribute('src', 'https://i.scdn.co/image/mock-art.jpg')
  })

  it('clicking queue download calls onQueueSpotifyJob with correct track parameters', async () => {
    const mockTrack = {
      url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
      title: 'Never Gonna Give You Up',
      artist: 'Rick Astley',
      album: 'Whenever You Need Somebody',
      duration_s: 213,
      cover_url: 'https://i.scdn.co/image/mock-art.jpg',
      release_year: 1987,
      track_number: 1,
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockTrack,
    } as Response)

    const onQueueMock = vi.fn().mockResolvedValue({})

    render(<SpotifyView onQueueSpotifyJob={onQueueMock} />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    const queueBtn = await screen.findByRole('button', { name: /Queue.*Download/i })
    fireEvent.click(queueBtn)

    await waitFor(() => {
      expect(onQueueMock).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
          title: 'Never Gonna Give You Up',
          uploader: 'Rick Astley',
          duration_s: 213,
          thumbnail: 'https://i.scdn.co/image/mock-art.jpg',
          audio_only: true,
        })
      )
    })
  })

  it('fetches playlist manifest from /api/spotify/playlist, renders all tracks with titles, artists, durations, and checkboxes', async () => {
    const mockPlaylist = {
      url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      title: 'Top Hits Playlist',
      owner: 'Spotify Curators',
      cover_url: 'https://i.scdn.co/image/playlist-cover.jpg',
      track_count: 2,
      tracks: [
        {
          url: 'https://open.spotify.com/track/track111111111111111122',
          title: 'Hit Song 1',
          artist: 'Pop Artist A',
          album: 'Album 1',
          duration_s: 180,
          cover_url: 'https://i.scdn.co/image/track1.jpg',
          release_year: 2023,
          track_number: 1,
        },
        {
          url: 'https://open.spotify.com/track/track222222222222222233',
          title: 'Hit Song 2',
          artist: 'Pop Artist B',
          album: 'Album 2',
          duration_s: 210,
          cover_url: 'https://i.scdn.co/image/track2.jpg',
          release_year: 2023,
          track_number: 2,
        },
      ],
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockPlaylist,
    } as Response)

    render(<SpotifyView />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/spotify/playlist?url=' +
          encodeURIComponent('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')
      )
    })

    expect(await screen.findByText('Top Hits Playlist')).toBeInTheDocument()
    expect(screen.getByText('Spotify Curators')).toBeInTheDocument()
    expect(screen.getByText('Hit Song 1')).toBeInTheDocument()
    expect(screen.getByText('Pop Artist A')).toBeInTheDocument()
    expect(screen.getByText(/03:00/)).toBeInTheDocument()
    expect(screen.getByText('Hit Song 2')).toBeInTheDocument()
    expect(screen.getByText('Pop Artist B')).toBeInTheDocument()
    expect(screen.getByText(/03:30/)).toBeInTheDocument()

    const checkboxes = screen.getAllByRole('checkbox')
    // Select all checkbox + 2 track checkboxes
    expect(checkboxes.length).toBeGreaterThanOrEqual(2)
  })

  it('allows toggling individual songs, select all, and deselect all', async () => {
    const mockPlaylist = {
      url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      title: 'Top Hits Playlist',
      owner: 'Spotify Curators',
      cover_url: 'https://i.scdn.co/image/playlist-cover.jpg',
      track_count: 2,
      tracks: [
        {
          url: 'https://open.spotify.com/track/track111111111111111122',
          title: 'Hit Song 1',
          artist: 'Pop Artist A',
          album: 'Album 1',
          duration_s: 180,
          cover_url: 'https://i.scdn.co/image/track1.jpg',
          release_year: 2023,
          track_number: 1,
        },
        {
          url: 'https://open.spotify.com/track/track222222222222222233',
          title: 'Hit Song 2',
          artist: 'Pop Artist B',
          album: 'Album 2',
          duration_s: 210,
          cover_url: 'https://i.scdn.co/image/track2.jpg',
          release_year: 2023,
          track_number: 2,
        },
      ],
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockPlaylist,
    } as Response)

    render(<SpotifyView />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Inspect/i }))

    expect(await screen.findByText('Top Hits Playlist')).toBeInTheDocument()

    // By default all are selected
    expect(screen.getByText(/2 of 2 selected/i)).toBeInTheDocument()

    // Deselect all
    const deselectBtn = screen.getByRole('button', { name: /^Deselect All$/i })
    fireEvent.click(deselectBtn)
    expect(screen.getByText(/0 of 2 selected/i)).toBeInTheDocument()

    // Select all
    const selectAllBtn = screen.getByRole('button', { name: /^Select All$/i })
    fireEvent.click(selectAllBtn)
    expect(screen.getByText(/2 of 2 selected/i)).toBeInTheDocument()

    // Toggle individual checkbox
    const trackCheckboxes = screen.getAllByRole('checkbox', { name: /Select .*/i })
    fireEvent.click(trackCheckboxes[0])
    expect(screen.getByText(/1 of 2 selected/i)).toBeInTheDocument()
  })

  it('clicking Queue Selected submits selected tracks and reports notice', async () => {
    const mockPlaylist = {
      url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      title: 'Top Hits Playlist',
      owner: 'Spotify Curators',
      cover_url: 'https://i.scdn.co/image/playlist-cover.jpg',
      track_count: 2,
      tracks: [
        {
          url: 'https://open.spotify.com/track/track111111111111111122',
          title: 'Hit Song 1',
          artist: 'Pop Artist A',
          album: 'Album 1',
          duration_s: 180,
          cover_url: 'https://i.scdn.co/image/track1.jpg',
          release_year: 2023,
          track_number: 1,
        },
        {
          url: 'https://open.spotify.com/track/track222222222222222233',
          title: 'Hit Song 2',
          artist: 'Pop Artist B',
          album: 'Album 2',
          duration_s: 210,
          cover_url: 'https://i.scdn.co/image/track2.jpg',
          release_year: 2023,
          track_number: 2,
        },
      ],
    }

    const onQueuePlaylistMock = vi.fn().mockResolvedValue({
      total_queued: 2,
      total_submitted: 2,
      total_failed: 0,
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockPlaylist,
    } as Response)

    render(<SpotifyView onQueueSpotifyPlaylist={onQueuePlaylistMock} />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Inspect/i }))

    expect(await screen.findByText('Top Hits Playlist')).toBeInTheDocument()

    const queueSelectedBtn = screen.getByRole('button', { name: /Queue Selected/i })
    fireEvent.click(queueSelectedBtn)

    await waitFor(() => {
      expect(onQueuePlaylistMock).toHaveBeenCalledWith(
        expect.objectContaining({
          videos: expect.arrayContaining([
            expect.objectContaining({
              url: 'https://open.spotify.com/track/track111111111111111122',
              title: 'Hit Song 1',
              uploader: 'Pop Artist A',
            }),
            expect.objectContaining({
              url: 'https://open.spotify.com/track/track222222222222222233',
              title: 'Hit Song 2',
              uploader: 'Pop Artist B',
            }),
          ]),
          format: 'mp3',
          quality: '320k',
          audio_only: true,
        })
      )
    })

    expect(await screen.findByText(/queued 2 spotify tracks/i)).toBeInTheDocument()
  })
})
