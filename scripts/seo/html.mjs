// Escaping + <head> rewriting helpers for the build-time head prerender (scripts/prerender-heads.mjs).
// Pure functions: no fs, no network. Unit-tested in tests/seo/.

/** Escape text for an HTML text node or a double-quoted attribute value. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Serialize JSON-LD for an inline <script type="application/ld+json">.
 * JSON.stringify alone is not safe inside <script>: "</script>" or "<!--" in a title would end the
 * element early. Escaping <, >, & and the JS line separators as \uXXXX keeps the JSON identical
 * after JSON.parse while making the text inert to the HTML parser.
 */
export function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Drop null/undefined/''/[] values recursively so JSON-LD only states known facts. */
export function compact(value) {
  if (Array.isArray(value)) {
    const arr = value.map(compact).filter((v) => v !== undefined);
    return arr.length ? arr : undefined;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const c = compact(v);
      if (c !== undefined) out[k] = c;
    }
    return Object.keys(out).length ? out : undefined;
  }
  if (value === null || value === undefined || value === '') return undefined;
  return value;
}

/**
 * Render the managed head tags for one route.
 * meta = { title, description, canonical, ogUrl, image: {url,width?,height?,alt?}, ogType,
 *          twitterCard, siteName, noindex, jsonLd: object[] }
 * canonical may be null (404 page): then no <link rel=canonical> and no og:url.
 */
export function renderHeadTags(meta) {
  const tags = [];
  const m = (attr, key, content) => {
    if (content === null || content === undefined || content === '') return;
    tags.push(`<meta ${attr}="${key}" content="${escapeHtml(content)}" />`);
  };
  tags.push(`<title>${escapeHtml(meta.title)}</title>`);
  m('name', 'description', meta.description);
  if (meta.noindex) m('name', 'robots', 'noindex, follow');
  if (meta.canonical) tags.push(`<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`);
  m('property', 'og:type', meta.ogType || 'website');
  m('property', 'og:site_name', meta.siteName);
  m('property', 'og:title', meta.title);
  m('property', 'og:description', meta.description);
  if (meta.canonical) m('property', 'og:url', meta.ogUrl || meta.canonical);
  if (meta.image?.url) {
    m('property', 'og:image', meta.image.url);
    if (meta.image.width && meta.image.height) {
      m('property', 'og:image:width', String(meta.image.width));
      m('property', 'og:image:height', String(meta.image.height));
    }
    m('property', 'og:image:alt', meta.image.alt);
  }
  m('name', 'twitter:card', meta.twitterCard || 'summary_large_image');
  m('name', 'twitter:title', meta.title);
  m('name', 'twitter:description', meta.description);
  if (meta.image?.url) m('name', 'twitter:image', meta.image.url);
  if (meta.image?.alt) m('name', 'twitter:image:alt', meta.image.alt);
  for (const block of meta.jsonLd || []) {
    if (!block) continue;
    tags.push(`<script type="application/ld+json">${serializeJsonLd(block)}</script>`);
  }
  return tags;
}

// Tags this script owns. Anything else in the template (charset, viewport, icon, theme-color,
// Vite's module script / modulepreload / stylesheet links) is left untouched.
const MANAGED_META = /^(description|robots|og:[a-z_:]+|twitter:[a-z_:]+)$/i;

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null;
}

/**
 * Replace the managed tags inside <head> of `templateHtml` with `tags` (strings).
 * The new block goes where the template's <title> was (or right before </head>).
 * Throws if the template has no <head>…</head>.
 */
export function applyHeadTags(templateHtml, tags) {
  const headMatch = templateHtml.match(/<head(\s[^>]*)?>([\s\S]*?)<\/head>/i);
  if (!headMatch) throw new Error('prerender-heads: template has no <head>');
  const headStart = headMatch.index + headMatch[0].indexOf('>') + 1;
  const headEnd = headStart + headMatch[2].length;
  let head = templateHtml.slice(headStart, headEnd);

  const MARK = '\u0000VG_HEAD\u0000';
  let marked = false;
  const mark = () => {
    if (marked) return '';
    marked = true;
    return MARK;
  };

  head = head
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, () => mark())
    .replace(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*>/gi, (tag) => ((attr(tag, 'rel') || '').toLowerCase() === 'canonical' ? mark() : tag))
    .replace(/<meta\b[^>]*>/gi, (tag) => {
      const key = attr(tag, 'name') ?? attr(tag, 'property');
      return key && MANAGED_META.test(key) ? mark() : tag;
    })
    // Drop the template's comment about the defaults this script replaces.
    .replace(/<!--[^>]*(Open Graph|social cards)[^>]*-->/gi, '');

  const indent = (head.match(/\n([ \t]+)</) || [])[1] ?? '    ';
  const block = tags.join(`\n${indent}`);
  if (marked) head = head.replace(MARK, block);
  else head = `${head.replace(/\s*$/, '')}\n${indent}${block}\n  `;
  // Collapse the blank lines left behind by removed tags.
  head = head.replace(/\n[ \t]*(?=\n)/g, '').replace(/\n{2,}/g, '\n');

  return templateHtml.slice(0, headStart) + head + templateHtml.slice(headEnd);
}
