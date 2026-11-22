import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SpotifyView } from './SpotifyView'

describe('SpotifyView Component', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('displays inline validation error for invalid Spotify URL', async () => {
    render(<SpotifyView />)

    const input = screen.getByLabelText(/Spotify Track \/ Album \/ Playlist URL/i)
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

    const input = screen.getByLabelText(/Spotify Track \/ Album \/ Playlist URL/i)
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

    const input = screen.getByLabelText(/Spotify Track \/ Album \/ Playlist URL/i)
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
})
