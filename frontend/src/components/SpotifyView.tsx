import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Disc,
  Download,
  Eye,
  FileAudio,
  Loader2,
  Sliders,
} from 'lucide-react'
import { formatDuration, isValidSpotifyTrackUrl } from '../utils'
import type { TrackMetadata } from '../types'

interface SpotifyViewProps {
  onQueueSpotifyJob?: (jobData: {
    url: string
    title: string
    uploader: string
    duration_s: number
    thumbnail: string
    format: string
    quality: string
    audio_only: boolean
  }) => Promise<any> | void
}

export function SpotifyView({ onQueueSpotifyJob }: SpotifyViewProps) {
  const [spotifyUrl, setSpotifyUrl] = useState('')
  const [urlError, setUrlError] = useState('')
  const [extractError, setExtractError] = useState('')
  const [isInspecting, setIsInspecting] = useState(false)
  const [isQueueing, setIsQueueing] = useState(false)
  const [format, setFormat] = useState('mp3')
  const [quality, setQuality] = useState('320k')
  const [previewTrack, setPreviewTrack] = useState<TrackMetadata | null>(null)
  const [queueNotice, setQueueNotice] = useState('')

  const handlePreview = async () => {
    const trimmed = spotifyUrl.trim()
    if (!trimmed) {
      setUrlError('Spotify track URL is required')
      return
    }
    if (!isValidSpotifyTrackUrl(trimmed)) {
      setUrlError('Invalid Spotify track URL. Please enter a track link (e.g., https://open.spotify.com/track/...)')
      return
    }
    setUrlError('')
    setExtractError('')
    setQueueNotice('')
    setIsInspecting(true)

    try {
      const res = await fetch(`/api/spotify/info?url=${encodeURIComponent(trimmed)}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.detail || 'Failed to fetch Spotify track metadata')
      }
      const data: TrackMetadata = await res.json()
      setPreviewTrack(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching track info'
      setExtractError(msg)
    } finally {
      setIsInspecting(false)
    }
  }

  const handleQueueSpotify = async () => {
    if (!previewTrack) return
    setIsQueueing(true)
    setExtractError('')

    const chosenQuality = format === 'flac' || format === 'wav' ? 'best' : quality

    try {
      if (onQueueSpotifyJob) {
        await onQueueSpotifyJob({
          url: previewTrack.url,
          title: previewTrack.title,
          uploader: previewTrack.artist,
          duration_s: previewTrack.duration_s,
          thumbnail: previewTrack.cover_url,
          format,
          quality: chosenQuality,
          audio_only: true,
        })
      }
      setQueueNotice(
        `Spotify engine: "${previewTrack.title}" queued for download (${format.toUpperCase()} • ${chosenQuality}).`
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to queue download'
      setExtractError(msg)
    } finally {
      setIsQueueing(false)
    }
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* URL Input Form */}
      <div className="bg-zinc-900/90 border border-amber-500/20 rounded-2xl p-5 shadow-xl space-y-4">
        <label htmlFor="spotify-url" className="block text-sm font-medium text-zinc-200">
          Spotify Track URL
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              id="spotify-url"
              type="text"
              placeholder="Paste Spotify track link (e.g., https://open.spotify.com/track/...)"
              value={spotifyUrl}
              onChange={(e) => {
                setSpotifyUrl(e.target.value)
                if (urlError) setUrlError('')
              }}
              className={`w-full bg-zinc-950/80 border rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none transition ${
                urlError
                  ? 'border-rose-500 focus:ring-1 focus:ring-rose-500/40'
                  : 'border-zinc-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40'
              }`}
            />
          </div>
          <button
            type="button"
            onClick={handlePreview}
            disabled={isInspecting || !spotifyUrl.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-750 disabled:opacity-40 disabled:pointer-events-none rounded-xl text-sm font-medium text-amber-300 border border-amber-500/30 hover:border-amber-500/50 transition cursor-pointer"
          >
            {isInspecting ? (
              <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
            ) : (
              <Eye className="w-4 h-4 text-amber-400" />
            )}
            Inspect
          </button>
        </div>

        {urlError && (
          <p className="text-xs text-rose-400 flex items-center gap-1.5 pt-0.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{urlError}</span>
          </p>
        )}

        {extractError && (
          <div className="p-3 bg-rose-950/40 border border-rose-800/50 rounded-xl text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{extractError}</span>
          </div>
        )}

        {/* Audio Format & Quality Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/80">
          <div>
            <label htmlFor="spotify-format" className="block text-xs font-medium text-zinc-300 mb-1 flex items-center gap-1.5">
              <FileAudio className="w-3.5 h-3.5 text-amber-400" />
              Audio Format
            </label>
            <select
              id="spotify-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
            >
              <option value="mp3">MP3</option>
              <option value="flac">FLAC (Lossless)</option>
              <option value="m4a">M4A (AAC)</option>
              <option value="opus">Opus</option>
              <option value="wav">WAV (Uncompressed)</option>
            </select>
          </div>

          <div>
            <label htmlFor="spotify-quality" className="block text-xs font-medium text-zinc-300 mb-1 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-amber-400" />
              Bitrate Quality
            </label>
            <select
              id="spotify-quality"
              value={quality}
              disabled={format === 'flac' || format === 'wav'}
              onChange={(e) => setQuality(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 disabled:opacity-50"
            >
              {format === 'flac' || format === 'wav' ? (
                <option value="best">Lossless / Uncompressed</option>
              ) : (
                <>
                  <option value="320k">320 kbps (High Fidelity)</option>
                  <option value="256k">256 kbps (Standard)</option>
                  <option value="192k">192 kbps (Medium)</option>
                  <option value="128k">128 kbps (Compact)</option>
                </>
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Spotify Track Preview Card */}
      {previewTrack && (
        <div className="bg-zinc-900/90 border border-amber-500/30 rounded-2xl overflow-hidden shadow-2xl animate-in fade-in duration-200">
          <div className="sm:flex">
            <div className="sm:w-52 shrink-0 relative bg-zinc-950 flex items-center justify-center p-3 border-b sm:border-b-0 sm:border-r border-zinc-800/80">
              <div className="relative group w-36 h-36 rounded-xl overflow-hidden shadow-2xl border border-zinc-800">
                <img
                  src={previewTrack.cover_url}
                  alt={previewTrack.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Disc className="w-10 h-10 text-amber-400 animate-spin [animation-duration:8s]" />
                </div>
              </div>
            </div>

            <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-amber-400 mb-1">
                  <span>SPOTIFY MASTER</span>
                  <span>•</span>
                  <span>{previewTrack.release_year}</span>
                </div>
                <h2 className="font-bold text-zinc-100 text-lg leading-snug">
                  {previewTrack.title}
                </h2>
                <p className="text-sm text-zinc-400 mt-0.5">{previewTrack.artist}</p>
                <p className="text-xs text-zinc-500 mt-1">Album: {previewTrack.album}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-800/80">
                <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono">
                  <span>Duration: {formatDuration(previewTrack.duration_s)}</span>
                  <span>•</span>
                  <span className="text-amber-400 font-semibold uppercase">
                    {format === 'flac' || format === 'wav' ? format.toUpperCase() : `${format.toUpperCase()} ${quality}`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleQueueSpotify}
                  disabled={isQueueing}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none rounded-xl font-semibold text-sm text-zinc-950 transition shadow-gold-btn cursor-pointer"
                >
                  {isQueueing ? (
                    <Loader2 className="w-4 h-4 text-zinc-950 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 text-zinc-950" />
                  )}
                  Queue Download
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Queue Notice Feedback */}
      {queueNotice && (
        <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2.5 shadow-gold-glow">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{queueNotice}</span>
        </div>
      )}
    </div>
  )
}
