# 02: Merge YouTube single and playlist inputs into smart input

**What to build:** YouTube section is simplified from 3 tabs to 2. The new "Single/Playlist" tab has one URL input that automatically detects whether the user pasted a video URL or playlist URL, showing the appropriate preview UI (metadata card for videos, track selection for playlists). The "Batch" tab remains unchanged. This matches the pattern already working in the Spotify section.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] YouTube section has 2 tabs: "Single/Playlist" and "Batch"
- [ ] Single URL input auto-detects video URL vs playlist URL using existing `isPlaylistUrl()` utility
- [ ] Video URLs show metadata preview card with format/quality/clip controls (existing behavior preserved)
- [ ] Playlist URLs show track selection UI with checkboxes (existing behavior preserved)
- [ ] Batch tab remains unchanged (existing YouTube batch functionality works)
- [ ] App.tsx state management simplified: merge single and playlist state, remove duplicate format/quality state
- [ ] YouTubeView component props simplified to reflect merged state
