#!/usr/bin/env node
// Build-time "head prerender" (audit F-33 step 3 / F-34). Runs after `vite build` (npm "postbuild").
//
// Social scrapers and most crawlers don't run JavaScript, so every known URL gets its own copy of
// the built SPA shell with route-specific <title>, description, canonical, Open Graph / Twitter tags
// and JSON-LD. The <body> is untouched: React still renders client-side exactly as before.
//
//   dist/index.html                    home (also the SPA fallback for unknown routes)
//   dist/<route>/index.html            every other known route (e.g. dist/music/frm/index.html)
//   dist/sitemap.xml                   canonical routes
//   dist/404.html                      SPA shell, noindex (Vercel serves it for missing *files*)
//
// Vercel checks the filesystem before applying rewrites, so /music/frm is served from
// dist/music/frm/index.html and the SPA rewrite only catches URLs with no file.
//
// Usage: node scripts/prerender-heads.mjs [--dist <dir>] [--no-live] [--quiet]
//   --dist     build output directory (default: $PRERENDER_DIST or dist)
//   --no-live  ignore GOOGLE_CALENDAR_* / SPOTIFY_* env vars (static data only)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyHeadTags, renderHeadTags } from './seo/html.mjs';
import { buildRoutes } from './seo/routes.mjs';
import { buildSitemap } from './seo/sitemap.mjs';
import { loadSiteData } from './seo/load-data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { dist: process.env.PRERENDER_DIST || 'dist', live: true, quiet: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dist') args.dist = argv[++i];
    else if (a.startsWith('--dist=')) args.dist = a.slice(7);
    else if (a === '--no-live') args.live = false;
    else if (a === '--quiet') args.quiet = true;
    else throw new Error(`prerender-heads: unknown argument ${a}`);
  }
  if (!args.dist) throw new Error('prerender-heads: --dist needs a directory');
  return args;
}

/** dist-relative file for a route path ("/" → index.html, "/music/frm" → music/frm/index.html). */
export function fileForRoute(routePath) {
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  if (!clean) return 'index.html';
  const segments = clean.split('/');
  if (segments.some((seg) => !seg || seg === '.' || seg === '..' || seg.includes('\\'))) {
    throw new Error(`prerender-heads: unsafe route path ${routePath}`);
  }
  return path.join(...segments, 'index.html');
}

export function headForRoute(route, siteUrl, siteName) {
  const canonical = route.canonicalPath === '/' ? `${siteUrl}/` : `${siteUrl}${route.canonicalPath}`;
  return renderHeadTags({
    title: route.title,
    description: route.description,
    canonical,
    image: route.image,
    ogType: route.ogType,
    twitterCard: route.twitterCard,
    siteName,
    jsonLd: route.jsonLd,
  });
}

async function main() {
  const started = Date.now();
  const args = parseArgs(process.argv.slice(2));
  const log = (...m) => { if (!args.quiet) console.log('[prerender-heads]', ...m); };
  const dist = path.resolve(ROOT, args.dist);
  const templatePath = path.join(dist, 'index.html');
  let template;
  try {
    template = await readFile(templatePath, 'utf8');
  } catch {
    throw new Error(`prerender-heads: ${templatePath} not found — run vite build first (or pass --dist <dir>)`);
  }
  if (template.includes('data-vg-prerendered')) {
    // Re-running on an already processed dist: the home page file is our output, not Vite's.
    log('dist/index.html was already processed; re-applying heads to it');
  }

  const data = await loadSiteData({ root: ROOT, live: args.live, log });
  const routes = buildRoutes(data);
  const { siteUrl, siteName } = data;

  let bytes = 0;
  const written = new Set();
  for (const route of routes) {
    const rel = fileForRoute(route.path);
    if (written.has(rel.toLowerCase())) {
      // Case-insensitive file systems (macOS) would overwrite; skip the later duplicate.
      log(`skip ${route.path}: path collides with an earlier route (case-insensitive)`);
      continue;
    }
    written.add(rel.toLowerCase());
    const html = applyHeadTags(template, headForRoute(route, siteUrl, siteName))
      .replace(/<html(\s[^>]*)?>/i, (tag) => (tag.includes('data-vg-prerendered') ? tag : tag.replace(/>$/, ' data-vg-prerendered>')));
    const out = path.join(dist, rel);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, html);
    if (rel !== 'index.html') bytes += Buffer.byteLength(html);
  }

  // 404.html: Vercel serves it (status 404) for requests the SPA rewrite doesn't catch — paths with a
  // file extension (e.g. /old-flyer.png, /page.html). It's the SPA shell, so the client-side
  // NotFound page renders; noindex and no canonical.
  const notFound = applyHeadTags(template, renderHeadTags({
    title: `Page not found | ${siteName}`,
    description: 'This page wandered off stage. Head to the music, shows or merch instead.',
    canonical: null,
    noindex: true,
    siteName,
    image: null,
    twitterCard: 'summary',
  }));
  await writeFile(path.join(dist, '404.html'), notFound);

  const sitemap = buildSitemap(routes, siteUrl);
  await writeFile(path.join(dist, 'sitemap.xml'), sitemap);

  const inSitemap = (sitemap.match(/<loc>/g) || []).length;
  log(`${written.size} route heads (${routes.filter((r) => r.path !== r.canonicalPath).length} aliases), `
    + `sitemap ${inSitemap} URLs, +${(bytes / 1024).toFixed(1)} KiB HTML, `
    + `data: shows=${data.source.shows} releases=${data.source.releases}, ${Date.now() - started} ms`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err?.stack || err);
    process.exit(1);
  });
}
