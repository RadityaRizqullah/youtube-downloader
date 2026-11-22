import { AlertCircle, CheckCircle2, Film, RotateCcw, Scissors, Trash2, XCircle } from 'lucide-react'
import { formatBytes, formatDuration, formatTimestamp } from './utils'

export type JobState =
  | 'PENDING'
  | 'FETCHING'
  | 'DOWNLOADING'
  | 'MERGING'
  | 'REMUXING'
  | 'DONE'
  | 'FAILED'
  | 'CANCELLED'

export interface DownloadJob {
  id: string
  url: string
  title: string | null
  uploader: string | null
  duration_s: number | null
  thumbnail: string | null
  format: string
  quality: string
  audio_only: boolean
  start_time_s?: number | null
  end_time_s?: number | null
  is_livestream?: boolean
  max_duration_s?: number | null
  metrics?: {
    bytes_downloaded?: number | null
    elapsed_s?: number | null
  }
  state: JobState
  progress: number
  error: string | null
  output_path: string | null
  created_at?: string
}

interface DownloadQueueProps {
  jobs: DownloadJob[]
  onCancel: (jobId: string) => void
  onCancelAll: () => void
  onRetry: (jobId: string) => void
  onDelete: (jobId: string) => void
  onClearCompleted: () => void
}

export function DownloadQueue({
  jobs,
  onCancel,
  onCancelAll,
  onRetry,
  onDelete,
  onClearCompleted,
}: DownloadQueueProps) {
  if (jobs.length === 0) {
    return null
  }

  const hasActiveJobs = jobs.some((j) =>
    ['PENDING', 'DOWNLOADING', 'MERGING', 'REMUXING'].includes(j.state)
  )
  const hasTerminalJobs = jobs.some((j) => ['DONE', 'FAILED', 'CANCELLED'].includes(j.state))

  return (
    <div className="bg-zinc-900/90 border border-amber-500/20 rounded-2xl p-5 shadow-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-3.5">
        <div className="flex items-center space-x-2.5">
          <h2 className="text-base font-bold text-zinc-100 tracking-tight">Download Queue</h2>
          <span className="text-xs bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono px-2.5 py-0.5 rounded-full font-semibold">
            {jobs.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {hasActiveJobs && (
            <button
              onClick={onCancelAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 text-rose-300 hover:text-rose-100 text-xs font-semibold rounded-lg transition cursor-pointer shadow-sm"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel All
            </button>
          )}
          {hasTerminalJobs && (
            <button
              onClick={onClearCompleted}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80 text-zinc-300 hover:text-zinc-100 text-xs font-semibold rounded-lg transition cursor-pointer shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Completed
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {jobs.map((job, idx) => {
          const isTerminal = ['DONE', 'FAILED', 'CANCELLED'].includes(job.state)
          const isCancellable = ['PENDING', 'DOWNLOADING', 'MERGING'].includes(job.state)
          const isRetryable = job.state === 'FAILED'

          return (
            <div
              key={job.id || idx}
              className="bg-zinc-950/80 border border-zinc-800 hover:border-amber-500/30 rounded-xl p-4 flex flex-col gap-3 transition-colors shadow-lg"
            >
              <div className="flex items-start gap-3.5">
                {/* Thumbnail */}
                <div className="w-20 h-14 shrink-0 rounded-lg bg-zinc-950 overflow-hidden relative flex items-center justify-center border border-zinc-800">
                  {job.thumbnail ? (
                    <img
                      src={job.thumbnail}
                      alt="Thumbnail"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-5 h-5 text-zinc-600" />
                  )}
                  {job.duration_s ? (
                    <span className="absolute bottom-1 right-1 bg-zinc-950/90 font-mono text-[10px] px-1 rounded text-zinc-300 border border-zinc-800">
                      {formatDuration(job.duration_s)}
                    </span>
                  ) : null}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-100 truncate leading-snug">
                      {job.title || job.url}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      {job.created_at && (
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {new Date(job.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                      <span
                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider ${
                          job.state === 'DONE'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : job.state === 'FAILED'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : job.state === 'CANCELLED'
                            ? 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                            : job.state === 'MERGING'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            : job.state === 'REMUXING'
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {job.state}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-zinc-400">
                    {job.is_livestream && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-red-950/80 text-red-300 border border-red-800/60 px-1.5 py-0.5 rounded uppercase font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                        Live
                      </span>
                    )}
                    {job.uploader && <span className="truncate max-w-[140px]">{job.uploader}</span>}
                    {job.uploader && <span className="text-zinc-600">•</span>}
                    <span className="uppercase font-mono text-[11px] bg-zinc-900 text-zinc-300 px-2 py-0.5 rounded border border-zinc-800">
                      {job.format} • {job.quality}
                    </span>
                    {job.start_time_s !== null &&
                      job.start_time_s !== undefined &&
                      job.end_time_s !== null &&
                      job.end_time_s !== undefined && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-amber-950/40 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded">
                          <Scissors className="w-3 h-3 text-amber-400" />
                          {formatTimestamp(job.start_time_s)} - {formatTimestamp(job.end_time_s)}
                        </span>
                      )}
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>
                    {job.is_livestream && job.state === 'DOWNLOADING'
                      ? 'Recording livestream...'
                      : job.state === 'REMUXING'
                      ? 'Finalizing recording...'
                      : job.state === 'MERGING'
                      ? 'Merging streams...'
                      : 'Progress'}
                  </span>
                  <span className="font-mono text-zinc-300">
                    {job.is_livestream && job.state === 'DOWNLOADING'
                      ? `${formatDuration(job.metrics?.elapsed_s || 0)}${job.metrics?.bytes_downloaded ? ` • ${formatBytes(job.metrics.bytes_downloaded)}` : ''}`
                      : job.state === 'REMUXING'
                      ? `${(job.progress ?? 0).toFixed(1)}%${job.metrics?.bytes_downloaded ? ` • ${formatBytes(job.metrics.bytes_downloaded)}` : ''}`
                      : `${(job.progress ?? 0).toFixed(1)}%`}
                  </span>
                </div>
                <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden border border-zinc-800/80">
                  {job.is_livestream && job.state === 'DOWNLOADING' ? (
                    <div className="h-full bg-red-600 animate-pulse rounded-full w-full" />
                  ) : (
                    <div
                      className={`h-full transition-all duration-300 rounded-full ${
                        job.state === 'DONE'
                          ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                          : job.state === 'FAILED'
                          ? 'bg-rose-500'
                          : job.state === 'CANCELLED'
                          ? 'bg-zinc-600'
                          : job.state === 'MERGING'
                          ? 'bg-purple-500'
                          : job.state === 'REMUXING'
                          ? 'bg-cyan-500'
                          : 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                      }`}
                      style={{
                        width: `${job.state === 'CANCELLED' && job.output_path ? 100 : Math.min(100, Math.max(0, job.progress ?? 0))}%`,
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Error display */}
              {job.state === 'FAILED' && job.error && (
                <div className="flex items-start gap-2 p-2.5 bg-rose-950/40 border border-rose-800/40 rounded-lg text-xs text-rose-300">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400 mt-0.5" />
                  <span className="break-all">{job.error}</span>
                </div>
              )}

              {/* Cancelled with partial output path display */}
              {job.state === 'CANCELLED' && job.output_path && (
                <div className="flex items-start gap-2 p-3 bg-amber-950/30 border border-amber-500/30 rounded-lg text-xs text-amber-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-amber-400 mt-0.5" />
                  <div>
                    <p className="font-semibold">Partial recording saved</p>
                    <p className="text-zinc-400 font-mono mt-0.5 break-all">
                      Saved: {job.output_path}
                    </p>
                  </div>
                </div>
              )}

              {/* Output path display */}
              {job.state === 'DONE' && (
                <div className="flex items-start gap-2 p-3 bg-emerald-950/30 border border-emerald-500/30 rounded-lg text-xs text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      {job.is_livestream ? 'Livestream recording complete!' : 'Download complete!'}
                    </p>
                    {job.output_path && (
                      <p className="text-zinc-400 font-mono mt-0.5 break-all">
                        Saved: {job.output_path}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Action buttons footer */}
              <div className="flex items-center justify-end gap-2 pt-1 border-t border-zinc-800/80">
                {isCancellable && (
                  <button
                    onClick={() => onCancel(job.id)}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-rose-300 text-xs rounded-lg transition border border-zinc-800 cursor-pointer"
                  >
                    <XCircle className="w-3 h-3 text-rose-400" />
                    Cancel
                  </button>
                )}

                {isRetryable && (
                  <button
                    onClick={() => onRetry(job.id)}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-amber-300 text-xs rounded-lg transition border border-amber-500/30 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 text-amber-400" />
                    Retry
                  </button>
                )}

                {isTerminal && (
                  <button
                    data-testid={`delete-${job.id}`}
                    onClick={() => onDelete(job.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-zinc-500 hover:text-zinc-300 text-xs rounded-lg transition cursor-pointer"
                    title="Delete from list"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
