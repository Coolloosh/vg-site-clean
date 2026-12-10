// Static fallback for releases that came out after src/musicData.js was written.
// Used only when the Spotify API (GET /api/releases) is unavailable or not configured.
// Source: Spotify's public embed metadata for artist 12x1KFm8qY060D9wyrjyqo, checked 2026-12-10.
// OWNER-VERIFY: release type (single/EP) and dates. Spotify's own data replaces these once the
// SPOTIFY_* env vars are set, so there's no need to keep this list up to date by hand.
export const knownMissingReleases = [
  {
    title: 'FRM',
    type: 'single',
    releaseDate: '2025-12-30',
    spotifyTrackId: '0ZUyOXrqKeNqpIcqgT1qUN',
    spotifyUrl: 'https://open.spotify.com/track/0ZUyOXrqKeNqpIcqgT1qUN',
    artwork: [{ url: 'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e027da22f5c00046d19a8a8d90f', width: 300, height: 300 }],
  },
  {
    title: '111',
    type: 'single',
    releaseDate: '2026-04-27',
    spotifyTrackId: '3PWi87AnJvcEm44aAvCULh',
    spotifyUrl: 'https://open.spotify.com/track/3PWi87AnJvcEm44aAvCULh',
    artwork: [{ url: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02833fa7f75dce7569a5834be1', width: 300, height: 300 }],
  },
  {
    title: 'Beautiful Tragedy (Saboteur)',
    type: 'single',
    releaseDate: '2026-08-14',
    spotifyTrackId: '58ALLf0mOnxTeEzpwCfHsu',
    spotifyUrl: 'https://open.spotify.com/track/58ALLf0mOnxTeEzpwCfHsu',
    artwork: [{ url: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e025f8d22a0a011b42b71b90f2d', width: 300, height: 300 }],
  },
];
