# Keeping the site up to date

Shows and music now update themselves. Shows come from Google Calendar, and releases come from Spotify. You only edit code for lyrics, video links and the occasional fix.

## 1. Add a show (Google Calendar)

Add an event to the **VG Originals Shows** calendar, the public one the site reads. The site picks it up within about 5 minutes.

| Event field | What to put | Example |
|---|---|---|
| **Title** | Venue or show name. If the band shares one calendar with the covers act, start it with `[VG]`. | `Deer Park Tavern` / `[VG] Deer Park Tavern` |
| **Date / time** | Start time of the set. Use an all-day event if the time isn't known yet. | Sat Jan 17, 9:00 PM |
| **Location** | The venue's Google Maps address. The site shows "City, ST". | `Deer Park Tavern, 108 W Main St, Newark, DE 19711` |
| **Description** | Optional `Key: value` lines plus keywords (see below). | |

Description lines (each one is optional; capitals don't matter):

```
Tickets: https://www.eventbrite.com/e/...
Poster: https://.../poster.jpg
Album: 2026-01-17-deer-park-tavern
Videos: https://youtu.be/abc123xyz00, def456uvw11
Setlist: Nothing Left | Two Weeks Past | Flies of Desire
Slug: deer-park-jan-2026
Doors 8pm, $10 at the door
```

- **Keywords:** write any of these words anywhere in the title or description.
  - `Free` shows a "Free" badge.
  - `21+` shows an age badge.
  - `Sold out` hides the ticket button.
  - `Private` hides the address and shows only the city. Use it for house parties and other private events.
- **Other lines:** any line that isn't a `Key:` line is shown as notes.
- **Slug:** the show's web address is `/shows/<date>-<title>`, for example `/shows/2026-01-17-deer-park-tavern`. Add a `Slug:` line only if you want a different one. Once you've shared a link, don't change the title or date of the event: the address would change too.
- **Cancelled shows:** delete the event or mark it cancelled, and it disappears from the site.

## 2. After the show

You don't need to move anything: a show moves from **Upcoming** to **Past Shows** automatically. It stays under "Upcoming" until midnight Eastern on the day of the show. Then edit the same calendar event and add:

- **Photos:** publish the album first (see `docs/media-publishing.md`), then add `Album: <album-slug>` with the slug that the publishing step prints.
- **Videos:** upload the clips to YouTube, then add `Videos:` followed by the links or IDs, separated by commas.
- **Setlist:** add `Setlist: Song A | Song B | Song C`, or write `Setlist:` and put one song per line below it.

Old 2025 shows still come from `src/videoData.js`. If you also add one of those shows to the calendar (same date and venue), the site merges the two: the calendar's details win, and the old photos, videos and setlist are kept.

## 3. New releases (Spotify)

There's nothing to do. When a release goes live on Spotify, it appears on `/music` within about an hour. Its artwork, date and Spotify link come from Spotify, and the newest release is featured as "latest" automatically.

To add **lyrics, a YouTube video or a short blurb** to a song:

1. On GitHub, open `src/data/releaseExtras.js` and click the pencil icon (**Edit**).
2. Find the song's slug: it's the last part of its page address, for example `/music/frm` → `frm`.
3. Fill it in:
   ```js
   frm: {
     youtubeId: "abc123xyz00",
     blurb: "Recorded live at ...",
     lyrics: `First line
   Second line`,
   },
   ```
4. Click **Commit changes** to `main`. The site redeploys in a few minutes.

The 12 songs on *Where The Angels Burn* keep their lyrics and videos in `src/musicData.js`. Edit them there the same way.

## 4. If something looks wrong

| Problem | What to do |
|---|---|
| A show is missing or wrong | Check the calendar event: is it on the right calendar, is the calendar public, is the title tag right? Wait 5 minutes and reload. |
| Every show from the calendar disappeared, and only 2025 shows are left | The calendar couldn't be reached. Check the `GOOGLE_CALENDAR_ID` and `GOOGLE_API_KEY` env vars in Vercel. The site falls back to the bundled list, so it never shows a blank page. |
| A new release is missing | Spotify may still be processing it. Check `SPOTIFY_*` in Vercel. The site falls back to the bundled list. |
| A song page link broke after a title change on Spotify | Add a line to `src/data/slugOverrides.js` that maps the Spotify track ID to the old slug. |
| Anything else | Run `node scripts/validate-content.mjs`. It lists broken image paths, duplicate show addresses, bad dates and leftover placeholders. |

Entries marked `OWNER-VERIFY` in `src/videoData.js`, `src/Showsdata.js`, `src/musicData.js` and `src/data/*.js` are facts only the band can confirm, such as dates, venues and missing photos or videos.

## Settings (Vercel → Project → Settings → Environment Variables)

Names only; the values come from the band's accounts.

- `GOOGLE_CALENDAR_ID`
- `GOOGLE_API_KEY`
- `SHOWS_TITLE_TAG`: optional; set it to `[VG]` only if the calendar is shared with the covers act.
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_ARTIST_ID`
- `VITE_MEDIA_BASE_URL`: for photo albums, after the Blob store exists.
