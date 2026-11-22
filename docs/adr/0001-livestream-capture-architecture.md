# Livestream Capture Architecture

We capture active YouTube livestreams into a crash-safe intermediate container (`.mkv`/`.ts`) via a dedicated execution pool separate from the standard `DownloadQueue`, automatically remuxing to the target format upon stream completion or cancellation. When DVR rewind is disabled by the creator or past chunks are purged, the system falls back to capturing from the current live head rather than failing.

### Considered Options

- **Direct MP4 recording**: Simpler single-step pipeline, but dropped connections, crashes, or cancellations leave an unfinalized MP4 with a missing `moov` atom, permanently corrupting hours of captured footage.
- **Unified DownloadQueue execution**: Reusing existing concurrency slots starves regular video downloads while a multi-hour livestream occupies a worker.
- **Fail on disabled DVR**: Strict `--live-from-start` failure rejects streams where creators disable rewind, preventing users from recording ongoing broadcasts.
