# Publishing photos and audio (owner guide)

The website's photo galleries come from a Google Drive folder: **`VG Website/Publish`**.
You put photos in that folder, run the publisher (or let GitHub run it for you), and within
about a minute the photos are on the site: resized, compressed, and stripped of location data.
You don't compress, rename, edit code, commit or deploy anything.

- **Drive stays your private library.** Only what you place under `Publish/` can become public.
- **Videos stay on YouTube.** This guide covers photos and audio only.

---

## 1. What becomes public (read this once)

| In `Publish/` | Public on the website? |
|---|---|
| The photo (resized web copies, AVIF and WebP) | **Yes** |
| Folder name, for example `2026-01-17 Deer Park Tavern, Newark DE` | **Yes**: becomes the album title, date and location |
| Photo **Description** in Drive (Drive mode), or lines in `captions.txt` / `album.json` (local mode) | **Yes**: becomes the alt text and caption |
| `Photos: Name` credit line | **Yes**: shown as the photographer credit |
| Original file names, Drive IDs and links | No |
| Camera data (EXIF): GPS location, phone model, date | **No**, it is removed from every published copy |
| Files and folders whose names start with `_`, for example `_Inbox/` | No, they are never read |
| Anything outside `Publish/` | No, it is never read |

> ⚠ Don't type anything private in a photo's Description or in `captions.txt`. It is published.

---

## 2. Folder layout

```
VG Website/
  Publish/
    Shows/
      2026-01-17 Deer Park Tavern, Newark DE/   ← one folder per show
        cover.jpg                               ← optional: the album cover
        01-opener.jpg                           ← optional number prefix: sets the order
        IMG_4821.HEIC                           ← iPhone photos are fine
        DSC_0042.JPG
        _maybe-later.jpg                        ← "_" prefix: kept private
        captions.txt                            ← optional captions (see §5)
      _Inbox/                                   ← "_" folder: a staging area, never published
    Band/                                       ← band/member photos (one album)
    Press/                                      ← press photos; subfolders become separate albums
    Audio/                                      ← optional: tracks for an on-site player (AAC encode)
```

**Show folder names** must start with the date: `YYYY-MM-DD Title` or
`YYYY-MM-DD Title, City ST`. The site address of the album is made from the date and the
title, for example `2026-01-17-deer-park-tavern`. To use a different address, add
`slug: my-address` (see §5).

**To link an album to a show page**, put `Album: 2026-01-17-deer-park-tavern` in the show's
Google Calendar event description (see `docs/content-guide.md`).

**Accepted files:** JPEG, PNG, WebP, TIFF, HEIC/HEIF (iPhone) and AVIF, at any size.
Audio (in `Audio/` only): WAV, AIFF, FLAC, MP3 or M4A.
Not accepted (skipped with a message): RAW camera files (NEF, CR2, ARW, DNG; export a JPEG
instead), videos (use YouTube), Google Docs, shortcuts.

---

## 3. One-time setup

Pick **one** of the two ways to run the publisher. You can switch later; nothing is lost.

### Option A: from your Mac, through Google Drive for desktop (simplest)

There's no Google Cloud setup. You run one command when you want to publish.

1. Install **Google Drive for desktop** and sign in with the band's Google account.
2. In Drive, create `VG Website/Publish/Shows/` (plus `Band/`, `Press/` and `Audio/` if wanted).
3. In Finder, right-click `Publish` → **Available offline**. Otherwise every run has to
   download the photos first.
4. Find the folder's path. It is usually:
   `~/Library/CloudStorage/GoogleDrive-<your email>/My Drive/VG Website/Publish`
5. Get the storage key: Vercel → your project → **Storage** → the Blob store → **.env.local**
   tab. Copy `BLOB_READ_WRITE_TOKEN=…` into a file called `.env.local` in the website folder.
   This file is private; never commit it.
6. Test it (nothing is written):
   ```sh
   node --env-file=.env.local scripts/media-publish.mjs \
     --source "local:$HOME/Library/CloudStorage/GoogleDrive-you@gmail.com/My Drive/VG Website/Publish" \
     --dry-run
   ```
   Tip: put `MEDIA_SOURCE=local:/full/path/to/Publish` in `.env.local` so you can leave
   out `--source`.

> **Captions in Option A:** Drive for desktop doesn't show Drive "Descriptions" to programs
> on your Mac. Use a `captions.txt` or `album.json` file in the album folder instead (§5).
> Descriptions do work in Option B.

### Option B: automatic, with GitHub Actions (hands-off)

GitHub runs the publisher every 6 hours, and you can also press **Run workflow** in the
GitHub app.

1. **Google Cloud** (the same project as the Calendar API key is fine):
   1. APIs & Services → enable the **Google Drive API**.
   2. IAM → Service Accounts → **Create service account** (for example `vg-media-reader`).
      It needs no project roles.
   3. Open the account → **Keys** → Add key → JSON. A `.json` file downloads.
2. **Google Drive:** share **only the `Publish` folder** with the service account's email
   (`…@….iam.gserviceaccount.com`) as **Viewer**.
   - Copy the folder ID from its URL: `https://drive.google.com/drive/folders/<THIS PART>`.
   - On Google Workspace, an admin setting may block sharing outside your domain or creating
     keys. If so, ask the admin, or use Option A.
3. **GitHub** → repository → Settings → **Secrets and variables → Actions**:
   - Secret `GDRIVE_SA_KEY`: paste the entire contents of the JSON key file.
   - Secret `BLOB_READ_WRITE_TOKEN`: the Blob store token.
   - Variable `GDRIVE_PUBLISH_FOLDER_ID`: the folder ID from step 2.
   - *(Optional)* Secret `VERCEL_DEPLOY_HOOK_URL`: from Vercel → Project → Settings → Git →
     Deploy Hooks. It refreshes prerendered pages after a publish; the galleries update
     without it.
   - *(Optional)* Variable `MEDIA_PUBLIC_BASE`: only if you put a custom domain in front of Blob.
4. Delete the downloaded JSON key from your computer once it's in GitHub. Rotate it yearly.
5. GitHub → **Actions → media-publish → Run workflow**, with "Dry run" ticked. Check the log.

Until these secrets exist, the workflow does nothing and shows a notice.

> **60-day rule:** GitHub pauses scheduled workflows after 60 days with no repository
> activity. The workflow re-enables itself on every run, which probably prevents the pause
> (not verified). If the schedule ever stops, open Actions → media-publish →
> **Enable workflow**, or press **Run workflow** once a month.

### Website side (once, for either option)

- In Vercel → Project → Settings → Environment Variables, set **`VITE_MEDIA_BASE_URL`** to
  the Blob store's public URL, for example `https://abc123.public.blob.vercel-storage.com`.
  The first real publish prints this URL, and it is also stored in `manifests/_state.json`.
  Redeploy once afterwards.
- Until `VITE_MEDIA_BASE_URL` is set, the site keeps showing the old built-in galleries.

---

## 4. Everyday tasks

| I want to… | Do this in `Publish/` | Then |
|---|---|---|
| **Add a show album** | Create `Shows/2026-01-17 Venue, City ST/` and copy in your picks | Publish |
| **Add photos** | Drop them into the album folder | Publish |
| **Remove a photo** | Move it out of `Publish/`, rename it to start with `_`, or delete it | Publish |
| **Replace a photo** (edited version) | Put the new file in; remove the old one | Publish |
| **Reorder** | Prefix file names `01-`, `02-`, … Unprefixed photos follow, in the order they were taken | Publish |
| **Choose the cover** | Name the photo `cover…` (for example `cover.jpg`), or add `Cover: IMG_1.jpg` to `captions.txt` | Publish |
| **Caption a photo / set alt text** | Option B: the photo's Drive **Description** (first line = alt text, the rest = caption). Option A: `captions.txt` | Publish |
| **Credit the photographer** | `Photos: Jane Doe` in the folder's Description (Option B) or in `captions.txt` | Publish |
| **Stage photos privately** | Use `Shows/_Inbox/` (never published), then move picks into the album | — |
| **Unpublish a whole album** | Move the folder out of `Publish/` (or rename it to start with `_`) | Publish |

**Publish** means:
- **Option A:** run the command from §3 without `--dry-run`. It prints the plan (`+` new,
  `~` changed, `−` removed), then the progress.
- **Option B:** wait for the next scheduled run (up to 6 hours), or press **Run workflow**.

Removed photos disappear from the site straight away. Their web copies are kept for at least
7 days, so a mistake can be undone (see §6).

---

## 5. Captions, credits and overrides

### `captions.txt` (put it in the album folder)
```
# Lines starting with # are notes and are ignored
Photos: Jane Doe                 ← photographer credit for the whole album
Slug: deer-park-jan-2026         ← optional: custom web address
Title: Deer Park Tavern (Night 1)← optional: custom title
Cover: IMG_0007.jpg              ← optional: cover photo
IMG_0042.jpg: Singer at the mic | Second set, everyone singing along
IMG_0050.HEIC: Crowd from the balcony | | Photos: A Fan
```
Each photo line is `file name: alt text | caption | Photos: credit`. Only the alt text is
needed.
- **Alt text** describes the photo for people using screen readers ("Drummer mid-fill under
  red lights").
- **Caption** is optional text shown with the photo.

### `album.json` (the same, for people who prefer JSON)
```json
{ "title": "Band Photos", "credit": "Press Kit", "cover": "promo.jpg",
  "photos": { "promo.jpg": { "alt": "The four members on a porch", "caption": "2025 promo" } } }
```

### Drive Descriptions (Option B)
- **Photo Description:** the first line is the alt text and the next lines are the caption.
  Add a `Photos: Name` line for a per-photo credit.
- **Folder Description:** `Photos: Name` (album credit), `slug: …`, `title: …`.
- Precedence when more than one is set: `album.json` > `captions.txt` > Drive Description.
- Photos without alt text get a generic one ("Vanylla Godzylla live at Deer Park Tavern,
  2026-01-17 (photo 3)").

---

## 6. Undo / rollback

Every publish keeps a copy of the previous site state (the last 10 versions).

```sh
node --env-file=.env.local scripts/media-publish.mjs --rollback list       # show versions
node --env-file=.env.local scripts/media-publish.mjs --rollback previous   # undo the last publish
node --env-file=.env.local scripts/media-publish.mjs --rollback 20261210T153000123Z
```

- Rollback switches the site back immediately.
- **Fix the `Publish` folder before the next publish.** The next run, including a scheduled
  one, publishes whatever is in the folder again.
- Photos removed more than 7 days ago that are no longer in any kept version are deleted
  from storage, so they can't be rolled back. Re-adding the file to `Publish/` brings them back.

---

## 7. Troubleshooting

| Message | What to do |
|---|---|
| `Publish folder not found` | Drive for desktop isn't running, or the path is wrong. Check the path in Finder (right-click → Get Info). |
| `cannot decode HEIC` | The Mac uses its built-in converter, and GitHub installs one. If it still fails, export the photo as JPEG. |
| `RAW camera file … skipped` | Export a JPEG or TIFF from your photo editor. |
| `Drive for desktop placeholder/shortcut file` / `Drive shortcut` | Shortcuts aren't published. Copy the real photo into `Publish/`. |
| `show folder "…" must start with a date` | Rename it `YYYY-MM-DD Title[, City ST]`. |
| `slug "…" already used` | Two albums have the same date and title. Add `slug: something-unique`. |
| `duplicate of … — skipped` | The same photo is in the album twice. Only one copy is published. |
| `✗ N file(s) failed` (exit code 1) | The rest were published. Failed files are not on the site. Fix them (or remove them), then publish again. |
| GitHub run "not configured" | Add the secrets and the variable from §3 Option B. |
| Drive `not found` (Option B) | Share the `Publish` folder with the service account, and check `GDRIVE_PUBLISH_FOLDER_ID`. |
| Galleries still show old photos | Check that `VITE_MEDIA_BASE_URL` is set in Vercel and that you redeployed once. Manifests are cached for about 1 minute. |

Logs in public GitHub repositories are public. They show album folders and file names, but
never photo contents or credentials.

---

## 8. For developers

- `scripts/media-publish.mjs`: the CLI (`--help`). Its parts are in `scripts/media/`:
  - `folders.mjs`: conventions
  - `diff.mjs`: diff and lifecycle
  - `manifest.mjs`: manifest shapes
  - `encode.mjs`: sharp
  - `sources/{local,drive}.mjs`
  - `storage/{blob,fs}.mjs`

  Local test run, with no credentials needed:
  `node scripts/media-publish.mjs --source local:/path/Publish --storage fs:/tmp/media-out --public-base http://localhost:8080`
- **Storage layout:**
  - Derivatives: `media/<md5>/<width>.{avif,webp}`, at widths 640/1280/1920/2560 (never
    upscaled), cached for 1 year and immutable.
  - Audio: `audio/<md5>.m4a` (AAC 160k).
  - Manifests (`max-age=60`): `manifests/index.json`, `manifests/albums/<slug>.json`,
    `manifests/audio.json`.
  - Rollback snapshots: `manifests/versions/<id>.json`.
  - `manifests/_state.json`: md5s, hashed file names and lifecycle data; no original names.
- **Write order:** derivatives → album manifests → version snapshot → `index.json` →
  state. A failed run never leaves the live index pointing at missing files.
- **Site:**
  - `src/media/api.js` provides `getAlbumIndex()` and `getAlbum(slug)`, plus the
    `useAlbum(slug)` and `useAlbumIndex()` hooks. These return `null` when
    `VITE_MEDIA_BASE_URL` is unset, so the legacy galleries are the fallback.
  - `--snapshot src/media/manifest-snapshot.json` writes a build-time fallback.
  - `<ResponsiveImage photo={photo} sizes="…" />` renders a manifest photo.
- **Site-chrome images** (logo, heroes, merch, posters): `node scripts/optimize-images.mjs`
  regenerates `public/img/*` and `src/media/siteImages.json` for every image path referenced
  in `src/`. It is idempotent and prunes stale files.
  - Use them with `<ResponsiveImage src="/music5.png" alt="…" sizes="…" />`.
  - Add `priority` only for the LCP image.
- **Album player audio:** `node scripts/media/encode-site-audio.mjs` encodes the
  `/songN.wav` tracks into `public/audio/` and writes `src/media/audio.json`. It uses AAC
  128k to keep the repo under 60 MB; pass `--bitrate 160k --force` if size isn't a concern.
- **CSP:** allow the Blob origin in `img-src` and `media-src`, and in `connect-src` for the
  manifests.
