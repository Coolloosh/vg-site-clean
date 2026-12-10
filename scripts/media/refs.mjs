// Find site-chrome image paths referenced in src/** (string literals), resolve them
// against public/ case-sensitively, and report missing / case-mismatched paths.
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { slugify } from './util.mjs';

const IMG = 'png|jpe?g|webp|gif|avif|tiff?|heic|heif';
// String literals ending in an image extension. Template literals with ${} are reported as dynamic.
const LITERAL_RE = new RegExp(String.raw`(["'\`])((?:(?!\1)[^\n\\])*?\.(?:${IMG}))\1`, 'gi');
const GALLERY_TEMPLATE_RE = /\/[A-Z0-9]+PHOTOS\/Image\$\{/;
const SCAN_EXT = /\.(jsx?|tsx?|mjs|css)$/i;

// src/media holds the pipeline's own helpers/docs (example paths), not site references.
const SKIP_DIRS = new Set(['node_modules', 'media']);
/** Generated outputs are never re-optimized. */
const GENERATED_PREFIX = /^\/(img|og|audio)\//;

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || (e.isDirectory() && SKIP_DIRS.has(e.name))) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (SCAN_EXT.test(e.name)) out.push(p);
  }
  return out;
}

/** Exact-case existence check (macOS/APFS is case-insensitive). Returns 'ok' | 'case' (+actual) | 'missing'. */
export async function exactCaseLookup(publicDir, urlPath) {
  const parts = urlPath.replace(/^\/+/, '').split('/');
  let dir = publicDir;
  const actual = [];
  let caseMismatch = false;
  for (const part of parts) {
    let entries;
    try {
      entries = await readdir(dir);
    } catch {
      return { status: 'missing' };
    }
    let used = part;
    if (!entries.includes(part)) {
      used = entries.find((n) => n.toLowerCase() === part.toLowerCase());
      if (!used) return { status: 'missing' };
      caseMismatch = true;
    }
    actual.push(used);
    dir = join(dir, used);
  }
  try {
    if (!(await stat(dir)).isFile()) return { status: 'missing' };
  } catch {
    return { status: 'missing' };
  }
  return caseMismatch ? { status: 'case', actual: `/${actual.join('/')}` } : { status: 'ok' };
}

/** Pure: extract literal image strings from one file's text. */
export function extractImageLiterals(text) {
  const found = [];
  const dynamic = [];
  for (const m of text.matchAll(LITERAL_RE)) {
    const quote = m[1];
    const value = m[2];
    if (quote === '`' && value.includes('${')) {
      dynamic.push(value);
      continue;
    }
    found.push(value);
  }
  return { found, dynamic };
}

/** Is this a per-show gallery photo (galleries are migrated to media:publish, not optimized here)? */
export const isGalleryPath = (p) => /^\/[A-Z0-9]+PHOTOS\/Image\d+\.webp$/.test(p);

/**
 * Scan srcDir and resolve every referenced image.
 * Bare names ("swim.webp", "showposters/x.webp") resolve to "/name" when it exists,
 * else "/showposters/name" (how show posters are used: `/showposters/${show.poster}`).
 * Relative imports ("./x.png") are Vite-bundled assets and are skipped.
 */
export async function scanSiteImageRefs({ srcDir, publicDir, rootDir = dirname(srcDir) }) {
  const files = await walk(srcDir);
  const refs = new Map(); // key -> {key, file, sources:Set}
  const skipped = [];
  const dynamic = [];
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    const rel = relative(rootDir, file);
    const { found, dynamic: dyn } = extractImageLiterals(text);
    for (const d of dyn) dynamic.push({ file: rel, pattern: d, gallery: GALLERY_TEMPLATE_RE.test(d) });
    for (const raw of found) {
      if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || GENERATED_PREFIX.test(raw)) continue;
      if (raw.startsWith('./') || raw.startsWith('../')) {
        skipped.push({ file: rel, ref: raw, reason: 'relative import (bundled by Vite)' });
        continue;
      }
      let candidates;
      if (raw.startsWith('/')) candidates = [raw];
      else candidates = [`/${raw}`, `/showposters/${raw}`];
      let chosen = null;
      const results = [];
      for (const c of candidates) {
        const r = await exactCaseLookup(publicDir, c);
        results.push({ c, r });
        if (r.status === 'ok') {
          chosen = { key: c, status: 'ok' };
          break;
        }
      }
      if (!chosen) {
        const cs = results.find((x) => x.r.status === 'case');
        chosen = cs ? { key: cs.c, status: 'case', actual: cs.r.actual } : { key: candidates[0], status: 'missing' };
      }
      const entry = refs.get(chosen.key) ?? { ...chosen, raw: new Set(), files: new Set() };
      entry.raw.add(raw);
      entry.files.add(rel);
      refs.set(chosen.key, entry);
    }
  }
  const list = [...refs.values()]
    .map((e) => ({ ...e, raw: [...e.raw], files: [...e.files].sort(), gallery: isGalleryPath(e.key) }))
    .sort((a, b) => a.key.localeCompare(b.key));
  return { refs: list, skipped, dynamic };
}

/** public/img file naming: <safe-name>-<hash8>-<w>.<ext> (hash8 = md5 of the source → immutable URLs). */
export const safeName = (key) => slugify(key.replace(/^\/+/, '').replace(/\.[^./]+$/, '').replace(/\//g, '-')) || 'img';
export const outName = (key, hash8, w, ext) => `${safeName(key)}-${hash8}-${w}.${ext}`;
