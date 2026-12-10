#!/usr/bin/env node
// Content validation: node scripts/validate-content.mjs [--verbose]
//
// FAIL (exit 1): broken data that visitors would see (duplicate slugs, unparseable dates,
//   missing/case-mismatched assets, two shows sharing one gallery or video list, …).
// WARN (exit 0): things to clean up (banned placeholder strings, big files in public/, …).
// Flip a check between warn and fail in SEVERITY below.
//
// Loads the data modules directly with Node's ESM loader (they are plain JS: no JSX, no Vite).
process.removeAllListeners('warning'); // hide MODULE_TYPELESS_PACKAGE_JSON noise for src/*.js

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const PUBLIC = path.join(ROOT, 'public');
const VERBOSE = process.argv.includes('--verbose');
const MAX_LIST = VERBOSE ? Infinity : 8;

export const SEVERITY = {
  moduleLoad: 'fail',
  duplicateSlug: 'fail',
  badDate: 'fail',
  missingDate: 'warn',
  missingAsset: 'fail',
  assetCase: 'fail',
  bannedString: 'warn', // Wave 2 fixes the pages; the lead flips this to 'fail' afterwards
  bigPublicFile: 'warn',
  sharedGallery: 'fail',
  sharedVideos: 'fail',
  staleUpcoming: 'warn',
  youtubeId: 'warn',
  urlUnsafeSlug: 'warn',
  missingSpotifyLink: 'fail',
};

const BANNED = [
  { s: 'vanyllagodzylla1282', why: 'dead YouTube handle (use src/config/social.js)' },
  { s: 'dQw4w9WgXcQ', why: 'Rick Astley placeholder embed' },
  { s: 'embed/undefined', why: 'YouTube embed without an ID' },
  { s: 'track/xxx', why: 'placeholder Spotify track link' },
  { s: '500K Views', why: 'unverified timeline placeholder' },
  { s: 'Neon Godzilla', why: 'unverified timeline placeholder' },
  { s: 'first tour across the East Coast', why: 'unverified timeline placeholder' },
  { s: 'QVKVcALMHoY', why: 'one YouTube ID used as a placeholder link for many songs' },
];

const BIG_FILE_BYTES = 1024 * 1024;
const BIG_FILE_ALLOW = [/^[A-Z0-9]+PHOTOS\//]; // legacy gallery folders (move to Blob in Wave 4)
const ASSET_EXT = 'png|jpe?g|webp|gif|svg|avif|ico|heic|tiff?|mp3|wav|m4a|aac|ogg|mp4|webm|pdf';
const ASSET_RE = new RegExp(`\\.(?:${ASSET_EXT})$`, 'i');
const TEXT_EXT = /\.(jsx?|mjs|css|html|json|txt|md)$/i;

// ---------------------------------------------------------------------------
const findings = []; // { check, level, msg }
const checksRun = new Set();
function report(check, msg) {
  findings.push({ check, level: SEVERITY[check] || 'warn', msg });
}
function ran(check) { checksRun.add(check); }

function walk(dir, { skipDirs = [] } = {}) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.DS_Store') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (skipDirs.includes(ent.name)) continue;
      out.push(...walk(full, { skipDirs }));
    } else out.push(full);
  }
  return out;
}

async function load(rel) {
  ran('moduleLoad');
  try {
    return await import(pathToFileURL(path.join(ROOT, rel)).href);
  } catch (err) {
    report('moduleLoad', `${rel}: ${err.message.split('\n')[0]}`);
    return null;
  }
}

function dupes(list) {
  const seen = new Set(); const d = new Set();
  for (const x of list) { if (seen.has(x)) d.add(x); seen.add(x); }
  return [...d];
}

// ---------------------------------------------------------------------------
// public/ index (exact case + case-insensitive)
const publicFiles = walk(PUBLIC).map((f) => path.relative(PUBLIC, f).split(path.sep).join('/'));
const publicExact = new Set(publicFiles);
const publicLower = new Map(publicFiles.map((f) => [f.toLowerCase(), f]));

function checkAsset(ref, where) {
  if (!ref || /^(https?:|data:|blob:)/.test(ref) || ref.startsWith('//')) return;
  let rel = ref.split(/[?#]/)[0].replace(/^\.?\//, '');
  try { rel = decodeURI(rel); } catch { /* keep raw */ }
  ran('missingAsset');
  if (publicExact.has(rel)) return;
  const ci = publicLower.get(rel.toLowerCase());
  if (ci) report('assetCase', `${where}: "${ref}" → file is "/${ci}" (case differs; breaks on Vercel)`);
  else report('missingAsset', `${where}: "${ref}" not found in public/`);
}

function collectAssetStrings(value, out = []) {
  if (typeof value === 'string') { if (ASSET_RE.test(value.split(/[?#]/)[0])) out.push(value); }
  else if (Array.isArray(value)) value.forEach((v) => collectAssetStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectAssetStrings(v, out));
  return out;
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

// ---------------------------------------------------------------------------
async function main() {
  const t0 = Date.now();
  const [videoMod, showsMod, musicMod, merchMod, legacyMod, releasesMod] = await Promise.all([
    load('src/videoData.js'), load('src/Showsdata.js'), load('src/musicData.js'),
    load('src/merchData.js'), load('src/data/legacyShows.js'), load('src/data/releasesModel.js'),
  ]);
  const showData = videoMod?.showData || {};
  const upcoming = showsMod?.upcomingShows || [];
  const originals = musicMod?.originalReleases || [];
  const covers = musicMod?.coverReleases || [];
  const merch = merchMod?.merchItems || [];
  const { parseLegacyDate } = await import(pathToFileURL(path.join(SRC, 'data/showsModel.js')).href);

  // --- duplicate slugs -----------------------------------------------------
  ran('duplicateSlug');
  const videoSrc = fs.readFileSync(path.join(SRC, 'videoData.js'), 'utf8');
  const rawKeys = [...videoSrc.matchAll(/^\s*"?([A-Za-z0-9_-]+)"?\s*:\s*\{/gm)].map((m) => m[1]);
  for (const d of dupes(rawKeys)) report('duplicateSlug', `videoData.js: key "${d}" is defined twice (the second silently wins)`);
  for (const d of dupes(upcoming.map((s) => s.slug))) report('duplicateSlug', `Showsdata.js: slug "${d}" used twice`);
  if (legacyMod?.legacyShows) {
    const keys = legacyMod.legacyShows.flatMap((s) => [s.slug, ...(s.aliases || [])]);
    for (const d of dupes(keys)) report('duplicateSlug', `shows: slug/alias "${d}" used by two shows`);
    for (const d of dupes(keys.map((k) => k.toLowerCase())).filter((k) => !dupes(keys).includes(k))) {
      report('duplicateSlug', `shows: slugs differing only by case: "${d}"`);
    }
  }
  for (const d of dupes(originals.map((r) => r.id))) report('duplicateSlug', `musicData originalReleases: id "${d}" used twice`);
  for (const d of dupes(covers.map((r) => r.id))) report('duplicateSlug', `musicData coverReleases: id "${d}" used twice`);
  for (const d of dupes(merch.map((m) => m.id))) report('duplicateSlug', `merchData: id "${d}" used twice`);
  ran('urlUnsafeSlug');
  for (const c of covers) if (/[^A-Za-z0-9_-]/.test(c.id)) report('urlUnsafeSlug', `cover id "${c.id}" has URL-unsafe characters (/music/covers/${encodeURIComponent(c.id)})`);
  let staticReleases = null;
  if (releasesMod?.getStaticReleases) {
    try {
      staticReleases = releasesMod.getStaticReleases();
      for (const d of dupes(staticReleases.releases.map((r) => r.slug))) report('duplicateSlug', `releases: slug "${d}" used twice`);
      for (const d of dupes(staticReleases.tracks.map((t) => t.slug))) report('duplicateSlug', `release tracks: slug "${d}" used twice`);
      for (const r of originals) if (!staticReleases.bySlug(r.id)) report('duplicateSlug', `release model lost legacy page /music/${r.id}`);
    } catch (err) {
      report('moduleLoad', `getStaticReleases() threw: ${err.message}`);
    }
  }

  // --- dates ---------------------------------------------------------------
  ran('badDate');
  for (const s of upcoming) if (!parseLegacyDate(s.date)) report('badDate', `Showsdata.js "${s.slug}": date "${s.date}"`);
  for (const [k, v] of Object.entries(showData)) {
    if (!v.date) { ran('missingDate'); report('missingDate', `videoData.js "${k}": no date (hidden from Past Shows and galleries)`); }
    else if (!parseLegacyDate(v.date)) report('badDate', `videoData.js "${k}": date "${v.date}"`);
  }
  if (staticReleases) {
    for (const r of staticReleases.releases) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.releaseDate || '') || Number.isNaN(Date.parse(r.releaseDate))) report('badDate', `release "${r.slug}": releaseDate "${r.releaseDate}"`);
    }
  }

  // --- stale "upcoming" ------------------------------------------------------
  ran('staleUpcoming');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const stale = upcoming.filter((s) => { const d = parseLegacyDate(s.date); return d && d < today; });
  if (stale.length) report('staleUpcoming', `Showsdata.js: ${stale.length}/${upcoming.length} "upcoming" shows are in the past (${stale.map((s) => s.slug).join(', ')}). Pages using useShows() split by date automatically.`);

  // --- shared galleries / video lists --------------------------------------
  ran('sharedGallery'); ran('sharedVideos');
  const folderOwners = new Map();
  for (const [k, v] of Object.entries(showData)) {
    const folders = new Set((v.photos || []).filter((p) => typeof p === 'string').map((p) => p.replace(/^\//, '').split('/')[0]));
    for (const f of folders) folderOwners.set(f, [...(folderOwners.get(f) || []), k]);
  }
  for (const [f, owners] of folderOwners) if (owners.length > 1) report('sharedGallery', `gallery folder "${f}" is used by ${owners.join(', ')}`);
  const videoOwners = new Map();
  for (const [k, v] of Object.entries(showData)) {
    const vids = (v.videos || []).filter((x) => typeof x === 'string');
    if (vids.length > 3) { const key = vids.join(','); videoOwners.set(key, [...(videoOwners.get(key) || []), k]); }
  }
  for (const owners of videoOwners.values()) if (owners.length > 1) report('sharedVideos', `identical video lists on ${owners.join(', ')}`);

  // --- YouTube IDs ---------------------------------------------------------
  ran('youtubeId');
  for (const [k, v] of Object.entries(showData)) {
    for (const id of v.videos || []) if (typeof id === 'string' && !YT_ID.test(id)) report('youtubeId', `videoData "${k}": invalid YouTube ID "${id}"`);
  }
  for (const r of [...originals, ...covers]) {
    if (r.youtubeId && !YT_ID.test(r.youtubeId)) report('youtubeId', `musicData "${r.id}": invalid YouTube ID "${r.youtubeId}"`);
  }
  const noVideo = covers.filter((c) => !c.youtubeId).length;
  if (noVideo) report('youtubeId', `musicData: ${noVideo}/${covers.length} covers have no youtubeId (cover pages must render no embed)`);

  // --- Spotify links -------------------------------------------------------
  ran('missingSpotifyLink');
  for (const r of originals) if (!/^https:\/\/open\.spotify\.com\//.test(r.spotifyLink || '')) report('missingSpotifyLink', `musicData "${r.id}": spotifyLink missing/invalid`);
  if (staticReleases) for (const r of staticReleases.releases) if (!r.spotifyLink) report('missingSpotifyLink', `release "${r.slug}": no Spotify link`);

  // --- assets referenced by data -------------------------------------------
  for (const s of upcoming) {
    for (const f of ['poster', 'thumbnail']) {
      if (s[f]) checkAsset(String(s[f]).startsWith('/') ? s[f] : `showposters/${s[f]}`, `Showsdata.js "${s.slug}".${f}`);
    }
  }
  for (const [k, v] of Object.entries(showData)) for (const ref of new Set(collectAssetStrings(v))) checkAsset(ref, `videoData.js "${k}"`);
  for (const r of [...originals, ...covers]) for (const ref of collectAssetStrings({ cover: r.cover })) checkAsset(ref, `musicData.js "${r.id}"`);
  if (musicMod?.ALBUM_WHERE_THE_ANGELS_BURN) checkAsset(musicMod.ALBUM_WHERE_THE_ANGELS_BURN.cover, 'musicData.js album');
  for (const m of merch) for (const ref of new Set(collectAssetStrings(m))) checkAsset(ref, `merchData.js "${m.id}"`);

  // --- assets in source string literals + banned strings ---------------------
  ran('bannedString');
  const literalRe = new RegExp(`(["'\`])(\\/[^"'\`\\s<>{}$]*?\\.(?:${ASSET_EXT}))\\1|url\\(\\s*["']?(\\/[^"')\\s]+?\\.(?:${ASSET_EXT}))["']?\\s*\\)`, 'gi');
  const dataFiles = new Set(['videoData.js', 'Showsdata.js', 'musicData.js', 'merchData.js'].map((f) => path.join(SRC, f)));
  const srcFiles = walk(SRC, { skipDirs: ['node_modules'] }).filter((f) => TEXT_EXT.test(f));
  const indexHtml = path.join(ROOT, 'index.html');
  const bannedHits = new Map();
  for (const file of [...srcFiles, ...(fs.existsSync(indexHtml) ? [indexHtml] : [])]) {
    const rel = path.relative(ROOT, file);
    const text = fs.readFileSync(file, 'utf8');
    if (/\.(jsx?|mjs|css|html)$/i.test(file) && !dataFiles.has(file)) {
      const seen = new Set();
      for (const m of text.matchAll(literalRe)) {
        const ref = m[2] || m[3];
        if (!ref || seen.has(ref)) continue;
        seen.add(ref);
        const line = text.slice(0, m.index).split('\n').length;
        checkAsset(ref, `${rel}:${line}`);
      }
    }
    if (file.startsWith(SRC)) {
      for (const b of BANNED) {
        const count = text.split(b.s).length - 1;
        if (count) bannedHits.set(b.s, [...(bannedHits.get(b.s) || []), `${rel} (${count})`]);
      }
    }
  }
  for (const b of BANNED) {
    const hits = bannedHits.get(b.s);
    if (hits) report('bannedString', `"${b.s}" — ${b.why}: ${hits.length} file(s): ${hits.slice(0, 6).join(', ')}${hits.length > 6 ? ', …' : ''}`);
  }

  // --- big files in public/ --------------------------------------------------
  ran('bigPublicFile');
  const big = publicFiles
    .filter((f) => !BIG_FILE_ALLOW.some((re) => re.test(f)))
    .map((f) => ({ f, size: fs.statSync(path.join(PUBLIC, f)).size }))
    .filter((x) => x.size > BIG_FILE_BYTES)
    .sort((a, b) => b.size - a.size);
  if (big.length) {
    const total = big.reduce((n, x) => n + x.size, 0);
    report('bigPublicFile', `${big.length} file(s) > 1 MB in public/ (outside legacy *PHOTOS folders), ${(total / 1048576).toFixed(0)} MB total. Largest: ${big.slice(0, 5).map((x) => `${x.f} ${(x.size / 1048576).toFixed(1)} MB`).join(', ')}`);
  }

  // --- summary ---------------------------------------------------------------
  const fails = findings.filter((f) => f.level === 'fail');
  const warns = findings.filter((f) => f.level === 'warn');
  const byCheck = (list) => list.reduce((m, f) => m.set(f.check, [...(m.get(f.check) || []), f.msg]), new Map());
  const print = (label, list) => {
    for (const [check, msgs] of byCheck(list)) {
      console.log(`\n${label} ${check} (${msgs.length})`);
      msgs.slice(0, MAX_LIST).forEach((m) => console.log(`  - ${m}`));
      if (msgs.length > MAX_LIST) console.log(`  … ${msgs.length - MAX_LIST} more (run with --verbose)`);
    }
  };
  console.log(`validate-content: ${Object.keys(showData).length} show pages, ${upcoming.length} legacy upcoming, ` +
    `${originals.length} songs, ${covers.length} covers, ${merch.length} merch items, ${publicFiles.length} public files`);
  print('FAIL', fails);
  print('WARN', warns);
  const passed = [...checksRun].filter((c) => !findings.some((f) => f.check === c));
  console.log(`\nPassed: ${passed.join(', ') || '—'}`);
  console.log(`Result: ${fails.length} fail, ${warns.length} warn (${Date.now() - t0} ms)`);
  process.exitCode = fails.length ? 1 : 0;
}

main().catch((err) => {
  console.error('validate-content crashed:', err);
  process.exitCode = 1;
});
