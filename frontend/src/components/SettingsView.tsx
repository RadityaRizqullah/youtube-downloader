import { AlertCircle, CheckCircle2, Loader2, Settings as SettingsIcon } from 'lucide-react'

interface SettingsViewProps {
  outputFolder: string
  setOutputFolder: (val: string) => void
  maxConcurrency: number
  setMaxConcurrency: (val: number) => void
  filenameTemplate: string
  setFilenameTemplate: (val: string) => void
  settingsVideoFormat: string
  setSettingsVideoFormat: (val: string) => void
  settingsVideoQuality: string
  setSettingsVideoQuality: (val: string) => void
  settingsAudioFormat: string
  setSettingsAudioFormat: (val: string) => void
  settingsAudioBitrate: string
  setSettingsAudioBitrate: (val: string) => void
  cookiesFromBrowser: string
  setCookiesFromBrowser: (val: string) => void
  cookiesFile: string
  setCookiesFile: (val: string) => void
  maxLivestreamDuration: number
  setMaxLivestreamDuration: (val: number) => void
  maxLivestreamConcurrency: number
  setMaxLivestreamConcurrency: (val: number) => void
  isSettingsSaving: boolean
  settingsSuccessMsg: string
  settingsErrorMsg: string
  onSaveSettings: () => void
  onClearFeedback: () => void
}

export function SettingsView({
  outputFolder,
  setOutputFolder,
  maxConcurrency,
  setMaxConcurrency,
  filenameTemplate,
  setFilenameTemplate,
  settingsVideoFormat,
  setSettingsVideoFormat,
  settingsVideoQuality,
  setSettingsVideoQuality,
  settingsAudioFormat,
  setSettingsAudioFormat,
  settingsAudioBitrate,
  setSettingsAudioBitrate,
  cookiesFromBrowser,
  setCookiesFromBrowser,
  cookiesFile,
  setCookiesFile,
  maxLivestreamDuration,
  setMaxLivestreamDuration,
  maxLivestreamConcurrency,
  setMaxLivestreamConcurrency,
  isSettingsSaving,
  settingsSuccessMsg,
  settingsErrorMsg,
  onSaveSettings,
  onClearFeedback,
}: SettingsViewProps) {
  return (
    <div className="bg-zinc-900/90 border border-amber-500/20 rounded-2xl p-5 shadow-2xl space-y-5 animate-in fade-in duration-200">
      <div className="border-b border-zinc-800/80 pb-4">
        <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
          <SettingsIcon className="w-4 h-4 text-amber-400" />
          Application Preferences
        </h2>
        <p className="text-xs text-zinc-400 mt-0.5">
          Configure download folder, queue concurrency limits, filename templates, and default formats.
        </p>
      </div>

      {/* Output Folder */}
      <div className="space-y-1.5">
        <label htmlFor="settings-output-folder" className="block text-xs font-medium text-zinc-300">
          Output Folder
        </label>
        <input
          id="settings-output-folder"
          type="text"
          value={outputFolder}
          onChange={(e) => {
            setOutputFolder(e.target.value)
            onClearFeedback()
          }}
          placeholder="~/Downloads/youtube-downloader"
          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono"
        />
        <p className="text-[11px] text-zinc-400">
          Directory on host where finished downloads are saved. Created if not existing.
        </p>
      </div>

      {/* Max Concurrency */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <label htmlFor="settings-concurrency" className="block text-xs font-medium text-zinc-300">
            Max Concurrency (1–10)
          </label>
          <span className="text-xs font-mono text-amber-400 font-semibold">{maxConcurrency}</span>
        </div>
        <div className="flex items-center gap-3">
          <input
            id="settings-concurrency"
            type="range"
            min="1"
            max="10"
            value={maxConcurrency}
            onChange={(e) => {
              setMaxConcurrency(Number(e.target.value))
              onClearFeedback()
            }}
            className="flex-1 accent-amber-500 cursor-pointer"
          />
          <input
            type="number"
            min="1"
            max="10"
            aria-label="parallel-limit-number"
            value={maxConcurrency}
            onChange={(e) => {
              const val = Math.max(1, Math.min(10, Number(e.target.value) || 1))
              setMaxConcurrency(val)
              onClearFeedback()
            }}
            className="w-16 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-zinc-100 text-center focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono"
          />
        </div>
        <p className="text-[11px] text-zinc-400">
          Maximum number of parallel downloads allowed at once. Applies dynamically to scheduler.
        </p>
      </div>

      {/* Filename Template */}
      <div className="space-y-1.5">
        <label htmlFor="settings-filename-template" className="block text-xs font-medium text-zinc-300">
          Filename Template
        </label>
        <input
          id="settings-filename-template"
          type="text"
          value={filenameTemplate}
          onChange={(e) => {
            setFilenameTemplate(e.target.value)
            onClearFeedback()
          }}
          placeholder="%(title)s.%(ext)s"
          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono"
        />
        <p className="text-[11px] text-zinc-400">
          Supported placeholders: <code className="text-amber-400 font-mono">%(title)s</code>,{' '}
          <code className="text-amber-400 font-mono">%(uploader)s</code>,{' '}
          <code className="text-amber-400 font-mono">%(id)s</code>,{' '}
          <code className="text-amber-400 font-mono">%(ext)s</code>. Must contain{' '}
          <code className="text-amber-400 font-mono">%(ext)s</code>.
        </p>
      </div>

      {/* Default Format Preferences */}
      <div className="space-y-3 pt-3 border-t border-zinc-800/80">
        <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
          Default Format & Quality Preferences
        </h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="settings-default-video-format"
              className="block text-xs font-medium text-zinc-300 mb-1"
            >
              Default Video Format
            </label>
            <select
              id="settings-default-video-format"
              value={settingsVideoFormat}
              onChange={(e) => {
                setSettingsVideoFormat(e.target.value)
                onClearFeedback()
              }}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
            >
              <option value="mp4">MP4</option>
              <option value="webm">WebM</option>
              <option value="mkv">MKV</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="settings-default-video-quality"
              className="block text-xs font-medium text-zinc-300 mb-1"
            >
              Default Video Quality
            </label>
            <select
              id="settings-default-video-quality"
              value={settingsVideoQuality}
              onChange={(e) => {
                setSettingsVideoQuality(e.target.value)
                onClearFeedback()
              }}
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="settings-default-audio-format"
              className="block text-xs font-medium text-zinc-300 mb-1"
            >
              Default Audio Format
            </label>
            <select
              id="settings-default-audio-format"
              value={settingsAudioFormat}
              onChange={(e) => {
                setSettingsAudioFormat(e.target.value)
                onClearFeedback()
              }}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
            >
              <option value="mp3">MP3</option>
              <option value="m4a">M4A</option>
              <option value="opus">Opus</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="settings-default-audio-bitrate"
              className="block text-xs font-medium text-zinc-300 mb-1"
            >
              Default Audio Bitrate
            </label>
            <select
              id="settings-default-audio-bitrate"
              value={settingsAudioBitrate}
              onChange={(e) => {
                setSettingsAudioBitrate(e.target.value)
                onClearFeedback()
              }}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
            >
              <option value="best">Best Quality</option>
              <option value="320k">320 kbps</option>
              <option value="192k">192 kbps</option>
              <option value="128k">128 kbps</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cookie Authentication */}
      <div className="p-4 bg-zinc-950/70 border border-zinc-800/80 rounded-xl space-y-3">
        <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
          Cookie Authentication
        </h3>
        <div>
          <label htmlFor="settings-cookies-browser" className="block text-xs font-medium text-zinc-300 mb-1">
            Browser for Cookies
          </label>
          <select
            id="settings-cookies-browser"
            value={cookiesFromBrowser}
            onChange={(e) => {
              setCookiesFromBrowser(e.target.value)
              onClearFeedback()
            }}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40"
          >
            <option value="">Disabled</option>
            <option value="chrome">Chrome</option>
            <option value="chromium">Chromium</option>
            <option value="firefox">Firefox</option>
            <option value="edge">Edge</option>
            <option value="safari">Safari</option>
            <option value="opera">Opera</option>
            <option value="brave">Brave</option>
            <option value="vivaldi">Vivaldi</option>
          </select>
          <p className="mt-1.5 text-xs text-zinc-500">
            Required for age-restricted videos. Browser must be logged in to YouTube. Note: Chrome locks its cookie database while open — use Firefox or a cookies.txt file instead.
          </p>
        </div>
        <div>
          <label htmlFor="settings-cookies-file" className="block text-xs font-medium text-zinc-300 mb-1">
            Cookies File Path <span className="text-zinc-500 font-normal">(overrides browser above)</span>
          </label>
          <input
            id="settings-cookies-file"
            type="text"
            value={cookiesFile}
            onChange={(e) => {
              setCookiesFile(e.target.value)
              onClearFeedback()
            }}
            placeholder="e.g. C:\Users\you\cookies.txt"
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono"
          />
          <p className="mt-1.5 text-xs text-zinc-500">
            Export from Chrome/Firefox using the <span className="text-zinc-400">Get cookies.txt LOCALLY</span> extension, then paste the file path here.
          </p>
        </div>
      </div>

      {/* Livestream Capture Limits */}
      <div className="space-y-3 pt-3 border-t border-zinc-800/80">
        <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
          Livestream Capture Limits
        </h3>

        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <label htmlFor="settings-livestream-duration" className="block text-xs font-medium text-zinc-300">
              Max Duration (seconds)
            </label>
            <span className="text-xs font-mono text-amber-400 font-semibold">{maxLivestreamDuration}s</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              id="settings-livestream-duration"
              type="range"
              min="1800"
              max="21600"
              step="1800"
              value={maxLivestreamDuration}
              onChange={(e) => {
                setMaxLivestreamDuration(Number(e.target.value))
                onClearFeedback()
              }}
              className="flex-1 accent-amber-500 cursor-pointer"
            />
            <input
              type="number"
              min="1800"
              max="21600"
              step="1800"
              value={maxLivestreamDuration}
              onChange={(e) => {
                const val = Math.max(1800, Math.min(21600, Number(e.target.value) || 14400))
                setMaxLivestreamDuration(val)
                onClearFeedback()
              }}
              className="w-20 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-zinc-100 text-center focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono"
            />
          </div>
          <p className="text-[11px] text-zinc-400">
            Recording stops after this duration (default 4 hours). Range: 30 minutes to 6 hours.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <label htmlFor="settings-livestream-concurrency" className="block text-xs font-medium text-zinc-300">
              Max Concurrent Livestreams
            </label>
            <span className="text-xs font-mono text-amber-400 font-semibold">{maxLivestreamConcurrency}</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              id="settings-livestream-concurrency"
              type="range"
              min="1"
              max="3"
              value={maxLivestreamConcurrency}
              onChange={(e) => {
                setMaxLivestreamConcurrency(Number(e.target.value))
                onClearFeedback()
              }}
              className="flex-1 accent-amber-500 cursor-pointer"
            />
            <input
              type="number"
              min="1"
              max="3"
              value={maxLivestreamConcurrency}
              onChange={(e) => {
                const val = Math.max(1, Math.min(3, Number(e.target.value) || 1))
                setMaxLivestreamConcurrency(val)
                onClearFeedback()
              }}
              className="w-16 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-zinc-100 text-center focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 font-mono"
            />
          </div>
          <p className="text-[11px] text-zinc-400">
            Number of livestream captures allowed at once (separate from standard download queue).
          </p>
        </div>
      </div>

      {/* Feedback Messages */}
      {settingsSuccessMsg && (
        <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{settingsSuccessMsg}</span>
        </div>
      )}

      {settingsErrorMsg && (
        <div className="p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{settingsErrorMsg}</span>
        </div>
      )}

      {/* Save Button */}
      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={onSaveSettings}
          disabled={isSettingsSaving}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none rounded-xl font-semibold text-sm text-zinc-950 transition shadow-gold-btn cursor-pointer"
        >
          {isSettingsSaving ? (
            <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
          ) : (
            <SettingsIcon className="w-4 h-4 text-zinc-950" />
          )}
          Save Settings
        </button>
      </div>
    </div>
  )
}
