import { useState, useEffect, useRef } from 'react'
import {
  isValidYouTubeUrl,
  isPlaylistUrl,
  validateBatchUrls,
  extractVideoId,
  formatTimestamp,
  parseTimestamp,
} from './utils'
import {
  Film,
  Layers,
  ListVideo,
  Settings as SettingsIcon,
} from 'lucide-react'
import { DownloadQueue, type DownloadJob } from './DownloadQueue'
import { Header } from './components/Header'
import { PlatformSelector } from './components/PlatformSelector'
import { YouTubeView } from './components/YouTubeView'
import { SpotifyView } from './components/SpotifyView'
import { SettingsView } from './components/SettingsView'
import type { PlatformId, VideoMetadata, PlaylistMetadata } from './types'

export default function App() {
  const [activePlatform, setActivePlatform] = useState<PlatformId>('youtube')

  // YouTube single URL & metadata state
  const [url, setUrl] = useState('')
  const [urlError, setUrlError] = useState('')
  const [isTouched, setIsTouched] = useState(false)
  const [isFetchingMeta, setIsFetchingMeta] = useState(false)
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null)
  const [extractError, setExtractError] = useState('')
  const [jobs, setJobs] = useState<DownloadJob[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [ffmpegInstalled, setFfmpegInstalled] = useState<boolean | null>(null)
  const [ffmpegDismissed, setFfmpegDismissed] = useState(false)

  // Quality & Format selections
  const [audioOnly, setAudioOnly] = useState(false)
  const [videoFormat, setVideoFormat] = useState('mp4')
  const [videoQuality, setVideoQuality] = useState('best')
  const [audioFormat, setAudioFormat] = useState('mp3')
  const [audioBitrate, setAudioBitrate] = useState('best')

  // Clip state
  const [clipEnabled, setClipEnabled] = useState(false)
  const [clipStartSec, setClipStartSec] = useState(0)
  const [clipEndSec, setClipEndSec] = useState(0)
  const [clipStartStr, setClipStartStr] = useState('00:00')
  const [clipEndStr, setClipEndStr] = useState('00:00')
  const [clipError, setClipError] = useState('')
  const [isPlayingClip, setIsPlayingClip] = useState(false)
  const playerRef = useRef<any>(null)

  // Navigation mode
  const [activeTab, setActiveTab] = useState<'single' | 'batch' | 'playlist' | 'settings'>('single')

  // Settings state
  const [outputFolder, setOutputFolder] = useState('~/Downloads/youtube-downloader')
  const [maxConcurrency, setMaxConcurrency] = useState(3)
  const [filenameTemplate, setFilenameTemplate] = useState('%(title)s.%(ext)s')
  const [settingsVideoFormat, setSettingsVideoFormat] = useState('mp4')
  const [settingsVideoQuality, setSettingsVideoQuality] = useState('best')
  const [settingsAudioFormat, setSettingsAudioFormat] = useState('mp3')
  const [settingsAudioBitrate, setSettingsAudioBitrate] = useState('best')
  const [cookiesFromBrowser, setCookiesFromBrowser] = useState('')
  const [cookiesFile, setCookiesFile] = useState('')
  const [maxLivestreamDuration, setMaxLivestreamDuration] = useState(14400)
  const [maxLivestreamConcurrency, setMaxLivestreamConcurrency] = useState(1)
  const [isSettingsSaving, setIsSettingsSaving] = useState(false)
  const [settingsSuccessMsg, setSettingsSuccessMsg] = useState('')
  const [settingsErrorMsg, setSettingsErrorMsg] = useState('')

  // Batch Download state
  const [batchInput, setBatchInput] = useState('')
  const [isBatchSubmitting, setIsBatchSubmitting] = useState(false)
  const [batchSummary, setBatchSummary] = useState('')
  const [batchAudioOnly, setBatchAudioOnly] = useState(false)
  const [batchVideoFormat, setBatchVideoFormat] = useState('mp4')
  const [batchVideoQuality, setBatchVideoQuality] = useState('best')
  const [batchAudioFormat, setBatchAudioFormat] = useState('mp3')
  const [batchAudioBitrate, setBatchAudioBitrate] = useState('best')

  // Playlist Download state
  const [playlistUrl, setPlaylistUrl] = useState('')
  const [playlistUrlError, setPlaylistUrlError] = useState('')
  const [isPlaylistTouched, setIsPlaylistTouched] = useState(false)
  const [isFetchingPlaylist, setIsFetchingPlaylist] = useState(false)
  const [playlistMetadata, setPlaylistMetadata] = useState<PlaylistMetadata | null>(null)
  const [playlistExtractError, setPlaylistExtractError] = useState('')
  const [selectedVideoIndices, setSelectedVideoIndices] = useState<Set<number>>(new Set())
  const [isPlaylistSubmitting, setIsPlaylistSubmitting] = useState(false)
  const [playlistSummary, setPlaylistSummary] = useState('')
  const [playlistAudioOnly, setPlaylistAudioOnly] = useState(false)
  const [playlistVideoFormat, setPlaylistVideoFormat] = useState('mp4')
  const [playlistVideoQuality, setPlaylistVideoQuality] = useState('best')
  const [playlistAudioFormat, setPlaylistAudioFormat] = useState('mp3')
  const [playlistAudioBitrate, setPlaylistAudioBitrate] = useState('best')

  const batchValidation = validateBatchUrls(batchInput)
  const wsRef = useRef<WebSocket | null>(null)

  // Check backend health, FFmpeg, settings & load queue on startup
  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.ffmpeg === 'boolean') {
          setFfmpegInstalled(data.ffmpeg)
        }
      })
      .catch(() => {})

    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') {
          if (data.output_folder) setOutputFolder(data.output_folder)
          if (typeof data.max_concurrency === 'number') setMaxConcurrency(data.max_concurrency)
          if (data.filename_template) setFilenameTemplate(data.filename_template)
          if (data.default_format) {
            setSettingsVideoFormat(data.default_format)
            setVideoFormat(data.default_format)
            setBatchVideoFormat(data.default_format)
            setPlaylistVideoFormat(data.default_format)
          }
          if (data.default_quality) {
            setSettingsVideoQuality(data.default_quality)
            setVideoQuality(data.default_quality)
            setBatchVideoQuality(data.default_quality)
            setPlaylistVideoQuality(data.default_quality)
          }
          if (data.default_audio_format) {
            setSettingsAudioFormat(data.default_audio_format)
            setAudioFormat(data.default_audio_format)
            setBatchAudioFormat(data.default_audio_format)
            setPlaylistAudioFormat(data.default_audio_format)
          }
          if (data.default_audio_quality) {
            setSettingsAudioBitrate(data.default_audio_quality)
            setAudioBitrate(data.default_audio_quality)
            setBatchAudioBitrate(data.default_audio_quality)
            setPlaylistAudioBitrate(data.default_audio_quality)
          }
          setCookiesFromBrowser(data.cookies_from_browser ?? '')
          setCookiesFile(data.cookies_file ?? '')
          if (typeof data.max_livestream_duration_s === 'number') {
            setMaxLivestreamDuration(data.max_livestream_duration_s)
          }
          if (typeof data.max_livestream_concurrency === 'number') {
            setMaxLivestreamConcurrency(data.max_livestream_concurrency)
          }
        }
      })
      .catch(() => {})

    fetch('/api/jobs')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setJobs(data)
        }
      })
      .catch(() => {})
  }, [])

  // Listen for job refresh events from child components
  useEffect(() => {
    const handleRefresh = () => {
      fetch('/api/jobs')
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setJobs(data)
          }
        })
        .catch(() => {})
    }
    window.addEventListener('refreshJobs', handleRefresh)
    return () => window.removeEventListener('refreshJobs', handleRefresh)
  }, [])

  // Setup WebSocket connection for real-time progress updates
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws/jobs`
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onmessage = (event) => {
      try {
        const update = JSON.parse(event.data)
        setJobs((prev) =>
          prev.map((j) =>
            j.id === update.id
              ? {
                  ...j,
                  state: update.state,
                  progress: update.progress,
                  error: update.error,
                  output_path: update.output_path ?? j.output_path,
                  metrics: update.metrics ?? j.metrics,
                }
              : j
          )
        )
      } catch (e) {
        console.error('Failed to parse WebSocket message', e)
      }
    }

    return () => {
      ws.close()
    }
  }, [])

  const handleUrlChange = (value: string) => {
    setUrl(value)
    if (isPlaylistUrl(value)) {
      setActivePlatform('youtube')
      setActiveTab('playlist')
      setPlaylistUrl(value)
      fetchPlaylistMetadata(value)
      return
    }
    if (isTouched) {
      validateUrl(value)
    }
  }

  const validateUrl = (value: string): boolean => {
    const trimmed = value.trim()
    if (!trimmed) {
      setUrlError('URL is required')
      return false
    }
    if (!isValidYouTubeUrl(trimmed)) {
      setUrlError('Please enter a valid YouTube video URL')
      return false
    }
    setUrlError('')
    return true
  }

  const handleBlur = () => {
    setIsTouched(true)
    validateUrl(url)
  }

  const fetchMetadata = async (targetUrl = url) => {
    setIsTouched(true)
    if (!validateUrl(targetUrl)) return

    setIsFetchingMeta(true)
    setExtractError('')
    setMetadata(null)

    try {
      const res = await fetch(`/api/info?url=${encodeURIComponent(targetUrl.trim())}`)
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Failed to fetch video preview')
      }
      const data: VideoMetadata = await res.json()
      setMetadata(data)
      setClipEnabled(false)
      setClipStartSec(0)
      setClipStartStr('00:00')
      const dur = data.duration_s || 60
      setClipEndSec(dur)
      setClipEndStr(formatTimestamp(dur))
      setClipError('')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error fetching metadata'
      setExtractError(message)
    } finally {
      setIsFetchingMeta(false)
    }
  }

  const validateClip = (start: number, end: number, duration: number): string => {
    if (isNaN(start) || isNaN(end)) return 'Invalid timestamp format'
    if (start < 0) return 'Start time cannot be negative'
    if (end <= start) return 'End time must be after start time'
    if (end - start < 1) return 'Clip must be at least 1 second'
    if (duration > 0 && end > duration) return 'End time cannot exceed video duration'
    return ''
  }

  const handleClipStartChange = (val: string) => {
    setClipStartStr(val)
    const parsed = parseTimestamp(val)
    if (parsed !== null) {
      setClipStartSec(parsed)
      setClipError(validateClip(parsed, clipEndSec, metadata?.duration_s || 0))
    } else {
      setClipError('Invalid start time (use MM:SS or HH:MM:SS)')
    }
  }

  const handleClipEndChange = (val: string) => {
    setClipEndStr(val)
    const parsed = parseTimestamp(val)
    if (parsed !== null) {
      setClipEndSec(parsed)
      setClipError(validateClip(clipStartSec, parsed, metadata?.duration_s || 0))
    } else {
      setClipError('Invalid end time (use MM:SS or HH:MM:SS)')
    }
  }

  const handleStartSliderChange = (sec: number) => {
    setClipStartSec(sec)
    setClipStartStr(formatTimestamp(sec))
    setClipError(validateClip(sec, clipEndSec, metadata?.duration_s || 0))
  }

  const handleEndSliderChange = (sec: number) => {
    setClipEndSec(sec)
    setClipEndStr(formatTimestamp(sec))
    setClipError(validateClip(clipStartSec, sec, metadata?.duration_s || 0))
  }

  const handleSetCurrentAsStart = () => {
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        const curr = Math.floor(playerRef.current.getCurrentTime())
        handleStartSliderChange(curr)
      } catch {}
    }
  }

  const handleSetCurrentAsEnd = () => {
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        const curr = Math.ceil(playerRef.current.getCurrentTime())
        handleEndSliderChange(curr)
      } catch {}
    }
  }

  const handlePreviewClip = () => {
    if (isPlayingClip) {
      if (playerRef.current?.pauseVideo) {
        try {
          playerRef.current.pauseVideo()
        } catch {}
      }
      setIsPlayingClip(false)
      return
    }
    if (playerRef.current?.seekTo && playerRef.current?.playVideo) {
      try {
        playerRef.current.seekTo(clipStartSec, true)
        playerRef.current.playVideo()
        setIsPlayingClip(true)
      } catch {}
    }
  }

  useEffect(() => {
    if (!isPlayingClip) return
    const interval = setInterval(() => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        try {
          const curr = playerRef.current.getCurrentTime()
          if (curr >= clipEndSec || curr < clipStartSec) {
            playerRef.current.pauseVideo()
            setIsPlayingClip(false)
          }
        } catch {}
      }
    }, 200)
    return () => clearInterval(interval)
  }, [isPlayingClip, clipStartSec, clipEndSec])

  useEffect(() => {
    if (!clipEnabled || !metadata) {
      if (playerRef.current) {
        try {
          playerRef.current.destroy()
        } catch {}
        playerRef.current = null
      }
      setIsPlayingClip(false)
      return
    }

    const videoId = extractVideoId(metadata.url)
    if (!videoId) return

    let isMounted = true

    const initYT = () => {
      if (!isMounted || !(window as any).YT || !(window as any).YT.Player) return
      try {
        playerRef.current = new (window as any).YT.Player('youtube-clip-iframe', {
          events: {
            onStateChange: (e: any) => {
              if (e.data === 0 || e.data === 2) {
                setIsPlayingClip(false)
              }
            },
          },
        })
      } catch {}
    }

    if ((window as any).YT && (window as any).YT.Player) {
      initYT()
    } else {
      const existingScript = document.getElementById('youtube-iframe-api')
      if (!existingScript) {
        const script = document.createElement('script')
        script.id = 'youtube-iframe-api'
        script.src = 'https://www.youtube.com/iframe_api'
        document.body.appendChild(script)
      }
      const prevHandler = (window as any).onYouTubeIframeAPIReady
      ;(window as any).onYouTubeIframeAPIReady = () => {
        if (prevHandler) prevHandler()
        initYT()
      }
    }

    return () => {
      isMounted = false
      if (playerRef.current) {
        try {
          playerRef.current.destroy()
        } catch {}
        playerRef.current = null
      }
    }
  }, [clipEnabled, metadata?.url])

  const handleDownload = async () => {
    if (!metadata) return
    if (clipEnabled) {
      const err = validateClip(clipStartSec, clipEndSec, metadata.duration_s || 0)
      if (err) {
        setClipError(err)
        return
      }
    }
    setIsSubmitting(true)
    const chosenFormat = audioOnly ? audioFormat : videoFormat
    const chosenQuality = audioOnly ? audioBitrate : videoQuality
    try {
      const payload: Record<string, any> = {
        url: metadata.url,
        title: metadata.title,
        uploader: metadata.uploader,
        duration_s: metadata.duration_s,
        thumbnail: metadata.thumbnail,
        format: chosenFormat,
        quality: chosenQuality,
        audio_only: audioOnly,
        is_livestream: metadata.is_live || false,
      }
      if (clipEnabled) {
        payload.start_time_s = clipStartSec
        payload.end_time_s = clipEndSec
      }
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Failed to initiate download')
      }
      const job: DownloadJob = await res.json()
      setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)])
      setClipEnabled(false)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to start download'
      setExtractError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}/cancel`, { method: 'POST' })
      if (res.ok) {
        const updated: DownloadJob = await res.json()
        setJobs((prev) => prev.map((j) => (j.id === jobId ? updated : j)))
      }
    } catch (e) {
      console.error('Failed to cancel job', e)
    }
  }

  const handleCancelAll = async () => {
    try {
      const res = await fetch('/api/jobs/cancel-all', { method: 'POST' })
      if (res.ok) {
        setJobs((prev) =>
          prev.map((j) =>
            ['PENDING', 'DOWNLOADING', 'MERGING', 'FETCHING'].includes(j.state)
              ? { ...j, state: 'CANCELLED', error: 'Cancelled by user' }
              : j
          )
        )
      }
    } catch (e) {
      console.error('Failed to cancel all jobs', e)
    }
  }

  const handleRetry = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}/retry`, { method: 'POST' })
      if (res.ok) {
        const retried: DownloadJob = await res.json()
        setJobs((prev) => prev.map((j) => (j.id === jobId ? retried : j)))
      }
    } catch (e) {
      console.error('Failed to retry job', e)
    }
  }

  const handleDelete = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { method: 'DELETE' })
      if (res.ok) {
        setJobs((prev) => prev.filter((j) => j.id !== jobId))
      }
    } catch (e) {
      console.error('Failed to delete job', e)
    }
  }

  const handleClearCompleted = async () => {
    try {
      const res = await fetch('/api/jobs/clear-completed', { method: 'POST' })
      if (res.ok) {
        setJobs((prev) =>
          prev.filter((j) => !['DONE', 'FAILED', 'CANCELLED'].includes(j.state))
        )
      }
    } catch (e) {
      console.error('Failed to clear completed jobs', e)
    }
  }

  const handleQueueBatch = async () => {
    if (batchValidation.entries.length === 0) return
    setIsBatchSubmitting(true)
    setBatchSummary('')

    const chosenFormat = batchAudioOnly ? batchAudioFormat : batchVideoFormat
    const chosenQuality = batchAudioOnly ? batchAudioBitrate : batchVideoQuality

    try {
      const urls = batchValidation.entries.map((e) => e.url)

      const res = await fetch('/api/jobs/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urls,
          format: chosenFormat,
          quality: chosenQuality,
          audio_only: batchAudioOnly,
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Failed to queue batch download')
      }

      const data = await res.json()
      if (Array.isArray(data.queued)) {
        setJobs((prev) => [
          ...data.queued,
          ...prev.filter((j) => !data.queued.some((q: DownloadJob) => q.id === j.id)),
        ])
      }

      const queuedCount = data.total_queued ?? data.queued.length
      const failedCount = data.total_failed ?? data.failed.length

      if (failedCount > 0) {
        const remainingFailed = data.failed.map((f: { url: string }) => f.url).join('\n')
        setBatchInput(remainingFailed)
        setBatchSummary(
          `Queued ${queuedCount} job${queuedCount === 1 ? '' : 's'} (${failedCount} invalid URL${failedCount === 1 ? '' : 's'} skipped). Monitored in queue below.`
        )
      } else {
        setBatchInput('')
        setBatchSummary(
          `Queued ${queuedCount} job${queuedCount === 1 ? '' : 's'}. Monitored in queue below.`
        )
      }

      const el = document.getElementById('download-queue')
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth' })
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error queueing batch'
      setBatchSummary(`Error: ${message}`)
    } finally {
      setIsBatchSubmitting(false)
    }
  }

  const handlePlaylistUrlChange = (value: string) => {
    setPlaylistUrl(value)
    if (isPlaylistUrl(value)) {
      fetchPlaylistMetadata(value)
      return
    }
    if (isPlaylistTouched) {
      validatePlaylistUrl(value)
    }
  }

  const validatePlaylistUrl = (value: string): boolean => {
    const trimmed = value.trim()
    if (!trimmed) {
      setPlaylistUrlError('Playlist URL is required')
      return false
    }
    if (!isValidYouTubeUrl(trimmed)) {
      setPlaylistUrlError('Please enter a valid YouTube playlist URL')
      return false
    }
    setPlaylistUrlError('')
    return true
  }

  const handlePlaylistBlur = () => {
    setIsPlaylistTouched(true)
    validatePlaylistUrl(playlistUrl)
  }

  const fetchPlaylistMetadata = async (targetUrl = playlistUrl) => {
    setIsPlaylistTouched(true)
    if (!validatePlaylistUrl(targetUrl)) return

    setIsFetchingPlaylist(true)
    setPlaylistExtractError('')
    setPlaylistMetadata(null)

    try {
      const res = await fetch(`/api/info?url=${encodeURIComponent(targetUrl.trim())}&playlist=true`)
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Failed to fetch playlist preview')
      }
      const data: PlaylistMetadata = await res.json()
      setPlaylistMetadata(data)
      setSelectedVideoIndices(new Set((data.videos || []).map((_, i) => i)))
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error fetching playlist metadata'
      setPlaylistExtractError(message)
    } finally {
      setIsFetchingPlaylist(false)
    }
  }

  const toggleVideoSelection = (index: number) => {
    setSelectedVideoIndices((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }

  const handleDownloadPlaylist = async () => {
    if (!playlistMetadata || selectedVideoIndices.size === 0) return
    setIsPlaylistSubmitting(true)
    setPlaylistSummary('')

    const chosenFormat = playlistAudioOnly ? playlistAudioFormat : playlistVideoFormat
    const chosenQuality = playlistAudioOnly ? playlistAudioBitrate : playlistVideoQuality

    const selectedVideos = playlistMetadata.videos
      .filter((_, idx) => selectedVideoIndices.has(idx))
      .map((v) => ({
        url: v.url,
        title: v.title,
        uploader: v.uploader,
        duration_s: v.duration_s,
        thumbnail: v.thumbnail,
      }))

    try {
      const res = await fetch('/api/jobs/playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videos: selectedVideos,
          format: chosenFormat,
          quality: chosenQuality,
          audio_only: playlistAudioOnly,
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Failed to queue playlist download')
      }

      const data = await res.json()
      if (Array.isArray(data.queued)) {
        setJobs((prev) => [
          ...data.queued,
          ...prev.filter((j) => !data.queued.some((q: DownloadJob) => q.id === j.id)),
        ])
      }

      const queuedCount = data.total_queued ?? data.queued.length
      setPlaylistSummary(
        `Queued ${queuedCount} job${queuedCount === 1 ? '' : 's'}. Monitored in queue below.`
      )

      const el = document.getElementById('download-queue')
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth' })
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error queueing playlist'
      setPlaylistSummary(`Error: ${message}`)
    } finally {
      setIsPlaylistSubmitting(false)
    }
  }

  const handleSaveSettings = async () => {
    setIsSettingsSaving(true)
    setSettingsSuccessMsg('')
    setSettingsErrorMsg('')

    try {
      const payload = {
        output_folder: outputFolder,
        max_concurrency: Number(maxConcurrency),
        filename_template: filenameTemplate,
        default_format: settingsVideoFormat,
        default_quality: settingsVideoQuality,
        default_audio_format: settingsAudioFormat,
        default_audio_quality: settingsAudioBitrate,
        cookies_from_browser: cookiesFromBrowser || null,
        cookies_file: cookiesFile || null,
        max_livestream_duration_s: maxLivestreamDuration,
        max_livestream_concurrency: maxLivestreamConcurrency,
      }

      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        let msg = 'Failed to update settings'
        if (typeof err.detail === 'string') {
          msg = err.detail
        } else if (Array.isArray(err.detail) && err.detail.length > 0) {
          msg = err.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join('; ')
        }
        throw new Error(msg)
      }

      const data = await res.json()
      setOutputFolder(data.output_folder)
      setMaxConcurrency(data.max_concurrency)
      setFilenameTemplate(data.filename_template)
      setSettingsVideoFormat(data.default_format)
      setSettingsVideoQuality(data.default_quality)
      setSettingsAudioFormat(data.default_audio_format)
      setSettingsAudioBitrate(data.default_audio_quality)
      setCookiesFromBrowser(data.cookies_from_browser ?? '')
      setCookiesFile(data.cookies_file ?? '')

      setVideoFormat(data.default_format)
      setVideoQuality(data.default_quality)
      setBatchVideoFormat(data.default_format)
      setBatchVideoQuality(data.default_quality)
      setPlaylistVideoFormat(data.default_format)
      setPlaylistVideoQuality(data.default_quality)

      setAudioFormat(data.default_audio_format)
      setAudioBitrate(data.default_audio_quality)
      setBatchAudioFormat(data.default_audio_format)
      setBatchAudioBitrate(data.default_audio_quality)
      setPlaylistAudioFormat(data.default_audio_format)
      setPlaylistAudioBitrate(data.default_audio_quality)

      setSettingsSuccessMsg('Settings saved successfully.')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error updating settings'
      setSettingsErrorMsg(message)
    } finally {
      setIsSettingsSaving(false)
    }
  }

  const activePlatformName =
    activePlatform === 'youtube'
      ? 'YouTube Studio'
      : activePlatform === 'spotify'
      ? 'Spotify Studio'
      : 'SoundCloud Engine'

  const activeTabDescription =
    activeTab === 'single'
      ? 'Single Track & Video Download'
      : activeTab === 'batch'
      ? 'Multi-URL Batch Pipeline'
      : activeTab === 'playlist'
      ? 'Full Playlist & Album Selector'
      : 'Application Preferences & Defaults'

  return (
    <div className="min-h-screen bg-premium-mesh text-zinc-100 flex flex-col items-center px-4 py-8 antialiased selection:bg-amber-500/30 selection:text-amber-200">
      <div className="w-full max-w-2xl space-y-6">
        {/* Header */}
        <Header
          ffmpegInstalled={ffmpegInstalled}
          ffmpegDismissed={ffmpegDismissed}
          onDismissFfmpeg={() => setFfmpegDismissed(true)}
          activePlatformName={activePlatformName}
          activeTabDescription={activeTabDescription}
        />

        {/* Modular Platform Selection Bar */}
        <PlatformSelector
          activePlatform={activePlatform}
          onSelectPlatform={(p) => setActivePlatform(p)}
        />

        {/* Mode Navigation Tabs */}
        {activePlatform !== 'spotify' && (
          <div className="flex border-b border-zinc-800/80 space-x-1 sm:space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab('single')}
              className={`px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'single'
                  ? 'border-amber-400 text-amber-300 text-rose-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Single Video
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batch')}
              className={`px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'batch'
                  ? 'border-amber-400 text-amber-300 text-rose-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Batch Download
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('playlist')}
              className={`px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'playlist'
                  ? 'border-amber-400 text-amber-300 text-rose-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <ListVideo className="w-3.5 h-3.5" />
              Playlist Download
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'settings'
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <SettingsIcon className="w-4 h-4 text-amber-400" />
              Settings
            </button>
          </div>
        )}

        {/* Platform Content Views */}
        {activePlatform === 'spotify' ? (
          <SpotifyView
            outputFolder={outputFolder}
            setOutputFolder={setOutputFolder}
            maxConcurrency={maxConcurrency}
            setMaxConcurrency={setMaxConcurrency}
            filenameTemplate={filenameTemplate}
            setFilenameTemplate={setFilenameTemplate}
            settingsAudioFormat={settingsAudioFormat}
            setSettingsAudioFormat={setSettingsAudioFormat}
            settingsAudioBitrate={settingsAudioBitrate}
            setSettingsAudioBitrate={setSettingsAudioBitrate}
            isSettingsSaving={isSettingsSaving}
            settingsSuccessMsg={settingsSuccessMsg}
            settingsErrorMsg={settingsErrorMsg}
            onSaveSettings={handleSaveSettings}
            onClearFeedback={() => {
              setSettingsSuccessMsg('')
              setSettingsErrorMsg('')
            }}
            onQueueSpotifyJob={async (jobData) => {
              const res = await fetch('/api/jobs', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(jobData),
              })
              if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                throw new Error(err.detail || 'Failed to queue Spotify download')
              }
              const job: DownloadJob = await res.json()
              setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)])
              return job
            }}
            onQueueSpotifyPlaylist={async (playlistData) => {
              const res = await fetch('/api/jobs/playlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(playlistData),
              })
              if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                throw new Error(err.detail || 'Failed to queue Spotify playlist')
              }
              const data = await res.json()
              if (data.queued && data.queued.length > 0) {
                const newIds = new Set(data.queued.map((q: DownloadJob) => q.id))
                setJobs((prev) => [...data.queued, ...prev.filter((j) => !newIds.has(j.id))])
              }
              return data
            }}
          />
        ) : activeTab === 'settings' ? (
          <SettingsView
            outputFolder={outputFolder}
            setOutputFolder={setOutputFolder}
            maxConcurrency={maxConcurrency}
            setMaxConcurrency={setMaxConcurrency}
            filenameTemplate={filenameTemplate}
            setFilenameTemplate={setFilenameTemplate}
            settingsVideoFormat={settingsVideoFormat}
            setSettingsVideoFormat={setSettingsVideoFormat}
            settingsVideoQuality={settingsVideoQuality}
            setSettingsVideoQuality={setSettingsVideoQuality}
            settingsAudioFormat={settingsAudioFormat}
            setSettingsAudioFormat={setSettingsAudioFormat}
            settingsAudioBitrate={settingsAudioBitrate}
            setSettingsAudioBitrate={setSettingsAudioBitrate}
            cookiesFromBrowser={cookiesFromBrowser}
            setCookiesFromBrowser={setCookiesFromBrowser}
            cookiesFile={cookiesFile}
            setCookiesFile={setCookiesFile}
            maxLivestreamDuration={maxLivestreamDuration}
            setMaxLivestreamDuration={setMaxLivestreamDuration}
            maxLivestreamConcurrency={maxLivestreamConcurrency}
            setMaxLivestreamConcurrency={setMaxLivestreamConcurrency}
            isSettingsSaving={isSettingsSaving}
            settingsSuccessMsg={settingsSuccessMsg}
            settingsErrorMsg={settingsErrorMsg}
            onSaveSettings={handleSaveSettings}
            onClearFeedback={() => {
              setSettingsSuccessMsg('')
              setSettingsErrorMsg('')
            }}
          />
        ) : (
          <YouTubeView
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            url={url}
            urlError={urlError}
            isFetchingMeta={isFetchingMeta}
            metadata={metadata}
            extractError={extractError}
            onUrlChange={handleUrlChange}
            onUrlBlur={handleBlur}
            onFetchMetadata={() => fetchMetadata()}
            audioOnly={audioOnly}
            setAudioOnly={setAudioOnly}
            videoFormat={videoFormat}
            setVideoFormat={setVideoFormat}
            videoQuality={videoQuality}
            setVideoQuality={setVideoQuality}
            audioFormat={audioFormat}
            setAudioFormat={setAudioFormat}
            audioBitrate={audioBitrate}
            setAudioBitrate={setAudioBitrate}
            clipEnabled={clipEnabled}
            setClipEnabled={setClipEnabled}
            clipStartSec={clipStartSec}
            clipEndSec={clipEndSec}
            clipStartStr={clipStartStr}
            clipEndStr={clipEndStr}
            clipError={clipError}
            isPlayingClip={isPlayingClip}
            playerRef={playerRef}
            onClipStartChange={handleClipStartChange}
            onClipEndChange={handleClipEndChange}
            onStartSliderChange={handleStartSliderChange}
            onEndSliderChange={handleEndSliderChange}
            onSetCurrentAsStart={handleSetCurrentAsStart}
            onSetCurrentAsEnd={handleSetCurrentAsEnd}
            onPreviewClip={handlePreviewClip}
            isSubmitting={isSubmitting}
            onDownload={handleDownload}
            ffmpegInstalled={ffmpegInstalled}
            batchInput={batchInput}
            onBatchInputChange={(val) => {
              setBatchInput(val)
              setBatchSummary('')
            }}
            batchValidation={batchValidation}
            batchSummary={batchSummary}
            isBatchSubmitting={isBatchSubmitting}
            batchAudioOnly={batchAudioOnly}
            setBatchAudioOnly={setBatchAudioOnly}
            batchVideoFormat={batchVideoFormat}
            setBatchVideoFormat={setBatchVideoFormat}
            batchVideoQuality={batchVideoQuality}
            setBatchVideoQuality={setBatchVideoQuality}
            batchAudioFormat={batchAudioFormat}
            setBatchAudioFormat={setBatchAudioFormat}
            batchAudioBitrate={batchAudioBitrate}
            setBatchAudioBitrate={setBatchAudioBitrate}
            onQueueBatch={handleQueueBatch}
            playlistUrl={playlistUrl}
            onPlaylistUrlChange={handlePlaylistUrlChange}
            onPlaylistUrlBlur={handlePlaylistBlur}
            playlistUrlError={playlistUrlError}
            isFetchingPlaylist={isFetchingPlaylist}
            onFetchPlaylistMetadata={() => fetchPlaylistMetadata()}
            playlistExtractError={playlistExtractError}
            playlistMetadata={playlistMetadata}
            selectedVideoIndices={selectedVideoIndices}
            onToggleVideoSelection={toggleVideoSelection}
            onSelectAllVideos={() =>
              playlistMetadata &&
              setSelectedVideoIndices(new Set(playlistMetadata.videos.map((_, i) => i)))
            }
            onDeselectAllVideos={() => setSelectedVideoIndices(new Set())}
            playlistAudioOnly={playlistAudioOnly}
            setPlaylistAudioOnly={setPlaylistAudioOnly}
            playlistVideoFormat={playlistVideoFormat}
            setPlaylistVideoFormat={setPlaylistVideoFormat}
            playlistVideoQuality={playlistVideoQuality}
            setPlaylistVideoQuality={setPlaylistVideoQuality}
            playlistAudioFormat={playlistAudioFormat}
            setPlaylistAudioFormat={setPlaylistAudioFormat}
            playlistAudioBitrate={playlistAudioBitrate}
            setPlaylistAudioBitrate={setPlaylistAudioBitrate}
            playlistSummary={playlistSummary}
            isPlaylistSubmitting={isPlaylistSubmitting}
            onDownloadPlaylist={handleDownloadPlaylist}
          />
        )}

        {/* Download Queue View */}
        <div id="download-queue">
          <DownloadQueue
            jobs={jobs}
            onCancel={handleCancel}
            onCancelAll={handleCancelAll}
            onRetry={handleRetry}
            onDelete={handleDelete}
            onClearCompleted={handleClearCompleted}
          />
        </div>

        {/* Permanent Legal Notice Footer */}
        <footer className="w-full border-t border-slate-800/80 pt-6 mt-8 text-center text-xs text-slate-400 leading-relaxed">
          Only download content you own or are authorized to download, in compliance with YouTube's Terms of Service and applicable copyright law.
        </footer>
      </div>
    </div>
  )
}
