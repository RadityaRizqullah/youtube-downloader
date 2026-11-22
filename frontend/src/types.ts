export type PlatformId = 'youtube' | 'spotify'

export interface PlatformConfig {
  id: PlatformId
  name: string
  tagline: string
  badge?: string
  status: 'active' | 'coming-soon'
  features: string[]
}

export interface VideoMetadata {
  url: string
  title: string
  uploader: string
  duration_s: number
  thumbnail: string
  available_qualities?: string[]
  is_live?: boolean
}

export interface PlaylistMetadata {
  url: string
  title: string
  uploader: string
  video_count: number
  videos: VideoMetadata[]
}

export interface TrackMetadata {
  url: string
  title: string
  artist: string
  album: string
  duration_s: number
  cover_url: string
  release_year: number
  track_number?: number
}

export type SpotifyTrackMetadata = TrackMetadata

export interface SpotifyPlaylistMetadata {
  url: string
  title: string
  owner: string
  cover_url: string
  track_count: number
  tracks: TrackMetadata[]
}
