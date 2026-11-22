# 01: Add Spotify batch download (backend + frontend)

**What to build:** Users can paste multiple Spotify URLs (tracks, playlists, or albums) into a batch textarea in the Spotify section and queue them all at once. The backend validates each URL and queues valid ones while reporting failures. The Spotify UI is consolidated to show only "Single/Playlist" (smart input) and "Batch" tabs, removing any redundant playlist sections.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Backend validates and queues Spotify track/playlist/album URLs in batch requests (extend `/api/jobs/batch` or create separate endpoint)
- [ ] Frontend Spotify section has "Single/Playlist" and "Batch" tabs
- [ ] Batch textarea accepts multiple Spotify URLs (one per line)
- [ ] Shows summary: X queued, Y failed with error messages for each failed URL
- [ ] Format and quality settings apply to all batch items
- [ ] No duplicate playlist sections remain in Spotify UI
- [ ] Backend tests cover Spotify URL validation in batch requests
