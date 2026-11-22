import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SpotifyView } from './SpotifyView'

const mockPlaylistFixture = {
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

const defaultProps = {
  outputFolder: '~/Downloads',
  setOutputFolder: vi.fn(),
  maxConcurrency: 3,
  setMaxConcurrency: vi.fn(),
  filenameTemplate: '%(title)s.%(ext)s',
  setFilenameTemplate: vi.fn(),
  settingsAudioFormat: 'mp3',
  setSettingsAudioFormat: vi.fn(),
  settingsAudioBitrate: '320k',
  setSettingsAudioBitrate: vi.fn(),
  isSettingsSaving: false,
  settingsSuccessMsg: '',
  settingsErrorMsg: '',
  onSaveSettings: vi.fn(),
  onClearFeedback: vi.fn(),
}

describe('SpotifyView Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('displays inline validation error for invalid Spotify URL', async () => {
    render(<SpotifyView {...defaultProps} />)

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

    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url.toString().includes('/api/spotify/info')) {
        return Promise.resolve({ ok: true, json: async () => mockTrack } as Response)
      }
      if (url.toString().includes('open.spotify.com/oembed')) {
        return Promise.resolve({ ok: true, json: async () => ({ thumbnail_url: 'https://i.scdn.co/image/mock-art.jpg' }) } as Response)
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<SpotifyView {...defaultProps} />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    await waitFor(() => {
      expect(screen.getByText('Never Gonna Give You Up')).toBeInTheDocument()
    })

    expect(screen.getByText('Rick Astley')).toBeInTheDocument()
    expect(screen.getByText(/Album: Whenever You Need Somebody/i)).toBeInTheDocument()
    expect(screen.getByText(/Duration: 03:33/i)).toBeInTheDocument()

    const coverImg = screen.getByAltText('Never Gonna Give You Up')
    expect(coverImg).toHaveAttribute('src', 'https://i.scdn.co/image/mock-art.jpg')
  })

  it('calls onQueueSpotifyJob when "Queue Download" is clicked for a Spotify single track', async () => {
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

    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url.toString().includes('/api/spotify/info')) {
        return Promise.resolve({ ok: true, json: async () => mockTrack } as Response)
      }
      if (url.toString().includes('open.spotify.com/oembed')) {
        return Promise.resolve({ ok: true, json: async () => ({ thumbnail_url: 'https://i.scdn.co/image/mock-art.jpg' }) } as Response)
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    const mockQueueJob = vi.fn()
    render(<SpotifyView {...defaultProps} onQueueSpotifyJob={mockQueueJob} />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    await waitFor(() => {
      expect(screen.getByText('Never Gonna Give You Up')).toBeInTheDocument()
    })

    const queueBtn = screen.getByRole('button', { name: /Queue Download/i })
    fireEvent.click(queueBtn)

    await waitFor(() => {
      expect(mockQueueJob).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
          title: 'Never Gonna Give You Up',
          uploader: 'Rick Astley',
          format: 'mp3',
          quality: '320k',
          audio_only: true,
        })
      )
    })
  })

  it('fetches and displays Spotify playlist metadata with track selection', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url.toString().includes('/api/spotify/playlist')) {
        return Promise.resolve({ ok: true, json: async () => mockPlaylistFixture } as Response)
      }
      if (url.toString().includes('open.spotify.com/oembed')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ title: 'Top Hits Playlist', thumbnail_url: 'https://i.scdn.co/image/playlist-cover.jpg' }),
        } as Response)
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    render(<SpotifyView {...defaultProps} />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    await waitFor(() => {
      expect(screen.getByText('Top Hits Playlist')).toBeInTheDocument()
    })

    expect(screen.getByText('Spotify Curators')).toBeInTheDocument()
    expect(screen.getByText('2 tracks in manifest')).toBeInTheDocument()

    expect(screen.getByText('Hit Song 1')).toBeInTheDocument()
    expect(screen.getByText('Pop Artist A')).toBeInTheDocument()
    expect(screen.getByText('Hit Song 2')).toBeInTheDocument()
    expect(screen.getByText('Pop Artist B')).toBeInTheDocument()
  })

  it('queues selected tracks from a Spotify playlist', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url.toString().includes('/api/spotify/playlist')) {
        return Promise.resolve({ ok: true, json: async () => mockPlaylistFixture } as Response)
      }
      if (url.toString().includes('open.spotify.com/oembed')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ title: 'Top Hits Playlist', thumbnail_url: 'https://i.scdn.co/image/playlist-cover.jpg' }),
        } as Response)
      }
      return Promise.reject(new Error('Unknown URL'))
    })

    const mockQueuePlaylist = vi.fn()
    render(<SpotifyView {...defaultProps} onQueueSpotifyPlaylist={mockQueuePlaylist} />)

    const input = screen.getByLabelText(/Spotify Track URL/i)
    fireEvent.change(input, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    })

    const inspectBtn = screen.getByRole('button', { name: /Inspect/i })
    fireEvent.click(inspectBtn)

    await waitFor(() => {
      expect(screen.getByText('Top Hits Playlist')).toBeInTheDocument()
    })

    const queueBtn = screen.getByRole('button', { name: /Queue Selected \(2\)/i })
    fireEvent.click(queueBtn)

    await waitFor(() => {
      expect(mockQueuePlaylist).toHaveBeenCalledWith(
        expect.objectContaining({
          videos: expect.arrayContaining([
            expect.objectContaining({ url: 'https://open.spotify.com/track/track111111111111111122' }),
            expect.objectContaining({ url: 'https://open.spotify.com/track/track222222222222222233' }),
          ]),
          format: 'mp3',
          quality: '320k',
          audio_only: true,
        })
      )
    })
  })
})
