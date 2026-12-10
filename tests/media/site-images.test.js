import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractImageLiterals, isGalleryPath, outName, safeName } from '../../scripts/media/refs.mjs';
import { buildSrcSet, largestUrl, normalizeSrc, resolveImage } from '../../src/media/imageSources.js';

const ROOT = join(import.meta.dirname, '../..');
const siteImages = JSON.parse(readFileSync(join(ROOT, 'src/media/siteImages.json'), 'utf8'));

describe('srcset helpers', () => {
  it('builds width-sorted srcset strings', () => {
    expect(buildSrcSet({ 1280: '/b.webp', 640: '/a.webp' })).toBe('/a.webp 640w, /b.webp 1280w');
    expect(buildSrcSet({})).toBe('');
    expect(buildSrcSet(undefined)).toBe('');
    expect(largestUrl({ 320: '/s', 1920: '/l', 640: '/m' })).toBe('/l');
  });
  it('normalizes bare paths the way the map is keyed', () => {
    expect(normalizeSrc('swim.webp')).toBe('/swim.webp');
    expect(normalizeSrc('./x.png')).toBe('/x.png');
    expect(normalizeSrc('/a.png')).toBe('/a.png');
    expect(normalizeSrc('https://x/y.png')).toBe('https://x/y.png');
    expect(normalizeSrc('data:image/png;base64,AA')).toBe('data:image/png;base64,AA');
  });
  it('resolves mapped site images and manifest photos; null when unmapped', () => {
    const map = { '/a.png': { w: 100, h: 50, lqip: 'data:x', avif: { 640: '/i/a-640.avif' }, webp: { 640: '/i/a-640.webp', 320: '/i/a-320.webp' } } };
    expect(resolveImage({ src: 'a.png', map })).toEqual({
      avifSrcSet: '/i/a-640.avif 640w', webpSrcSet: '/i/a-320.webp 320w, /i/a-640.webp 640w', fallback: '/i/a-640.webp',
      width: 100, height: 50, lqip: 'data:x', alt: undefined,
    });
    expect(resolveImage({ src: '/nope.png', map })).toBeNull();
    const photo = { id: 'x', w: 4, h: 3, alt: 'Alt', lqip: null, src: { avif: { 640: 'https://c/640.avif' }, webp: { 640: 'https://c/640.webp' } } };
    expect(resolveImage({ photo })).toMatchObject({ fallback: 'https://c/640.webp', width: 4, height: 3, alt: 'Alt' });
  });
});

describe('src/media/siteImages.json', () => {
  const entries = Object.entries(siteImages);
  it('has entries in the §1 shape whose files exist in public/', () => {
    expect(entries.length).toBeGreaterThan(50);
    for (const [key, e] of entries) {
      expect(key.startsWith('/')).toBe(true);
      expect(e.w).toBeGreaterThan(0);
      expect(e.h).toBeGreaterThan(0);
      for (const fmt of ['avif', 'webp']) {
        const urls = Object.entries(e[fmt]);
        expect(urls.length).toBeGreaterThan(0);
        for (const [w, u] of urls) {
          expect(Number(w)).toBeLessThanOrEqual(Math.max(e.w, 240));
          expect(u).toMatch(new RegExp(`^/img/[a-z0-9-]+-[0-9a-f]{8}-${w}\\.${fmt}$`));
          expect(existsSync(join(ROOT, 'public', u))).toBe(true);
        }
      }
      if (e.lqip) {
        expect(e.lqip).toMatch(/^data:image\/webp;base64,/);
        expect(e.lqip.length).toBeLessThan(1200);
      }
    }
  });
  it('logo uses the small widths only', () => {
    expect(Object.keys(siteImages['/crop.png'].webp).map(Number)).toEqual([96, 160, 240]);
  });
});

describe('reference scanning', () => {
  it('extracts static literals and reports template literals as dynamic', () => {
    const src = "const a = '/music5.png'; const b = \"showposters/conchisland(POSTversion).webp\";\n"
      + 'const c = `/DP1129PHOTOS/Image${n}.webp`; const d = `/static.jpg`; const e = "not-an-image.txt";';
    const r = extractImageLiterals(src);
    expect(r.found).toEqual(['/music5.png', 'showposters/conchisland(POSTversion).webp', '/static.jpg']);
    expect(r.dynamic).toEqual(['/DP1129PHOTOS/Image${n}.webp']);
  });
  it('recognises gallery paths and builds safe output names', () => {
    expect(isGalleryPath('/DP1129PHOTOS/Image01.webp')).toBe(true);
    expect(isGalleryPath('/music5.png')).toBe(false);
    expect(safeName('/showposters/conchisland(POSTversion).webp')).toBe('showposters-conchisland-postversion');
    expect(outName('/HeroImg1.jpeg', 'abcdef12', 640, 'avif')).toBe('heroimg1-abcdef12-640.avif');
  });
});
