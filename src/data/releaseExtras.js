// Release extras: things Spotify doesn't have (lyrics, YouTube video, a short blurb, local artwork).
// Keyed by the song's page slug (/music/<slug>) or by its Spotify ID.
//
// To add lyrics or a video for a new release (e.g. after it shows up on /music):
//   1. Open this file on GitHub → pencil icon (Edit).
//   2. Find the release's slug (the last part of its /music/... URL) and fill in the fields.
//   3. Commit to the main branch. Vercel redeploys in a couple of minutes.
//
// Fields (all optional):
//   lyrics:    `multi-line text in backticks`
//   youtubeId: "11-character YouTube ID" (the part after watch?v=)
//   blurb:     "One or two sentences about the song."
//   cover:     path of an image in the public/ folder, starting with a slash (overrides the Spotify artwork)
//
// The 12 songs from "Where The Angels Burn" keep their lyrics/videos in src/musicData.js.
export const releaseExtras = {
  // OWNER-VERIFY: add lyrics / YouTube IDs for the 2025–26 singles.
  frm: {},
  '111': {},
  'beautiful-tragedy-saboteur': {},
};
