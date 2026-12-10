#!/usr/bin/env node
// Site-chrome image optimizer (logo, heroes, merch, album art, posters).
// Finds every image path referenced in src/**, generates AVIF (q55) + WebP (q78)
// derivatives into public/img/<name>-<hash8>-<w>.<ext>, and writes src/media/siteImages.json
// (contract: audit/09 §1). Per-show gallery folders built from templates are excluded —
// they move to media:publish. Idempotent: outputs are keyed by the source's md5.
//
//   node scripts/optimize-images.mjs [--force] [--no-prune] [--dry-run] [--only /path.png] [--report file.json]
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORMATS, LOGO_WIDTHS, SITE_WIDTHS } from './media/config.mjs';
import { makeDerivatives, makeOgImage, prepareInput } from './media/encode.mjs';
import { outName, scanSiteImageRefs } from './media/refs.mjs';
import { fmtBytes, mapLimit, md5 } from './media/util.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const OUT_DIR = join(PUBLIC, 'img');
const MAP_FILE = join(ROOT, 'src/media/siteImages.json');
const OG_FILE = join(PUBLIC, 'og/vg-og-1200x630.jpg');
const OG_SOURCE = '/HeroImg4.png'; // strong live shot (blue-lit guitars); cover-cropped with sharp "attention"

/** Images rendered small regardless of source size. */
const WIDTH_OVERRIDES = { '/crop.png': LOGO_WIDTHS };
/** LQIP only for large opaque images (heroes, show photos) — keeps the JSON (bundled) small. */
const LQIP_MIN_WIDTH = 1200;
const GENERATED_RE = /-[0-9a-f]{8}-\d+\.(avif|webp)$/;

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const FORCE = flag('--force');
const DRY = flag('--dry-run');
const PRUNE = !flag('--no-prune');
const ONLY = opt('--only');
const REPORT = opt('--report');


async function loadMap() {
  try {
    return JSON.parse(await readFile(MAP_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function entryFiles(entry) {
  const urls = [];
  for (const fmt of FORMATS) for (const u of Object.values(entry?.[fmt] ?? {})) urls.push(u);
  return urls;
}
const entryComplete = (entry) => entryFiles(entry).length > 0 && entryFiles(entry).every((u) => existsSync(join(PUBLIC, u)));

async function main() {
  const t0 = Date.now();
  const { refs, skipped, dynamic } = await scanSiteImageRefs({ srcDir: join(ROOT, 'src'), publicDir: PUBLIC, rootDir: ROOT });
  const prev = await loadMap();
  const next = {};
  const report = { generatedAt: new Date().toISOString(), referenced: refs.length, ok: [], caseMismatch: [], missing: [], keptWithoutSource: [], skipped, dynamic };
  const byHash = new Map(); // hash -> entry (dedupe identical files under different keys)

  console.log(`Found ${refs.length} referenced image paths in src/ (${skipped.length} relative imports skipped, ${dynamic.filter((d) => d.gallery).length} gallery templates excluded).`);
  for (const r of refs) {
    if (r.status === 'missing') report.missing.push({ path: r.key, files: r.files });
    if (r.status === 'case') report.caseMismatch.push({ path: r.key, actual: r.actual, files: r.files });
  }

  if (!DRY) await mkdir(OUT_DIR, { recursive: true });
  const work = refs.filter((r) => !ONLY || r.key === ONLY);
  let generated = 0;
  let reused = 0;
  await mapLimit(work, 2, async (r) => {
    if (r.status === 'missing') {
      if (prev[r.key] && entryComplete(prev[r.key])) {
        next[r.key] = prev[r.key];
        report.keptWithoutSource.push(r.key);
      }
      return;
    }
    const srcPath = join(PUBLIC, r.status === 'case' ? r.actual : r.key);
    const buf = await readFile(srcPath);
    const hash8 = md5(buf).slice(0, 8);
    const old = prev[r.key];
    if (!FORCE && old && entryFiles(old).every((u) => u.includes(`-${hash8}-`)) && entryComplete(old)) {
      next[r.key] = old;
      reused++;
      return;
    }
    if (byHash.has(hash8)) {
      next[r.key] = await byHash.get(hash8);
      reused++;
      return;
    }
    const job = (async () => {
      const { input, meta } = await prepareInput(buf, srcPath);
      const widths = WIDTH_OVERRIDES[r.key] ?? SITE_WIDTHS;
      const d = await makeDerivatives(input, meta, { widths, lqip: true });
      const lqip = !d.hasAlpha && d.w >= LQIP_MIN_WIDTH && !WIDTH_OVERRIDES[r.key] ? d.lqip : null;
      const entry = { w: d.w, h: d.h };
      if (lqip) entry.lqip = lqip;
      let bytes = 0;
      for (const fmt of d.formats) entry[fmt] = {};
      for (const o of d.outputs) {
        const name = outName(r.key, hash8, o.width, o.format);
        entry[o.format][o.width] = `/img/${name}`;
        bytes += o.data.length;
        if (!DRY) await writeFile(join(OUT_DIR, name), o.data);
      }
      generated++;
      console.log(`  + ${r.key} ${d.w}×${d.h}${d.hasAlpha ? ' (alpha)' : ''} → ${d.widths.join('/')} w, ${fmtBytes(bytes)} total${lqip ? ', lqip' : ''}`);
      return entry;
    })();
    byHash.set(hash8, job);
    next[r.key] = await job;
  });
  report.ok = Object.keys(next).sort();

  if (!DRY) {
    // Preserve entries outside --only runs.
    const merged = ONLY ? { ...prev, ...next } : next;
    const sorted = Object.fromEntries(Object.keys(merged).sort().map((k) => [k, merged[k]]));
    await writeFile(MAP_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
    if (PRUNE && !ONLY) {
      const keep = new Set(Object.values(sorted).flatMap(entryFiles).map((u) => u.replace(/^\/img\//, '')));
      let removed = 0;
      for (const f of await readdir(OUT_DIR)) {
        if (GENERATED_RE.test(f) && !keep.has(f)) {
          await unlink(join(OUT_DIR, f));
          removed++;
        }
      }
      if (removed) console.log(`Pruned ${removed} stale derivative(s) from public/img.`);
    }
    // OG image
    if (FORCE || !existsSync(OG_FILE)) {
      await mkdir(dirname(OG_FILE), { recursive: true });
      const og = await makeOgImage(await readFile(join(PUBLIC, OG_SOURCE)));
      await writeFile(OG_FILE, og);
      console.log(`OG image: public/og/vg-og-1200x630.jpg (${fmtBytes(og.length)}) from ${OG_SOURCE}`);
    }
  }

  let total = 0;
  if (existsSync(OUT_DIR)) for (const f of await readdir(OUT_DIR)) total += (await stat(join(OUT_DIR, f))).size;
  console.log(`\nsiteImages.json: ${Object.keys(next).length} entries (${generated} generated, ${reused} reused). public/img total ${fmtBytes(total)}. ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (report.caseMismatch.length) {
    console.log('\nCase-mismatched references (work on macOS, 404 on Vercel — fix the path in code):');
    for (const c of report.caseMismatch) console.log(`  ${c.path} → actual file ${c.actual}  (${c.files.join(', ')})`);
  }
  if (report.missing.length) {
    console.log('\nReferenced but missing in public/:');
    for (const m of report.missing) console.log(`  ${m.path}  (${m.files.join(', ')})`);
  }
  if (report.keptWithoutSource.length) console.log(`\nKept previous derivatives for ${report.keptWithoutSource.length} path(s) whose source file is gone: ${report.keptWithoutSource.join(', ')}`);
  if (REPORT) await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
