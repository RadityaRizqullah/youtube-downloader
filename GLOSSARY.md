# Glossary

## DownloadJob

A single unit of work: download one video, audio track, ClipSegment, or LivestreamCapture at one quality/format combination to the configured output folder. Every DownloadJob is independently trackable, cancellable, and retryable.

**Avoid:** "task", "item", "download" (too generic).

---

## LivestreamCapture

A DownloadJob capturing an active YouTube livestream. Captures from earliest available DVR point through live head until stream end, duration cap, or user cancellation. Runs in dedicated execution pool separate from standard DownloadQueue.

---

## ClipSegment

A bounded time interval defined by start and end timestamps (in seconds) identifying a portion of a video to download instead of the full video.

**Avoid:** "trim", "snip", "cut", "crop".

---

## Batch Download

A mode where the user manually pastes a list of individual YouTube video URLs. Each URL expands into one DownloadJob. The batch is an import mechanism only — it has no persistent identity after expansion.

**Avoid:** "bulk download" (ambiguous — see Playlist Download).

---

## Playlist Download

A mode where the user supplies a YouTube or Spotify playlist/album URL. The app fetches the playlist manifest, presents all items for preview and selection, then expands the confirmed selection into N individual DownloadJobs.

**Avoid:** "bulk download" (ambiguous — see Batch Download).

---

## TrackMetadata

The read-only information fetched from Spotify before a DownloadJob is queued: title, artist, album, duration, cover art URL, and available format options. Not persisted beyond the session preview.

**Avoid:** "song info", "track info".

---

## VideoMetadata

The read-only information fetched from YouTube before a DownloadJob is queued: title, uploader, duration, thumbnail URL, and available format/quality options. Fetched via yt-dlp `extract_info`. Not persisted beyond the session preview.

---

## FormatSelection

The user's chosen combination of container format and quality tier for a DownloadJob.

- **Video FormatSelection**: format ∈ {mp4, webm, mkv} × quality ∈ {best, 1080p, 720p, 480p, 360p}
- **Audio FormatSelection**: format ∈ {mp3, m4a, opus, flac, wav} × quality ∈ {best, 320k, 256k, 192k, 128k}

---

## DownloadQueue

The ordered, in-memory list of all DownloadJobs. At most N jobs run concurrently (N = max concurrency setting, default 3). Remaining jobs wait in PENDING state.

---

## JobState

The lifecycle state of a DownloadJob:

- `PENDING` — queued, not yet started
- `FETCHING` — fetching VideoMetadata or TrackMetadata (pre-queue preview step)
- `DOWNLOADING` — yt-dlp or SpotDL subprocess active, progress streaming (indeterminate elapsed time + bytes for LivestreamCapture)
- `MERGING` — FFmpeg merging video+audio streams (post-download step)
- `DONE` — file written to output folder successfully
- `FAILED` — terminal error; error message stored, retry available
- `CANCELLED` — user-cancelled before or during download. For LivestreamCapture, partial recording up to cancellation point is saved and `output_path` is populated.

---

## OutputFolder

The filesystem path where completed DownloadJob files are written. User-configured in Settings. Defaults to `~/Downloads/youtube-downloader`.

---

## Settings

Persistent app configuration stored in SQLite. Fields: OutputFolder, max concurrency, filename template, default FormatSelection, browser cookies configuration, livestream settings (`max_livestream_duration_s`, `max_livestream_concurrency`), and Spotify configuration (`spotify_client_id`, `spotify_client_secret`).

---

## FFmpeg

External binary required for merging separate video and audio streams (necessary for 1080p+ quality). Must be installed by the user separately. App checks for FFmpeg on startup and surfaces a warning if absent.
