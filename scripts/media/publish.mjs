// media:publish orchestration. See docs/media-publishing.md for the owner guide and
// audit/04 (Lead reconciliation) for the design. Order of writes is what makes runs safe:
//   1. derivatives (content-addressed, immutable)  2. album manifests  3. version snapshot
//   4. index.json (the switch)  5. state. A failure before 4 leaves the live site unchanged.
import { appendFile, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeAac, probeDuration } from './audio.mjs';
import {
  AUDIO, CACHE, MANIFEST_KEYS as K, PUBLISH_WIDTHS, PURGE_GRACE_DAYS, VERSIONS_TO_KEEP, audioKey, mediaKey,
} from './config.mjs';
import { diffAlbums, fileMapFor, mediaToEncode, updateMediaLifecycle } from './diff.mjs';
import { makeDerivatives, prepareInput } from './encode.mjs';
import { planAlbums } from './folders.mjs';
import {
  buildAlbumManifest, buildAudioManifest, buildIndex, refsOfSnapshot, sameManifest, validatePhoto,
} from './manifest.mjs';
import { createDriveSource } from './sources/drive.mjs';
import { createLocalSource } from './sources/local.mjs';
import { createBlobStorage } from './storage/blob.mjs';
import { createFsStorage } from './storage/fs.mjs';
import { fmtBytes, mapLimit, versionId } from './util.mjs';

const CT = { avif: 'image/avif', webp: 'image/webp', jpeg: 'image/jpeg', json: 'application/json; charset=utf-8', m4a: 'audio/mp4' };

export const USAGE = `Usage: node scripts/media-publish.mjs [options]
  --source local:<path>|drive:<folderId>   Publish folder (env MEDIA_SOURCE)
  --storage blob|fs:<dir>                  Where files go (env MEDIA_STORAGE; default blob)
  --public-base <url>                      Public URL prefix for storage (env MEDIA_PUBLIC_BASE)
  --dry-run                                Show the plan, change nothing
  --album <slug>                           Only process this album (others untouched)
  --rollback [<version>|previous|list]     Re-point the site to an earlier manifest version
  --snapshot <file>                        Also write a build-time snapshot (e.g. src/media/manifest-snapshot.json)
  -v, --verbose                            More output
Env: BLOB_READ_WRITE_TOKEN (blob), GDRIVE_SA_KEY or GOOGLE_APPLICATION_CREDENTIALS (drive).`;

export function parseArgs(argv, env = process.env) {
  const o = {
    source: env.MEDIA_SOURCE || null,
    storage: env.MEDIA_STORAGE || 'blob',
    publicBase: env.MEDIA_PUBLIC_BASE || '',
    dryRun: false, album: null, rollback: null, snapshot: null, verbose: false, help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
      i++;
      return v;
    };
    if (a === '--source') o.source = val();
    else if (a === '--storage') o.storage = val();
    else if (a === '--public-base') o.publicBase = val();
    else if (a === '--dry-run') o.dryRun = true;
    else if (a === '--album') o.album = val();
    else if (a === '--snapshot') o.snapshot = val();
    else if (a === '--rollback') {
      const v = argv[i + 1];
      if (v && !v.startsWith('--')) {
        o.rollback = v;
        i++;
      } else o.rollback = 'list';
    } else if (a === '-v' || a === '--verbose') o.verbose = true;
    else if (a === '-h' || a === '--help') o.help = true;
    else if (a.startsWith('--') && a.includes('=')) {
      const [k, ...rest] = a.split('=');
      argv.splice(i + 1, 0, rest.join('='));
      argv[i] = k;
      i--;
    } else throw new Error(`Unknown argument: ${a}`);
  }
  return o;
}

export function makeStorage(spec, { publicBase = '' } = {}) {
  if (!spec || spec === 'blob') return createBlobStorage({ publicBase: publicBase || undefined });
  if (spec.startsWith('fs:')) return createFsStorage(spec.slice(3), { publicBase });
  throw new Error(`Unknown storage "${spec}" (use blob or fs:<dir>)`);
}

export function makeSource(spec) {
  if (!spec) throw new Error('No source. Use --source local:<path to Publish> or --source drive:<folderId> (or set MEDIA_SOURCE).');
  if (spec.startsWith('local:')) return createLocalSource(spec.slice(6));
  if (spec.startsWith('drive:')) return createDriveSource(spec.slice(6));
  throw new Error(`Unknown source "${spec}" (use local:<path> or drive:<folderId>)`);
}

const emptyState = () => ({ schema: 1, media: {}, audio: {}, albums: {}, versions: [], current: null });

/** Rebuild derivative info from published manifests (if state was lost). */
function mediaFromManifests(albums) {
  const out = {};
  for (const a of Object.values(albums)) {
    for (const p of a?.photos ?? []) {
      const formats = Object.keys(p.src ?? {});
      const widths = Object.keys(p.src?.[formats[0]] ?? {}).map(Number).sort((x, y) => x - y);
      out[p.id] = { w: p.w, h: p.h, lqip: p.lqip ?? null, widths, formats };
    }
  }
  return out;
}

const json = (v) => Buffer.from(`${JSON.stringify(v)}\n`);

export async function runPublish(opts) {
  const log = opts.log ?? console.log;
  const warn = opts.warn ?? console.warn;
  const now = opts.now ?? new Date();
  const storage = opts.storageImpl ?? makeStorage(opts.storage, { publicBase: opts.publicBase });
  const state = { ...emptyState(), ...((await storage.getJSON(K.state)) ?? {}) };

  if (opts.rollback) return rollback({ storage, state, opts, log, now });

  const source = opts.sourceImpl ?? makeSource(opts.source);
  log(`Source:  ${source.name}`);
  log(`Storage: ${storage.name}${opts.dryRun ? '   (DRY RUN — nothing will be written)' : ''}`);
  if (opts.album) log(`Album:   only "${opts.album}"`);

  const { entries, skipped } = await source.list({ log: opts.verbose ? log : () => {} });
  const plan = planAlbums(entries);
  const only = opts.album ?? null;
  if (only && !plan.albums.some((a) => a.slug === only)) warn(`! Album "${only}" not found in the source — it will be unpublished if it is live.`);

  // What is live now
  const currentIndex = await storage.getJSON(K.index);
  const liveSlugs = new Set([...(currentIndex?.albums ?? []).map((a) => a.slug), ...Object.keys(state.albums ?? {})]);
  const currentAlbums = {};
  for (const slug of liveSlugs) {
    const m = await storage.getJSON(K.album(slug));
    if (m) currentAlbums[slug] = m;
  }
  const currentAudio = await storage.getJSON(K.audio);
  const known = { ...mediaFromManifests(currentAlbums), ...state.media };
  const knownAudio = { ...state.audio };

  const diffs = diffAlbums(plan.albums, currentAlbums, state, { only });
  const toEncode = mediaToEncode(plan.albums, known, { only });
  const audioTracks = only ? [] : plan.audio;
  const audioToEncode = audioTracks.filter((t) => !knownAudio[t.md5]);

  // ---- Plan output
  log(`\nFound ${plan.albums.length} album(s), ${plan.audio.length} audio track(s); ${skipped.length} item(s) skipped.`);
  for (const s of skipped.slice(0, opts.verbose ? Infinity : 15)) log(`  skip  ${s.path} — ${s.reason}`);
  if (!opts.verbose && skipped.length > 15) log(`  … ${skipped.length - 15} more (use -v)`);
  for (const w of plan.warnings) warn(`  ! ${w}`);
  log('\nPlan:');
  const sym = { new: '+', changed: '~', unchanged: '=', removed: '−' };
  for (const d of diffs) {
    const a = plan.albums.find((x) => x.slug === d.slug);
    const bits = [];
    if (d.status === 'new') bits.push(`${a.photos.length} photo(s)`);
    if (d.added.length && d.status !== 'new') bits.push(`+${d.added.length}`);
    if (d.removed.length && d.status !== 'removed') bits.push(`−${d.removed.length}`);
    if (d.replaced.length) bits.push(`${d.replaced.length} replaced`);
    if (d.orderChanged) bits.push('reordered');
    if (d.status === 'removed') bits.push('album unpublished (derivatives kept ≥ 7 days)');
    log(`  ${sym[d.status]} ${d.slug.padEnd(40)} ${d.status.padEnd(9)} ${bits.join(', ')}`);
  }
  if (!diffs.length) log('  (no albums)');
  log(`\nMedia: ${toEncode.length} photo(s) to optimize, ${audioToEncode.length} audio track(s) to encode.`);

  if (opts.dryRun) {
    log('\nDry run complete — nothing written.');
    return { dryRun: true, plan, diffs, toEncode, audioToEncode, changed: false, failures: [] };
  }

  // ---- Encode + upload photos (each md5 once)
  const failures = [];
  const firstSource = new Map();
  for (const a of plan.albums) for (const p of a.photos) if (!firstSource.has(p.md5)) firstSource.set(p.md5, { album: a, photo: p });
  let uploadedBytes = 0;
  for (const [i, md5] of toEncode.entries()) {
    const { album, photo } = firstSource.get(md5);
    const label = `${album.folderPath.join('/')}/${photo.relName}`;
    const t0 = Date.now();
    try {
      const buf = await photo.source.read();
      const { input, meta } = await prepareInput(buf, photo.name);
      const d = await makeDerivatives(input, meta, { widths: PUBLISH_WIDTHS, lqip: true });
      await mapLimit(d.outputs, 6, async (o) => {
        await storage.put(mediaKey(md5, o.width, o.format), o.data, { contentType: CT[o.format], cacheControlMaxAge: CACHE.immutable });
      });
      const bytes = d.outputs.reduce((s, o) => s + o.data.length, 0);
      uploadedBytes += bytes;
      known[md5] = { w: d.w, h: d.h, lqip: d.lqip, widths: d.widths, formats: d.formats, bytes, createdAt: now.toISOString() };
      log(`  [${i + 1}/${toEncode.length}] ${label} → ${d.widths.join('/')} w × ${d.formats.join('+')}, ${fmtBytes(bytes)} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    } catch (err) {
      failures.push({ id: md5, name: label, error: err.message });
      delete known[md5];
      warn(`  ✗ [${i + 1}/${toEncode.length}] ${label}: ${err.message}`);
    }
  }

  // ---- Audio
  for (const [i, t] of audioToEncode.entries()) {
    const label = t.source.path.join('/');
    const dir = await mkdtemp(join(tmpdir(), 'vg-audio-'));
    try {
      const inPath = join(dir, `in${t.name.slice(t.name.lastIndexOf('.'))}`);
      const outPath = join(dir, `out.${AUDIO.ext}`);
      await writeFile(inPath, await t.source.read());
      await encodeAac(inPath, outPath, { title: t.title });
      await rm(inPath, { force: true });
      const duration = await probeDuration(outPath);
      const body = await readFile(outPath);
      await storage.put(audioKey(t.md5), body, { contentType: CT.m4a, cacheControlMaxAge: CACHE.immutable });
      knownAudio[t.md5] = { duration, bytes: body.length, createdAt: now.toISOString() };
      log(`  [audio ${i + 1}/${audioToEncode.length}] ${label} → AAC ${AUDIO.bitrate}, ${fmtBytes(body.length)}, ${duration ?? '?'} s`);
    } catch (err) {
      failures.push({ id: t.md5, name: label, error: err.message });
      warn(`  ✗ [audio] ${label}: ${err.message}`);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  // ---- Build manifests
  const version = versionId(now);
  const generatedAt = now.toISOString();
  const url = (key) => storage.url(key);
  const newAlbums = only ? { ...currentAlbums } : {};
  const changedAlbums = [];
  for (const a of plan.albums) {
    if (only && a.slug !== only) continue;
    const m = buildAlbumManifest(a, known, url);
    for (const p of m.photos) {
      const errs = validatePhoto(p);
      if (errs.length) throw new Error(`internal: invalid photo ${p.id} in ${a.slug}: ${errs.join('; ')}`);
    }
    if (!m.count) {
      if (currentAlbums[a.slug]) {
        warn(`  ! ${a.slug}: no photo could be processed — keeping the live version.`);
        newAlbums[a.slug] = currentAlbums[a.slug];
      }
      continue;
    }
    if (sameManifest(m, currentAlbums[a.slug])) newAlbums[a.slug] = currentAlbums[a.slug];
    else {
      newAlbums[a.slug] = { ...m, updatedAt: generatedAt };
      changedAlbums.push(a.slug);
    }
  }
  if (only && !plan.albums.some((a) => a.slug === only)) delete newAlbums[only];
  const removedAlbums = Object.keys(currentAlbums).filter((s) => !newAlbums[s]);

  let audioManifest = currentAudio;
  if (!only) {
    const am = buildAudioManifest(audioTracks, knownAudio, url, { version, generatedAt });
    audioManifest = am.tracks.length || currentAudio ? am : null;
  }
  const audioChanged = !only && !!audioManifest && !sameManifest(audioManifest, currentAudio);

  const index = buildIndex(Object.values(newAlbums), { version, generatedAt });
  const indexChanged = !sameManifest(index, currentIndex);
  const changed = changedAlbums.length > 0 || removedAlbums.length > 0 || indexChanged || audioChanged;

  if (changed) {
    for (const slug of changedAlbums) await storage.put(K.album(slug), json(newAlbums[slug]), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
    if (audioChanged) await storage.put(K.audio, json(audioManifest), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
    const snapshot = { version, generatedAt, index, albums: newAlbums, audio: audioManifest };
    await storage.put(K.version(version), json(snapshot), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
    await storage.put(K.index, json(index), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest }); // the switch
    if (removedAlbums.length) await storage.del(removedAlbums.map((s) => K.album(s)));
    state.versions = [...(state.versions ?? []), version];
    state.current = version;
    const drop = state.versions.length > VERSIONS_TO_KEEP ? state.versions.slice(0, state.versions.length - VERSIONS_TO_KEEP) : [];
    if (drop.length) {
      await storage.del(drop.map((v) => K.version(v)));
      state.versions = state.versions.slice(drop.length);
    }
  }

  // ---- Derivative lifecycle (never delete immediately; 7-day grace + not in any retained version)
  const referenced = new Set();
  for (const a of Object.values(newAlbums)) for (const p of a.photos) referenced.add(p.id);
  const referencedAudio = new Set((audioManifest?.tracks ?? []).map((t) => t.id));
  const graceDays = opts.purgeGraceDays ?? PURGE_GRACE_DAYS;
  const retained = await retainedRefs(storage, state, known, knownAudio, referenced, referencedAudio, now, graceDays);
  const photoLife = updateMediaLifecycle(known, referenced, retained, now, graceDays);
  const audioLife = updateMediaLifecycle(knownAudio, referencedAudio, retained, now, graceDays);
  const purgeKeys = [];
  for (const id of photoLife.purge) {
    const info = known[id];
    for (const f of info.formats ?? []) for (const w of info.widths ?? []) purgeKeys.push(mediaKey(id, w, f));
  }
  for (const id of audioLife.purge) purgeKeys.push(audioKey(id));
  if (purgeKeys.length) await storage.del(purgeKeys);

  // ---- State (last)
  const albumsState = only ? { ...state.albums } : {};
  for (const a of plan.albums) if (!only || a.slug === only) if (newAlbums[a.slug]) albumsState[a.slug] = { files: fileMapFor(a) };
  for (const s of removedAlbums) delete albumsState[s];
  const nextState = {
    schema: 1,
    updatedAt: generatedAt,
    publicBase: storage.base ?? null,
    current: state.current,
    versions: state.versions,
    albums: albumsState,
    media: photoLife.media,
    audio: audioLife.media,
  };
  await storage.put(K.state, json(nextState), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });

  if (opts.snapshot) {
    await writeFile(opts.snapshot, `${JSON.stringify({ version: state.current, index: changed ? index : currentIndex, albums: newAlbums, audio: audioManifest }, null, 1)}\n`);
    log(`Snapshot written: ${opts.snapshot} (${fmtBytes((await stat(opts.snapshot)).size)})`);
  }

  // ---- Summary
  log('\nResult:');
  log(`  ${changed ? `published version ${version}` : 'no changes — live manifests untouched'}`);
  if (changedAlbums.length) log(`  albums written: ${changedAlbums.join(', ')}`);
  if (removedAlbums.length) log(`  albums unpublished: ${removedAlbums.join(', ')}`);
  if (uploadedBytes) log(`  uploaded ${fmtBytes(uploadedBytes)} of photo derivatives`);
  if (photoLife.marked.length) log(`  ${photoLife.marked.length} photo(s) no longer published (derivatives kept for ${graceDays} days)`);
  if (photoLife.restored.length) log(`  ${photoLife.restored.length} photo(s) re-published`);
  if (purgeKeys.length) log(`  purged ${purgeKeys.length} old derivative file(s)`);
  if (failures.length) warn(`  ✗ ${failures.length} file(s) failed — they are NOT in the manifests:\n${failures.map((f) => `     ${f.name}: ${f.error}`).join('\n')}`);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\nversion=${changed ? version : ''}\n`);
  return { dryRun: false, plan, diffs, changed, version: changed ? version : state.current, failures, changedAlbums, removedAlbums, purged: purgeKeys };
}

async function retainedRefs(storage, state, known, knownAudio, referenced, referencedAudio, now, graceDays) {
  // Only load version snapshots if something is actually old enough to purge.
  const cutoff = now.getTime() - graceDays * 86400000;
  const candidates = [...Object.entries(known), ...Object.entries(knownAudio)]
    .some(([id, i]) => i.removedAt && Date.parse(i.removedAt) < cutoff && !referenced.has(id) && !referencedAudio.has(id));
  const refs = new Set();
  if (!candidates) return refs;
  for (const v of state.versions ?? []) {
    const snap = await storage.getJSON(K.version(v));
    for (const id of refsOfSnapshot(snap)) refs.add(id);
  }
  return refs;
}

async function rollback({ storage, state, opts, log, now }) {
  const versions = state.versions ?? [];
  if (opts.rollback === 'list') {
    log(`Manifest versions (oldest → newest), current = ${state.current ?? 'none'}:`);
    for (const v of versions) log(`  ${v}${v === state.current ? '   ← live' : ''}`);
    if (!versions.length) log('  (none yet)');
    return { rollback: 'list', versions };
  }
  let target = opts.rollback;
  if (target === 'previous') {
    const i = versions.indexOf(state.current);
    target = i > 0 ? versions[i - 1] : null;
    if (!target) throw new Error('No previous version to roll back to.');
  }
  if (!versions.includes(target)) throw new Error(`Version ${target} is not among the retained versions (${versions.join(', ') || 'none'}).`);
  const snap = await storage.getJSON(K.version(target));
  if (!snap) throw new Error(`Version file ${K.version(target)} is missing.`);
  const refs = refsOfSnapshot(snap);
  const missing = [...refs].filter((id) => !state.media[id] && !state.audio[id]);
  if (missing.length) throw new Error(`Cannot roll back: ${missing.length} file(s) referenced by ${target} were already purged.`);
  const currentIndex = await storage.getJSON(K.index);
  const liveSlugs = (currentIndex?.albums ?? []).map((a) => a.slug);
  const drop = liveSlugs.filter((s) => !snap.albums[s]);
  log(`Rolling back ${state.current ?? '(none)'} → ${target}: ${Object.keys(snap.albums).length} album(s)${drop.length ? `, unpublishing ${drop.join(', ')}` : ''}.`);
  if (opts.dryRun) {
    log('Dry run — nothing written.');
    return { rollback: target, dryRun: true };
  }
  for (const [slug, m] of Object.entries(snap.albums)) await storage.put(K.album(slug), json(m), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
  if (snap.audio) await storage.put(K.audio, json(snap.audio), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
  await storage.put(K.index, json({ ...snap.index, generatedAt: now.toISOString(), rolledBackAt: now.toISOString() }), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
  if (drop.length) await storage.del(drop.map((s) => K.album(s)));
  // Un-mark restored media so it is not purged.
  const unmark = (map) => Object.fromEntries(Object.entries(map).map(([id, i]) => {
    if (!refs.has(id) || !i.removedAt) return [id, i];
    const { removedAt: _r, ...rest } = i;
    return [id, rest];
  }));
  const nextState = { ...state, current: target, updatedAt: now.toISOString(), media: unmark(state.media), audio: unmark(state.audio) };
  await storage.put(K.state, json(nextState), { contentType: CT.json, cacheControlMaxAge: CACHE.manifest });
  log(`Live index now points at version ${target}.`);
  log('NOTE: the next normal publish re-reads the Publish folder — fix the folder first, or that run will re-publish what is in it.');
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=true\nversion=${target}\n`);
  return { rollback: target, dryRun: false };
}
