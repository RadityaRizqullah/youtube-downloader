# SpotDL Subprocess Architecture

We execute SpotDL downloads and metadata operations as isolated CLI subprocesses rather than importing the `spotdl` Python package directly into the FastAPI application process. Downloads route through the existing `DownloadJob` schema and `DownloadQueue` worker pool, streaming stdout progress into the live WebSocket feed and terminating child process trees upon cancellation.

### Considered Options

- **In-process SpotDL Python API**: Calling `Spotdl().download()` directly avoids subprocess overhead, but SpotDL spawns internal event loops, thread pools, and complex Spotipy network sessions that conflict with FastAPI/Uvicorn runtime and cause thread starvation or uncatchable crashes.
- **Independent Spotify download queue**: Maintaining a separate queue and database table for audio tracks isolates Spotify logic, but duplicates queue management, fragments UI state, and bypasses global concurrency limits (`max_concurrency`).
- **Single-step blind playlist download**: Downloading whole playlists immediately without manifest preview avoids extra endpoints, but gives users no ability to inspect tracks, deselect songs, or monitor individual item progress.
