import { Crown, AlertTriangle, X } from 'lucide-react'

interface HeaderProps {
  ffmpegInstalled: boolean | null
  ffmpegDismissed: boolean
  onDismissFfmpeg: () => void
  activePlatformName: string
  activeTabDescription: string
}

export function Header({
  ffmpegInstalled,
  ffmpegDismissed,
  onDismissFfmpeg,
  activePlatformName,
  activeTabDescription,
}: HeaderProps) {
  return (
    <header className="space-y-4">
      {/* Top Banner & Branding */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-yellow-600 flex items-center justify-center shadow-gold-btn shrink-0">
            <Crown className="w-6 h-6 text-zinc-950 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
                <span>Media Downloader</span>
              </h1>
            </div>
            <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-0.5">
              <span className="text-amber-400 font-medium">{activePlatformName}</span>
              <span className="text-zinc-600">•</span>
              <span>{activeTabDescription}</span>
            </p>
          </div>
        </div>
      </div>

      {/* FFmpeg Warning Banner */}
      {ffmpegInstalled === false && !ffmpegDismissed && (
        <div className="flex items-center justify-between bg-amber-950/40 border border-amber-500/40 rounded-xl p-3.5 text-amber-200 text-sm shadow-gold-glow">
          <div className="flex items-center space-x-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400" />
            <span className="text-xs sm:text-sm text-amber-200/90">
              FFmpeg was not detected on system PATH. High-quality video and audio merging will fail.
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissFfmpeg}
            aria-label="Dismiss warning"
            className="text-amber-400 hover:text-amber-200 px-2 py-1 rounded-lg hover:bg-amber-900/40 transition cursor-pointer text-xs flex items-center gap-1 shrink-0 ml-2"
          >
            <X className="w-3.5 h-3.5" />
            <span>Dismiss</span>
          </button>
        </div>
      )}
    </header>
  )
}
