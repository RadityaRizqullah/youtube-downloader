import {
  AlertCircle,
  Clock,
  Download,
  Eye,
  Film,
  Loader2,
  Pause,
  Play,
  Scissors,
} from 'lucide-react'
import {
  extractVideoId,
  formatDuration,
  formatTimestamp,
  type BatchValidationResult,
} from '../utils'
import type { PlaylistMetadata, VideoMetadata } from '../types'

interface YouTubeViewProps {
  activeTab: 'single' | 'batch' | 'playlist'
  setActiveTab: (tab: 'single' | 'batch' | 'playlist') => void

  // Single video state
  url: string
  urlError: string
  isFetchingMeta: boolean
  metadata: VideoMetadata | null
  extractError: string
  onUrlChange: (url: string) => void
  onUrlBlur: () => void
  onFetchMetadata: () => void

  // Single video format state
  audioOnly: boolean
  setAudioOnly: (val: boolean) => void
  videoFormat: string
  setVideoFormat: (val: string) => void
  videoQuality: string
  setVideoQuality: (val: string) => void
  audioFormat: string
  setAudioFormat: (val: string) => void
  audioBitrate: string
  setAudioBitrate: (val: string) => void

  // Clip state
  clipEnabled: boolean
  setClipEnabled: (val: boolean) => void
  clipStartSec: number
  clipEndSec: number
  clipStartStr: string
  clipEndStr: string
  clipError: string
  isPlayingClip: boolean
  playerRef: any
  onClipStartChange: (val: string) => void
  onClipEndChange: (val: string) => void
  onStartSliderChange: (val: number) => void
  onEndSliderChange: (val: number) => void
  onSetCurrentAsStart: () => void
  onSetCurrentAsEnd: () => void
  onPreviewClip: () => void

  isSubmitting: boolean
  onDownload: () => void
  ffmpegInstalled: boolean | null

  // Batch state
  batchInput: string
  onBatchInputChange: (val: string) => void
  batchValidation: BatchValidationResult
  batchSummary: string
  isBatchSubmitting: boolean
  batchAudioOnly: boolean
  setBatchAudioOnly: (val: boolean) => void
  batchVideoFormat: string
  setBatchVideoFormat: (val: string) => void
  batchVideoQuality: string
  setBatchVideoQuality: (val: string) => void
  batchAudioFormat: string
  setBatchAudioFormat: (val: string) => void
  batchAudioBitrate: string
  setBatchAudioBitrate: (val: string) => void
  onQueueBatch: () => void

  // Playlist state
  playlistUrl: string
  onPlaylistUrlChange: (val: string) => void
  onPlaylistUrlBlur: () => void
  playlistUrlError: string
  isFetchingPlaylist: boolean
  onFetchPlaylistMetadata: () => void
  playlistExtractError: string
  playlistMetadata: PlaylistMetadata | null
  selectedVideoIndices: Set<number>
  onToggleVideoSelection: (idx: number) => void
  onSelectAllVideos: () => void
  onDeselectAllVideos: () => void
  playlistAudioOnly: boolean
  setPlaylistAudioOnly: (val: boolean) => void
  playlistVideoFormat: string
  setPlaylistVideoFormat: (val: string) => void
  playlistVideoQuality: string
  setPlaylistVideoQuality: (val: string) => void
  playlistAudioFormat: string
  setPlaylistAudioFormat: (val: string) => void
  playlistAudioBitrate: string
  setPlaylistAudioBitrate: (val: string) => void
  playlistSummary: string
  isPlaylistSubmitting: boolean
  onDownloadPlaylist: () => void
}

export function YouTubeView({
  activeTab,
  url,
  urlError,
  isFetchingMeta,
  metadata,
  extractError,
  onUrlChange,
  onUrlBlur,
  onFetchMetadata,
  audioOnly,
  setAudioOnly,
  videoFormat,
  setVideoFormat,
  videoQuality,
  setVideoQuality,
  audioFormat,
  setAudioFormat,
  audioBitrate,
  setAudioBitrate,
  clipEnabled,
  setClipEnabled,
  clipStartSec,
  clipEndSec,
  clipStartStr,
  clipEndStr,
  clipError,
  isPlayingClip,
  onClipStartChange,
  onClipEndChange,
  onStartSliderChange,
  onEndSliderChange,
  onSetCurrentAsStart,
  onSetCurrentAsEnd,
  onPreviewClip,
  isSubmitting,
  onDownload,
  ffmpegInstalled,
  batchInput,
  onBatchInputChange,
  batchValidation,
  batchSummary,
  isBatchSubmitting,
  batchAudioOnly,
  setBatchAudioOnly,
  batchVideoFormat,
  setBatchVideoFormat,
  batchVideoQuality,
  setBatchVideoQuality,
  batchAudioFormat,
  setBatchAudioFormat,
  batchAudioBitrate,
  setBatchAudioBitrate,
  onQueueBatch,
  playlistUrl,
  onPlaylistUrlChange,
  onPlaylistUrlBlur,
  playlistUrlError,
  isFetchingPlaylist,
  onFetchPlaylistMetadata,
  playlistExtractError,
  playlistMetadata,
  selectedVideoIndices,
  onToggleVideoSelection,
  onSelectAllVideos,
  onDeselectAllVideos,
  playlistAudioOnly,
  setPlaylistAudioOnly,
  playlistVideoFormat,
  setPlaylistVideoFormat,
  playlistVideoQuality,
  setPlaylistVideoQuality,
  playlistAudioFormat,
  setPlaylistAudioFormat,
  playlistAudioBitrate,
  setPlaylistAudioBitrate,
  playlistSummary,
  isPlaylistSubmitting,
  onDownloadPlaylist,
}: YouTubeViewProps) {
  return (
    <div className="space-y-6">
      {/* Single Video Mode */}
      {activeTab === 'single' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* URL Input Form */}
          <div className="bg-zinc-900/90 border border-amber-500/20 rounded-2xl p-5 shadow-xl space-y-3">
            <label htmlFor="video-url" className="block text-sm font-medium text-zinc-200">
              YouTube Video URL
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  id="video-url"
                  type="text"
                  placeholder="Paste YouTube video URL here..."
                  value={url}
                  onChange={(e) => onUrlChange(e.target.value)}
                  onBlur={onUrlBlur}
                  className={`w-full bg-zinc-950/80 border rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 transition ${
                    urlError
                      ? 'border-rose-500/80 focus:ring-rose-500/40'
                      : 'border-zinc-800 focus:border-amber-500 focus:ring-amber-500/40'
                  }`}
                />
              </div>
              <button
                onClick={onFetchMetadata}
                disabled={isFetchingMeta || !url.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-750 disabled:opacity-40 disabled:pointer-events-none rounded-xl text-sm font-medium text-amber-300 border border-amber-500/30 hover:border-amber-500/50 transition cursor-pointer"
              >
                {isFetchingMeta ? (
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                ) : (
                  <Eye className="w-4 h-4 text-amber-400" />
                )}
                Preview
              </button>
            </div>

            {urlError && (
              <p className="text-xs text-rose-400 flex items-center gap-1.5 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {urlError}
              </p>
            )}

            {extractError && (
              <div className="p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{extractError}</span>
              </div>
            )}
          </div>

          {/* Video Preview Card */}
          {metadata && (
            <div className="bg-zinc-900/90 border border-amber-500/25 rounded-2xl overflow-hidden shadow-2xl animate-in fade-in duration-200">
              <div className="sm:flex">
                <div className="sm:w-56 shrink-0 relative bg-zinc-950 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-zinc-800/80">
                  {metadata.thumbnail ? (
                    <img
                      src={metadata.thumbnail}
                      alt="Video thumbnail"
                      className="w-full h-40 object-cover"
                    />
                  ) : (
                    <Film className="w-12 h-12 text-zinc-700" />
                  )}
                  <span className="absolute bottom-2.5 right-2.5 bg-zinc-950/90 border border-zinc-800 text-zinc-200 font-mono text-xs px-2 py-0.5 rounded-md shadow-md">
                    {formatDuration(metadata.duration_s)}
                  </span>
                </div>
                <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                  <div>
                    <h2 className="font-semibold text-zinc-100 line-clamp-2 text-base leading-snug">
                      {metadata.title}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1">{metadata.uploader}</p>
                  </div>

                  {/* Video / Audio toggle & format options */}
                  <div className="space-y-3 pt-3 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-zinc-400 font-medium">Download Type:</span>
                      <div className="flex rounded-xl bg-zinc-950 p-1 border border-zinc-800">
                        <button
                          type="button"
                          onClick={() => setAudioOnly(false)}
                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                            !audioOnly
                              ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 shadow-gold-btn'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          Video
                        </button>
                        <button
                          type="button"
                          onClick={() => setAudioOnly(true)}
                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                            audioOnly
                              ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 shadow-gold-btn'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          Audio Only
                        </button>
                      </div>
                    </div>

                    {!audioOnly ? (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label
                            htmlFor="video-format"
                            className="block text-xs font-medium text-zinc-300 mb-1"
                          >
                            Format
                          </label>
                          <select
                            id="video-format"
                            value={videoFormat}
                            onChange={(e) => setVideoFormat(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                          >
                            <option value="mp4">MP4</option>
                            <option value="webm">WebM</option>
                            <option value="mkv">MKV</option>
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="video-quality"
                            className="block text-xs font-medium text-zinc-300 mb-1"
                          >
                            Quality
                          </label>
                          <select
                            id="video-quality"
                            value={videoQuality}
                            onChange={(e) => setVideoQuality(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                          >
                            <option value="best">Best Quality</option>
                            {(['1080p', '720p', '480p', '360p'] as const).map((q) => {
                              const isAvailable =
                                !metadata.available_qualities ||
                                metadata.available_qualities.length === 0 ||
                                metadata.available_qualities.includes(q)
                              return (
                                <option key={q} value={q} disabled={!isAvailable}>
                                  {q} {!isAvailable ? '(unavailable)' : ''}
                                </option>
                              )
                            })}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label
                            htmlFor="audio-format"
                            className="block text-xs font-medium text-zinc-300 mb-1"
                          >
                            Format
                          </label>
                          <select
                            id="audio-format"
                            value={audioFormat}
                            onChange={(e) => setAudioFormat(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                          >
                            <option value="mp3">MP3</option>
                            <option value="m4a">M4A</option>
                            <option value="opus">Opus</option>
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="audio-bitrate"
                            className="block text-xs font-medium text-zinc-300 mb-1"
                          >
                            Bitrate
                          </label>
                          <select
                            id="audio-bitrate"
                            value={audioBitrate}
                            onChange={(e) => setAudioBitrate(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                          >
                            <option value="best">Best Quality</option>
                            <option value="320k">320 kbps</option>
                            <option value="192k">192 kbps</option>
                            <option value="128k">128 kbps</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Clip Segment Section */}
                  <div className="pt-3 border-t border-zinc-800/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Scissors className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-medium text-zinc-200">Clip Segment</span>
                        {ffmpegInstalled === false && (
                          <span className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded">
                            Requires FFmpeg
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Clip Segment"
                        disabled={ffmpegInstalled === false}
                        onClick={() => setClipEnabled(!clipEnabled)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed ${
                          clipEnabled ? 'bg-amber-500' : 'bg-zinc-700'
                        }`}
                        role="switch"
                        aria-checked={clipEnabled}
                        title={
                          ffmpegInstalled === false
                            ? 'FFmpeg is required to clip videos'
                            : 'Toggle Clip Segment'
                        }
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-zinc-950 shadow-md ring-0 transition duration-200 ease-in-out ${
                            clipEnabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {clipEnabled && (
                      <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-3.5 space-y-3 animate-in fade-in duration-150">
                        {/* Embedded YouTube preview player */}
                        {extractVideoId(metadata.url) && (
                          <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-zinc-800">
                            <iframe
                              id="youtube-clip-iframe"
                              src={`https://www.youtube.com/embed/${extractVideoId(metadata.url)}?enablejsapi=1`}
                              title="YouTube Video Preview"
                              className="w-full h-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        )}

                        {/* Timestamp input controls */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="clip-start-input"
                                className="text-xs font-medium text-zinc-300"
                              >
                                Start Time
                              </label>
                              <button
                                type="button"
                                onClick={onSetCurrentAsStart}
                                className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-0.5 transition cursor-pointer"
                                title="Set start to current player position"
                              >
                                <Clock className="w-3 h-3" />
                                Use Current
                              </button>
                            </div>
                            <input
                              id="clip-start-input"
                              type="text"
                              value={clipStartStr}
                              onChange={(e) => onClipStartChange(e.target.value)}
                              placeholder="00:00"
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="clip-end-input"
                                className="text-xs font-medium text-zinc-300"
                              >
                                End Time
                              </label>
                              <button
                                type="button"
                                onClick={onSetCurrentAsEnd}
                                className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-0.5 transition cursor-pointer"
                                title="Set end to current player position"
                              >
                                <Clock className="w-3 h-3" />
                                Use Current
                              </button>
                            </div>
                            <input
                              id="clip-end-input"
                              type="text"
                              value={clipEndStr}
                              onChange={(e) => onClipEndChange(e.target.value)}
                              placeholder="00:00"
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                            />
                          </div>
                        </div>

                        {/* Range Sliders */}
                        <div className="space-y-2 pt-1">
                          <div className="flex justify-between items-center text-[11px] text-zinc-400 font-mono">
                            <span>
                              Range: {formatTimestamp(clipStartSec)} - {formatTimestamp(clipEndSec)}
                            </span>
                            <span>
                              Duration: {formatTimestamp(Math.max(0, clipEndSec - clipStartSec))}
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-zinc-500 w-8">Start</span>
                              <input
                                type="range"
                                min={0}
                                max={Math.max(1, (metadata.duration_s || 60) - 1)}
                                value={clipStartSec}
                                onChange={(e) => onStartSliderChange(Number(e.target.value))}
                                className="w-full accent-amber-500 h-1 bg-zinc-800 rounded cursor-pointer"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-zinc-500 w-8">End</span>
                              <input
                                type="range"
                                min={1}
                                max={metadata.duration_s || 60}
                                value={clipEndSec}
                                onChange={(e) => onEndSliderChange(Number(e.target.value))}
                                className="w-full accent-amber-500 h-1 bg-zinc-800 rounded cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Preview Clip Button */}
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={onPreviewClip}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 rounded-lg text-xs font-medium text-amber-300 transition cursor-pointer"
                          >
                            {isPlayingClip ? (
                              <>
                                <Pause className="w-3.5 h-3.5 text-amber-400" />
                                Pause Clip
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 text-amber-400" />
                                Preview Clip
                              </>
                            )}
                          </button>
                          {clipError && (
                            <p className="text-xs text-rose-400 flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {clipError}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={onDownload}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 rounded-xl font-semibold text-sm text-zinc-950 transition shadow-gold-btn cursor-pointer"
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                      ) : (
                        <Download className="w-4 h-4 text-zinc-950" />
                      )}
                      Download
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Batch Download Mode */}
      {activeTab === 'batch' && (
        <div className="bg-zinc-900/90 border border-amber-500/20 rounded-2xl p-5 shadow-xl space-y-4 animate-in fade-in duration-200">
          <div>
            <label htmlFor="batch-urls" className="block text-sm font-medium text-zinc-200 mb-1">
              YouTube Video URLs (one per line)
            </label>
            <textarea
              id="batch-urls"
              rows={5}
              placeholder="Paste YouTube URLs (one per line)..."
              value={batchInput}
              onChange={(e) => onBatchInputChange(e.target.value)}
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono resize-y"
            />
          </div>

          {/* Inline URL validation feedback */}
          {batchValidation.invalidEntries.length > 0 && (
            <div className="space-y-1 p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
              <div className="font-semibold text-rose-200 flex items-center gap-1.5 mb-1">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Invalid URLs detected:</span>
              </div>
              {batchValidation.invalidEntries.map((item) => (
                <div key={item.lineNumber} className="pl-5 text-zinc-300">
                  <span className="font-mono text-rose-400 font-semibold">Line {item.lineNumber}:</span>{' '}
                  {item.error} &mdash;{' '}
                  <span className="font-mono text-zinc-400 break-all">{item.url}</span>
                </div>
              ))}
            </div>
          )}

          {/* Unified Format Selection for Batch */}
          <div className="space-y-3 pt-3 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400 font-medium">Batch Download Type:</span>
              <div className="flex rounded-xl bg-zinc-950 p-1 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setBatchAudioOnly(false)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    !batchAudioOnly
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 shadow-gold-btn'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Video
                </button>
                <button
                  type="button"
                  onClick={() => setBatchAudioOnly(true)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    batchAudioOnly
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 shadow-gold-btn'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Audio Only
                </button>
              </div>
            </div>

            {!batchAudioOnly ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="batch-video-format"
                    className="block text-xs font-medium text-zinc-300 mb-1"
                  >
                    Format
                  </label>
                  <select
                    id="batch-video-format"
                    value={batchVideoFormat}
                    onChange={(e) => setBatchVideoFormat(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                  >
                    <option value="mp4">MP4</option>
                    <option value="webm">WebM</option>
                    <option value="mkv">MKV</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="batch-video-quality"
                    className="block text-xs font-medium text-zinc-300 mb-1"
                  >
                    Quality
                  </label>
                  <select
                    id="batch-video-quality"
                    value={batchVideoQuality}
                    onChange={(e) => setBatchVideoQuality(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                  >
                    <option value="best">Best Quality</option>
                    <option value="1080p">1080p</option>
                    <option value="720p">720p</option>
                    <option value="480p">480p</option>
                    <option value="360p">360p</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="batch-audio-format"
                    className="block text-xs font-medium text-zinc-300 mb-1"
                  >
                    Format
                  </label>
                  <select
                    id="batch-audio-format"
                    value={batchAudioFormat}
                    onChange={(e) => setBatchAudioFormat(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                  >
                    <option value="mp3">MP3</option>
                    <option value="m4a">M4A</option>
                    <option value="opus">Opus</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="batch-audio-bitrate"
                    className="block text-xs font-medium text-zinc-300 mb-1"
                  >
                    Bitrate
                  </label>
                  <select
                    id="batch-audio-bitrate"
                    value={batchAudioBitrate}
                    onChange={(e) => setBatchAudioBitrate(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                  >
                    <option value="best">Best Quality</option>
                    <option value="320k">320 kbps</option>
                    <option value="192k">192 kbps</option>
                    <option value="128k">128 kbps</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Batch Submission Feedback Summary */}
          {batchSummary && (
            <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300">
              {batchSummary}
            </div>
          )}

          <div className="pt-2 flex justify-between items-center">
            <span className="text-xs text-zinc-400 font-mono">
              {batchValidation.validUrls.length} valid URL
              {batchValidation.validUrls.length === 1 ? '' : 's'} ready
            </span>
            <button
              onClick={onQueueBatch}
              disabled={isBatchSubmitting || batchValidation.entries.length === 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none rounded-xl font-semibold text-sm text-zinc-950 transition shadow-gold-btn cursor-pointer"
            >
              {isBatchSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
              ) : (
                <Download className="w-4 h-4 text-zinc-950" />
              )}
              Queue Batch
            </button>
          </div>
        </div>
      )}

      {/* Playlist Download Mode */}
      {activeTab === 'playlist' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Playlist URL Input Form */}
          <div className="bg-zinc-900/90 border border-amber-500/20 rounded-2xl p-5 shadow-xl space-y-3">
            <label htmlFor="playlist-url" className="block text-sm font-medium text-zinc-200">
              YouTube Playlist URL
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  id="playlist-url"
                  type="text"
                  placeholder="Paste YouTube playlist URL here..."
                  value={playlistUrl}
                  onChange={(e) => onPlaylistUrlChange(e.target.value)}
                  onBlur={onPlaylistUrlBlur}
                  className={`w-full bg-zinc-950/80 border rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 transition ${
                    playlistUrlError
                      ? 'border-rose-500/80 focus:ring-rose-500/40'
                      : 'border-zinc-800 focus:border-amber-500 focus:ring-amber-500/40'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={onFetchPlaylistMetadata}
                disabled={isFetchingPlaylist || !playlistUrl.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-750 disabled:opacity-40 disabled:pointer-events-none rounded-xl text-sm font-medium text-amber-300 border border-amber-500/30 hover:border-amber-500/50 transition cursor-pointer"
              >
                {isFetchingPlaylist ? (
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                ) : (
                  <Eye className="w-4 h-4 text-amber-400" />
                )}
                Preview Playlist
              </button>
            </div>

            {playlistUrlError && (
              <p className="text-xs text-rose-400 flex items-center gap-1.5 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {playlistUrlError}
              </p>
            )}

            {playlistExtractError && (
              <div className="p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{playlistExtractError}</span>
              </div>
            )}
          </div>

          {/* Playlist Preview & Selection Card */}
          {playlistMetadata && (
            <div className="bg-zinc-900/90 border border-amber-500/25 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4">
              {/* Playlist Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-800/80 gap-2">
                <div>
                  <h2 className="text-lg font-bold text-zinc-100 leading-snug">
                    {playlistMetadata.title}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">{playlistMetadata.uploader}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs bg-zinc-950 border border-amber-500/30 text-amber-300 px-3 py-1 rounded-full font-mono font-semibold">
                    {playlistMetadata.video_count} videos
                  </span>
                </div>
              </div>

              {/* Selection Controls */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-zinc-400 font-mono">
                  {selectedVideoIndices.size} of {playlistMetadata.videos.length} selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onSelectAllVideos}
                    className="text-xs text-amber-400 hover:text-amber-300 font-semibold px-2.5 py-1 rounded-lg hover:bg-zinc-800 transition cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-zinc-600">|</span>
                  <button
                    type="button"
                    onClick={onDeselectAllVideos}
                    className="text-xs text-zinc-400 hover:text-zinc-200 font-medium px-2.5 py-1 rounded-lg hover:bg-zinc-800 transition cursor-pointer"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {/* Interactive Checklist */}
              <div className="max-h-96 overflow-y-auto space-y-2 pr-1 border border-zinc-800/80 rounded-xl p-2 bg-zinc-950/60">
                {playlistMetadata.videos.map((video, index) => {
                  const isChecked = selectedVideoIndices.has(index)
                  return (
                    <label
                      key={video.url + index}
                      className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition select-none ${
                        isChecked
                          ? 'bg-zinc-900 border border-amber-500/30'
                          : 'hover:bg-zinc-900/50 border border-transparent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleVideoSelection(index)}
                        className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 bg-zinc-950 border-zinc-700 cursor-pointer accent-amber-500"
                      />
                      <span className="text-xs font-mono text-zinc-500 w-6 text-right shrink-0">
                        #{index + 1}
                      </span>
                      <div className="w-16 h-10 shrink-0 bg-zinc-950 rounded-lg overflow-hidden flex items-center justify-center border border-zinc-800">
                        {video.thumbnail ? (
                          <img
                            src={video.thumbnail}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Film className="w-5 h-5 text-zinc-700" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-xs font-medium text-zinc-200 truncate"
                          title={video.title}
                        >
                          {video.title}
                        </p>
                        <p className="text-[11px] text-zinc-400">{video.uploader}</p>
                      </div>
                      <span className="text-xs font-mono text-zinc-400 shrink-0">
                        {formatDuration(video.duration_s)}
                      </span>
                    </label>
                  )
                })}
              </div>

              {/* Unified Format Selection for Playlist */}
              <div className="space-y-3 pt-3 border-t border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-400 font-medium">Download Type:</span>
                  <div className="flex rounded-xl bg-zinc-950 p-1 border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setPlaylistAudioOnly(false)}
                      className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                        !playlistAudioOnly
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 shadow-gold-btn'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlaylistAudioOnly(true)}
                      className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                        playlistAudioOnly
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 shadow-gold-btn'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Audio Only
                    </button>
                  </div>
                </div>

                {!playlistAudioOnly ? (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label
                        htmlFor="playlist-video-format"
                        className="block text-xs font-medium text-zinc-300 mb-1"
                      >
                        Format
                      </label>
                      <select
                        id="playlist-video-format"
                        value={playlistVideoFormat}
                        onChange={(e) => setPlaylistVideoFormat(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                      >
                        <option value="mp4">MP4</option>
                        <option value="webm">WebM</option>
                        <option value="mkv">MKV</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="playlist-video-quality"
                        className="block text-xs font-medium text-zinc-300 mb-1"
                      >
                        Quality
                      </label>
                      <select
                        id="playlist-video-quality"
                        value={playlistVideoQuality}
                        onChange={(e) => setPlaylistVideoQuality(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                      >
                        <option value="best">Best Quality</option>
                        <option value="1080p">1080p</option>
                        <option value="720p">720p</option>
                        <option value="480p">480p</option>
                        <option value="360p">360p</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label
                        htmlFor="playlist-audio-format"
                        className="block text-xs font-medium text-zinc-300 mb-1"
                      >
                        Format
                      </label>
                      <select
                        id="playlist-audio-format"
                        value={playlistAudioFormat}
                        onChange={(e) => setPlaylistAudioFormat(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                      >
                        <option value="mp3">MP3</option>
                        <option value="m4a">M4A</option>
                        <option value="opus">Opus</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="playlist-audio-bitrate"
                        className="block text-xs font-medium text-zinc-300 mb-1"
                      >
                        Bitrate
                      </label>
                      <select
                        id="playlist-audio-bitrate"
                        value={playlistAudioBitrate}
                        onChange={(e) => setPlaylistAudioBitrate(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
                      >
                        <option value="best">Best Quality</option>
                        <option value="320k">320 kbps</option>
                        <option value="192k">192 kbps</option>
                        <option value="128k">128 kbps</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {playlistSummary && (
                <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300">
                  {playlistSummary}
                </div>
              )}

              {/* Submit Action */}
              <div className="pt-2 flex justify-between items-center">
                <span className="text-xs text-zinc-400 font-mono">
                  {selectedVideoIndices.size} video
                  {selectedVideoIndices.size === 1 ? '' : 's'} to download
                </span>
                <button
                  type="button"
                  onClick={onDownloadPlaylist}
                  disabled={isPlaylistSubmitting || selectedVideoIndices.size === 0}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none rounded-xl font-semibold text-sm text-zinc-950 transition shadow-gold-btn cursor-pointer"
                >
                  {isPlaylistSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                  ) : (
                    <Download className="w-4 h-4 text-zinc-950" />
                  )}
                  Download Selected ({selectedVideoIndices.size})
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
