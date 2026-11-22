import type { PlatformId } from '../types'
import { Music, Radio } from 'lucide-react'

// Custom sleek YouTube Icon
function YouTubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  )
}

// Custom sleek Spotify Icon
function SpotifyIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.495 17.306a.754.754 0 0 1-1.036.248c-2.834-1.733-6.402-2.126-10.603-1.164a.753.753 0 0 1-.334-1.468c4.605-1.05 8.562-.609 11.725 1.348a.754.754 0 0 1 .248 1.036zm1.467-3.262a.944.944 0 0 1-1.298.31c-3.243-1.993-8.188-2.57-12.025-1.404a.944.944 0 0 1-.555-1.802c4.385-1.332 9.835-.688 13.568 1.598a.944.944 0 0 1 .31 1.298zm.126-3.398c-3.89-2.31-10.307-2.522-14.02-1.395a1.132 1.132 0 1 1-.65-2.167c4.275-1.298 11.353-1.047 15.82 1.605a1.132 1.132 0 1 1-1.15 1.957z" />
    </svg>
  )
}

interface PlatformSelectorProps {
  activePlatform: PlatformId
  onSelectPlatform: (id: PlatformId) => void
}

export function PlatformSelector({ activePlatform, onSelectPlatform }: PlatformSelectorProps) {
  const platforms = [
    {
      id: 'youtube' as PlatformId,
      name: 'YouTube',
      badge: 'Live',
      tagline: 'Video, 4K & Audio',
      icon: YouTubeIcon,
      accentColor: 'from-amber-500/20 to-yellow-500/10',
      activeText: 'text-amber-400',
    },
    {
      id: 'spotify' as PlatformId,
      name: 'Spotify',
      badge: 'Studio',
      tagline: '320k & Lossless FLAC',
      icon: SpotifyIcon,
      accentColor: 'from-emerald-500/20 to-amber-500/10',
      activeText: 'text-amber-300',
    },
    {
      id: 'soundcloud' as PlatformId,
      name: 'SoundCloud',
      badge: 'Soon',
      tagline: 'Direct Stream Audio',
      icon: Radio,
      accentColor: 'from-amber-600/20 to-zinc-800/20',
      activeText: 'text-zinc-400',
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
        <span className="font-semibold uppercase tracking-wider text-[11px] text-zinc-400 flex items-center gap-1.5">
          <Music className="w-3.5 h-3.5 text-amber-400" />
          Select Platform Engine
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 p-1.5 bg-zinc-950/70 border border-zinc-800/80 rounded-2xl">
        {platforms.map((p) => {
          const isActive = activePlatform === p.id
          const Icon = p.icon

          return (
            <button
              key={p.id}
              type="button"
              aria-label={`${p.name} Engine`}
              onClick={() => onSelectPlatform(p.id)}
              className={`group relative flex flex-col items-center sm:items-start text-left p-3 rounded-xl transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'bg-zinc-900 border border-amber-500/50 shadow-gold-glow text-white'
                  : 'bg-zinc-900/40 border border-transparent hover:border-zinc-800 hover:bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-2 mb-1.5">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                    isActive
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-zinc-800 text-zinc-400 group-hover:text-amber-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span
                  className={`text-[10px] font-mono uppercase font-semibold px-1.5 py-0.5 rounded-full border ${
                    p.badge === 'Live'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : p.badge === 'Studio'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700/50'
                  }`}
                >
                  {p.badge}
                </span>
              </div>

              <div className="w-full">
                <div className="text-xs sm:text-sm font-semibold truncate leading-tight flex items-center gap-1.5">
                  <span className={isActive ? 'text-zinc-100' : 'text-zinc-300'}>{p.name}</span>
                </div>
                <div className="text-[10px] text-zinc-500 truncate mt-0.5 hidden sm:block">
                  {p.tagline}
                </div>
              </div>

              {/* Active gold underline bar */}
              {isActive && (
                <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
