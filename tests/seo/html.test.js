import { describe, expect, it } from 'vitest';
import { applyHeadTags, escapeHtml, renderHeadTags, serializeJsonLd, compact } from '../../scripts/seo/html.mjs';

// Shape of dist/index.html after `vite build` (defaults from index.html + Vite-injected tags).
const TEMPLATE = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Vanylla Godzylla | Official Site</title>
    <meta
      name="description"
      content="Default description."
    />
    <link rel="canonical" href="https://www.vanyllagodzylla.com/" />
    <link rel="icon" href="/favicon-tight-logo-multisize.ico" />
    <meta name="theme-color" content="#000000" />

    <!-- Open Graph / social cards (defaults; per-route values come from the head prerender + usePageMeta) -->
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Vanylla Godzylla" />
    <meta property="og:title" content="Vanylla Godzylla | Official Site" />
    <meta property="og:image" content="https://www.vanyllagodzylla.com/og/vg-og-1200x630.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Vanylla Godzylla | Official Site" />
    <script type="module" crossorigin src="/assets/index-abc123.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/react-vendor-def456.js">
    <link rel="stylesheet" crossorigin href="/assets/index-789.css">
  </head>
  <body class="bg-black text-white">
    <div id="root"></div>
    <title>not in head: must survive</title>
  </body>
</html>`;

const count = (html, re) => (html.match(re) || []).length;
const jsonLdBlocks = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);

describe('escaping', () => {
  it('escapes HTML text and attribute values', () => {
    expect(escapeHtml(`Bob's "Bar" & <Grill>`)).toBe('Bob&#39;s &quot;Bar&quot; &amp; &lt;Grill&gt;');
    expect(escapeHtml(null)).toBe('');
  });

  it('serializes JSON-LD that cannot close its <script> and round-trips through JSON.parse', () => {
    const data = { name: '</script><script>alert(1)</script> & <!-- "x" \u2028' };
    const text = serializeJsonLd(data);
    expect(text).not.toMatch(/<\/script/i);
    expect(text).not.toContain('<!--');
    expect(text).not.toContain('\u2028');
    expect(JSON.parse(text)).toEqual(data);
  });

  it('compact drops empty values but keeps false/0', () => {
    expect(compact({ a: null, b: '', c: [], d: { e: undefined }, f: 0, g: false, h: 'x' })).toEqual({ f: 0, g: false, h: 'x' });
  });
});

describe('applyHeadTags', () => {
  const tags = renderHeadTags({
    title: `Bob's "Bar" & Grill </title><script>x</script> | Vanylla Godzylla`,
    description: 'A <b>bold</b> "show" & more',
    canonical: 'https://www.vanyllagodzylla.com/shows/bobs',
    image: { url: 'https://www.vanyllagodzylla.com/img/a.webp', width: 1280, height: 720, alt: 'Poster' },
    ogType: 'website',
    siteName: 'Vanylla Godzylla',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'MusicEvent', name: `Bob's </script> "Bar"` }],
  });
  const html = applyHeadTags(TEMPLATE, tags);
  const head = html.slice(0, html.indexOf('</head>'));

  it('replaces (not duplicates) the managed default tags', () => {
    expect(count(head, /<title>/g)).toBe(1);
    expect(count(head, /name="description"/g)).toBe(1);
    expect(count(head, /rel="canonical"/g)).toBe(1);
    expect(count(head, /property="og:title"/g)).toBe(1);
    expect(count(head, /property="og:site_name"/g)).toBe(1);
    expect(count(head, /property="og:image"/g)).toBe(1);
    expect(count(head, /name="twitter:card"/g)).toBe(1);
    expect(head).not.toContain('Default description.');
    expect(head).toContain('href="https://www.vanyllagodzylla.com/shows/bobs"');
    expect(head).toContain('content="1280"');
  });

  it("keeps Vite's tags and the non-managed head tags untouched", () => {
    expect(head).toContain('<meta charset="UTF-8" />');
    expect(head).toContain('<meta name="viewport" content="width=device-width, initial-scale=1.0" />');
    expect(head).toContain('<link rel="icon" href="/favicon-tight-logo-multisize.ico" />');
    expect(head).toContain('<meta name="theme-color" content="#000000" />');
    expect(head).toContain('<script type="module" crossorigin src="/assets/index-abc123.js"></script>');
    expect(head).toContain('<link rel="modulepreload" crossorigin href="/assets/react-vendor-def456.js">');
    expect(head).toContain('<link rel="stylesheet" crossorigin href="/assets/index-789.css">');
    expect(html).toContain('<title>not in head: must survive</title>');
    expect(html.slice(html.indexOf('</head>'))).toBe(TEMPLATE.slice(TEMPLATE.indexOf('</head>')));
  });

  it('escapes the title, description and JSON-LD so nothing breaks out of its element', () => {
    expect(head).toContain('<title>Bob&#39;s &quot;Bar&quot; &amp; Grill &lt;/title&gt;&lt;script&gt;x&lt;/script&gt; | Vanylla Godzylla</title>');
    expect(head).toContain('content="A &lt;b&gt;bold&lt;/b&gt; &quot;show&quot; &amp; more"');
    // Only our own JSON-LD + Vite module script open/close <script> tags.
    expect(count(head, /<script\b/g)).toBe(2);
    expect(count(head, /<\/script>/g)).toBe(2);
    const blocks = jsonLdBlocks(head);
    expect(blocks).toHaveLength(1);
    expect(JSON.parse(blocks[0]).name).toBe(`Bob's </script> "Bar"`);
  });

  it('is idempotent (re-running on its own output gives the same document)', () => {
    expect(applyHeadTags(html, tags)).toBe(html);
  });

  it('omits canonical/og:url when no canonical is given and can add robots noindex', () => {
    const out = applyHeadTags(TEMPLATE, renderHeadTags({ title: 'Not found', canonical: null, noindex: true }));
    expect(out).not.toContain('rel="canonical"');
    expect(out).not.toContain('og:url');
    expect(out).toContain('<meta name="robots" content="noindex, follow" />');
  });

  it('throws on a template without <head>', () => {
    expect(() => applyHeadTags('<html><body></body></html>', [])).toThrow(/no <head>/);
  });
});
