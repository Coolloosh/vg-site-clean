// sitemap.xml from the prerendered route list (canonical, indexable routes only).
import { absoluteUrl } from './routes.mjs';

const xmlEscape = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

/** routes: Route[] from buildRoutes. Aliases (path !== canonicalPath) and sitemap:false are skipped. */
export function buildSitemap(routes, siteUrl) {
  const seen = new Set();
  const entries = [];
  for (const r of routes) {
    if (!r.sitemap || r.path !== r.canonicalPath) continue;
    const loc = r.path === '/' ? `${siteUrl}/` : absoluteUrl(siteUrl, r.path);
    if (seen.has(loc)) continue;
    seen.add(loc);
    entries.push(`  <url>\n    <loc>${xmlEscape(loc)}</loc>${r.lastmod ? `\n    <lastmod>${xmlEscape(r.lastmod)}</lastmod>` : ''}\n  </url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}
