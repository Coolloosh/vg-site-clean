// Pure functions: Publish-folder conventions (audit/04 §5.1) → planned albums.
// No I/O here so everything is unit-testable (tests/media/folders.test.js).
import {
  AUDIO_EXTS, DRIVE_PLACEHOLDER_EXTS, IMAGE_EXTS, RAW_EXTS, SIDECAR_NAMES,
} from './config.mjs';
import { extOf, naturalCompare, slugify } from './util.mjs';

const DRIVE_FOLDER = 'application/vnd.google-apps.folder';
const DRIVE_SHORTCUT = 'application/vnd.google-apps.shortcut';

/**
 * Why a file/folder must be skipped, or null to keep it.
 * @param {string} name
 * @param {{isFolder?: boolean, mimeType?: string, isSymlink?: boolean}} [o]
 */
export function skipReason(name, o = {}) {
  if (!name) return 'empty name';
  if (name.startsWith('_')) return 'underscore prefix (kept private)';
  if (name.startsWith('.') || name === 'desktop.ini' || name === 'Icon\r' || name === 'Thumbs.db') return 'system file';
  if (o.isSymlink) return 'symlink/shortcut (publish the real file instead)';
  if (o.mimeType === DRIVE_SHORTCUT) return 'Drive shortcut (copy the real file into Publish/)';
  if (o.isFolder || o.mimeType === DRIVE_FOLDER) return null;
  if (o.mimeType && o.mimeType.startsWith('application/vnd.google-apps.')) return 'Google Docs/Sheets file (not media)';
  const ext = extOf(name);
  if (DRIVE_PLACEHOLDER_EXTS.has(ext)) return 'Drive for desktop placeholder/shortcut file';
  if (SIDECAR_NAMES.has(name.toLowerCase())) return null;
  if (RAW_EXTS.has(ext)) return 'RAW camera file (export a JPEG/TIFF instead)';
  if (IMAGE_EXTS.has(ext) || AUDIO_EXTS.has(ext)) return null;
  return `unsupported file type "${ext || '(none)'}"`;
}

export const isImageName = (n) => IMAGE_EXTS.has(extOf(n));
export const isAudioName = (n) => AUDIO_EXTS.has(extOf(n));
export const isSidecarName = (n) => SIDECAR_NAMES.has(String(n).toLowerCase());

const DATE_RE = /^(\d{4})[-._](\d{2})[-._](\d{2})\s+(.+)$/;
const CITY_RE = /^[\p{L} .'-]+\s+[A-Z]{2}$/u;

/**
 * "2026-01-17 Deer Park Tavern, Newark DE" →
 * { date:"2026-01-17", title:"Deer Park Tavern", location:"Newark DE", slug:"2026-01-17-deer-park-tavern" }
 * Returns null when the folder name doesn't start with a date.
 */
export function parseShowFolder(name) {
  const m = DATE_RE.exec(String(name).trim());
  if (!m) return null;
  const [, y, mo, d, rest] = m;
  const date = `${y}-${mo}-${d}`;
  if (Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || +mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
  let title = rest.trim();
  let location = null;
  const comma = title.lastIndexOf(',');
  if (comma > 0) {
    const tail = title.slice(comma + 1).trim();
    if (CITY_RE.test(tail)) {
      location = tail;
      title = title.slice(0, comma).trim();
    }
  }
  const titleSlug = slugify(title);
  if (!titleSlug) return null;
  return { date, title, location, slug: `${date}-${titleSlug}` };
}

/**
 * Parse a Drive description (file or folder) into fields.
 * Lines: "Photos: Name" (credit), "Alt: …", "Caption: …", "Slug: …", "Title: …", "Date: …".
 * Unlabelled lines: first = alt text, the rest = caption.
 */
export function parseDescription(text) {
  const out = {};
  const plain = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(photos?|credit|alt|caption|slug|title|date)\s*:\s*(.*)$/i.exec(line);
    if (m) {
      const k = m[1].toLowerCase();
      const v = m[2].trim();
      if (!v) continue;
      if (k === 'photo' || k === 'photos' || k === 'credit') out.credit = v;
      else if (k === 'slug') out.slug = slugify(v);
      else out[k] = v;
    } else {
      plain.push(line);
    }
  }
  if (!out.alt && plain.length) out.alt = plain.shift();
  if (!out.caption && plain.length) out.caption = plain.join('\n');
  return out;
}

/**
 * captions.txt sidecar (local mode; Drive descriptions are not visible through Drive for desktop).
 *   # comment
 *   Photos: Jane Doe            ← album credit
 *   Slug: custom-slug / Title: … / Cover: IMG_0001.jpg
 *   IMG_0001.jpg: Alt text | Optional caption | Photos: Someone
 */
export function parseCaptionsTxt(text) {
  const album = {};
  const photos = {};
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (isImageName(key)) {
      const entry = {};
      const plain = [];
      for (const seg of value.split(/\s+\|\s+|\s*\|\s*/)) {
        const s = seg.trim();
        if (!s) continue;
        const m = /^(photos?|credit)\s*:\s*(.+)$/i.exec(s);
        if (m) entry.credit = m[2].trim();
        else plain.push(s);
      }
      if (plain[0]) entry.alt = plain[0];
      if (plain[1]) entry.caption = plain.slice(1).join(' | ');
      photos[key.toLowerCase()] = entry;
    } else {
      const k = key.toLowerCase();
      if (!value) continue;
      if (k === 'photos' || k === 'photo' || k === 'credit') album.credit = value;
      else if (k === 'slug') album.slug = slugify(value);
      else if (k === 'title' || k === 'date' || k === 'cover') album[k] = value;
    }
  }
  return { album, photos };
}

/** album.json sidecar: { title, slug, date, credit, cover, photos: { "IMG.jpg": {alt, caption, credit} } } */
export function parseAlbumJson(text) {
  const j = JSON.parse(text);
  const album = {};
  for (const k of ['title', 'date', 'credit', 'cover']) if (typeof j[k] === 'string' && j[k].trim()) album[k] = j[k].trim();
  if (typeof j.slug === 'string' && j.slug.trim()) album.slug = slugify(j.slug);
  const photos = {};
  for (const [name, v] of Object.entries(j.photos ?? {})) {
    if (!v || typeof v !== 'object') continue;
    const e = {};
    for (const k of ['alt', 'caption', 'credit']) if (typeof v[k] === 'string' && v[k].trim()) e[k] = v[k].trim();
    photos[name.toLowerCase()] = e;
  }
  return { album, photos };
}

const PREFIX_RE = /^(\d+)[\s._-]/;

/**
 * Album order: cover first; then files with a numeric prefix ("01-", "002_") by filename;
 * then the rest by capture time (EXIF / Drive imageMediaMetadata.time), then by filename.
 */
export function sortPhotos(photos, coverName = null) {
  const cover = coverName ? coverName.toLowerCase() : null;
  const rank = (p) => (cover && p.name.toLowerCase() === cover ? 0 : PREFIX_RE.test(p.name) ? 1 : 2);
  const time = (p) => {
    const t = p.captureTime ? Date.parse(p.captureTime) : NaN;
    return Number.isNaN(t) ? Infinity : t;
  };
  return [...photos].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r) return r;
    if (rank(a) === 2) {
      const ta = time(a);
      const tb = time(b);
      if (ta !== tb) return ta < tb ? -1 : 1;
    }
    return naturalCompare(a.relName ?? a.name, b.relName ?? b.name);
  });
}

/** EXIF "2017:08:21 12:00:00" (Drive/EXIF style) → ISO string, or null. */
export function exifTimeToIso(s) {
  if (!s) return null;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(s).trim());
  if (!m) return null;
  if (m[1] === '0000') return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
}

function defaultAlt(album, n) {
  const where = album.kind === 'show'
    ? `Vanylla Godzylla live at ${album.title}${album.date ? `, ${album.date}` : ''}`
    : `Vanylla Godzylla — ${album.title}`;
  return `${where} (photo ${n})`;
}

/**
 * Group source entries (already skip-filtered) into albums + audio tracks.
 * @param {Array} entries  [{kind:'folder'|'file', path:string[], name, md5, size, description, captureTime, text?}]
 *   `path` is relative to the Publish root and includes the entry's own name.
 *   Sidecar file entries must carry `text`.
 * @returns {{albums: Array, audio: Array, warnings: string[]}}
 */
export function planAlbums(entries) {
  const warnings = [];
  const folders = new Map(); // "a/b" -> folder entry
  for (const e of entries) if (e.kind === 'folder') folders.set(e.path.join('/'), e);

  const groups = new Map(); // albumKey -> group
  const audio = [];

  const albumFor = (path) => {
    // path = folder path segments of the file (without the file name)
    const [top, second] = path;
    if (!top) return { error: 'file sits directly in Publish/ (put it in an album folder)' };
    const topLower = top.toLowerCase();
    if (topLower === 'audio') return { audio: true };
    if (topLower === 'shows') {
      if (!second) return { error: 'file sits directly in Publish/Shows (put it in a "YYYY-MM-DD Venue" folder)' };
      const parsed = parseShowFolder(second);
      if (!parsed) return { error: `show folder "${second}" must start with a date: "YYYY-MM-DD Venue[, City ST]"` };
      return { key: `Shows/${second}`, folderPath: ['Shows', second], kind: 'show', ...parsed };
    }
    if (second) {
      const parsed = parseShowFolder(second);
      return {
        key: `${top}/${second}`,
        folderPath: [top, second],
        kind: slugify(top),
        title: parsed ? parsed.title : second,
        date: parsed ? parsed.date : null,
        location: parsed ? parsed.location : null,
        slug: `${slugify(top)}-${parsed ? parsed.slug : slugify(second)}`,
      };
    }
    return { key: top, folderPath: [top], kind: slugify(top), title: top, date: null, location: null, slug: slugify(top) };
  };

  for (const e of entries) {
    if (e.kind !== 'file') continue;
    const dir = e.path.slice(0, -1);
    const where = albumFor(dir);
    if (where.error) {
      warnings.push(`${e.path.join('/')}: ${where.error} — skipped`);
      continue;
    }
    if (where.audio) {
      if (isAudioName(e.name)) audio.push(e);
      else if (!isSidecarName(e.name)) warnings.push(`${e.path.join('/')}: only audio files are published from Audio/ — skipped`);
      continue;
    }
    let g = groups.get(where.key);
    if (!g) {
      g = { ...where, files: [], sidecars: [] };
      groups.set(where.key, g);
    }
    if (isSidecarName(e.name)) {
      if (dir.length === g.folderPath.length) g.sidecars.push(e);
      continue;
    }
    if (isAudioName(e.name)) {
      warnings.push(`${e.path.join('/')}: audio belongs in Publish/Audio — skipped`);
      continue;
    }
    if (!isImageName(e.name)) continue;
    g.files.push({ ...e, relName: e.path.slice(g.folderPath.length).join('/') });
  }

  const albums = [];
  const slugsSeen = new Map();
  for (const g of groups.values()) {
    const folder = folders.get(g.folderPath.join('/'));
    const folderMeta = parseDescription(folder?.description);
    // Sidecars: album.json overrides captions.txt overrides Drive descriptions.
    let side = { album: {}, photos: {} };
    const isJson = (s) => (s.name.toLowerCase() === 'album.json' ? 1 : 0);
    for (const s of [...g.sidecars].sort((a, b) => isJson(a) - isJson(b))) {
      try {
        const parsed = s.name.toLowerCase() === 'album.json' ? parseAlbumJson(s.text ?? '') : parseCaptionsTxt(s.text ?? '');
        side = { album: { ...side.album, ...parsed.album }, photos: { ...side.photos } };
        for (const [k, v] of Object.entries(parsed.photos)) side.photos[k] = { ...side.photos[k], ...v };
      } catch (err) {
        warnings.push(`${[...g.folderPath, s.name].join('/')}: could not parse (${err.message}) — ignored`);
      }
    }
    const meta = { ...folderMeta, ...side.album };
    // The folder description's first plain line is not an album caption; only labelled keys apply.
    const album = {
      slug: meta.slug || g.slug,
      title: meta.title || g.title,
      date: meta.date && /^\d{4}-\d{2}-\d{2}$/.test(meta.date) ? meta.date : g.date,
      location: g.location,
      kind: g.kind,
      credit: meta.credit || null,
      folderPath: g.folderPath,
      photos: [],
    };
    if (!album.slug) {
      warnings.push(`${g.folderPath.join('/')}: could not derive a slug — skipped`);
      continue;
    }
    if (slugsSeen.has(album.slug)) {
      const n = slugsSeen.get(album.slug) + 1;
      slugsSeen.set(album.slug, n);
      warnings.push(`${g.folderPath.join('/')}: slug "${album.slug}" already used — using "${album.slug}-${n}" (set "slug:" to fix)`);
      album.slug = `${album.slug}-${n}`;
    } else slugsSeen.set(album.slug, 1);

    // De-duplicate by md5 within the album.
    const seen = new Map();
    const files = [];
    for (const f of [...g.files].sort((a, b) => naturalCompare(a.relName, b.relName))) {
      if (!f.md5) {
        warnings.push(`${f.path.join('/')}: no checksum available — skipped`);
        continue;
      }
      if (seen.has(f.md5)) {
        warnings.push(`${f.path.join('/')}: duplicate of ${seen.get(f.md5)} — skipped`);
        continue;
      }
      seen.set(f.md5, f.relName);
      files.push(f);
    }
    if (!files.length) {
      warnings.push(`${g.folderPath.join('/')}: no publishable photos — album skipped`);
      continue;
    }
    let coverName = meta.cover ?? null;
    if (coverName && !files.some((f) => f.relName.toLowerCase() === coverName.toLowerCase() || f.name.toLowerCase() === coverName.toLowerCase())) {
      warnings.push(`${g.folderPath.join('/')}: cover "${coverName}" not found — using default`);
      coverName = null;
    }
    if (!coverName) coverName = files.find((f) => /^cover/i.test(f.name))?.name ?? null;
    const sorted = sortPhotos(files.map((f) => ({ ...f })), coverName);
    sorted.forEach((f, i) => {
      const fromSide = side.photos[f.relName.toLowerCase()] ?? side.photos[f.name.toLowerCase()] ?? {};
      const fromDesc = parseDescription(f.description);
      const m = { ...fromDesc, ...fromSide };
      album.photos.push({
        md5: f.md5,
        name: f.name,
        relName: f.relName,
        size: f.size ?? null,
        alt: m.alt || defaultAlt(album, i + 1),
        caption: m.caption || '',
        credit: m.credit || null,
        source: f,
      });
    });
    album.cover = album.photos[0].md5;
    albums.push(album);
  }

  audio.sort((a, b) => naturalCompare(a.path.join('/'), b.path.join('/')));
  const tracks = [];
  const audioSeen = new Set();
  for (const a of audio) {
    if (!a.md5 || audioSeen.has(a.md5)) continue;
    audioSeen.add(a.md5);
    const base = a.name.replace(/\.[^.]+$/, '');
    tracks.push({
      md5: a.md5,
      name: a.name,
      title: parseDescription(a.description).alt || base.replace(PREFIX_RE, '').trim() || base,
      source: a,
    });
  }
  return { albums, audio: tracks, warnings };
}
