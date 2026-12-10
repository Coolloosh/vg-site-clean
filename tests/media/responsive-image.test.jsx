import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ResponsiveImage from '../../src/media/ResponsiveImage.jsx';
import siteImages from '../../src/media/siteImages.json';

describe('<ResponsiveImage>', () => {
  it('renders <picture> with AVIF then WebP sources for mapped site images', () => {
    const html = renderToStaticMarkup(<ResponsiveImage src="/HeroImg1.jpeg" alt="Band live" sizes="100vw" className="w-full" />);
    const e = siteImages['/HeroImg1.jpeg'];
    expect(html.indexOf('type="image/avif"')).toBeLessThan(html.indexOf('type="image/webp"'));
    expect(html).toContain(`width="${e.w}"`);
    expect(html).toContain(`height="${e.h}"`);
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('class="w-full"');
    expect(html).toContain(`src="${e.webp['1920']}"`);
    expect(html).toContain('background-image'); // LQIP placeholder
  });

  it('priority → eager + fetchpriority=high + decoding=sync', () => {
    const html = renderToStaticMarkup(<ResponsiveImage src="/crop.png" alt="Logo" priority />);
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
    expect(html).toContain('decoding="sync"');
    expect(html).not.toContain('background-image'); // transparent logo: no LQIP
  });

  it('falls back to a plain lazy <img> for unmapped paths', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const html = renderToStaticMarkup(<ResponsiveImage src="not-mapped.png" alt="x" />);
    expect(html).toBe('<img src="/not-mapped.png" alt="x" loading="lazy" decoding="async"/>');
  });

  it('renders manifest photos with their alt text', () => {
    const photo = { id: 'a'.repeat(32), w: 4000, h: 3000, alt: 'Crowd', caption: '', credit: null, lqip: null,
      src: { avif: { 640: 'https://c/640.avif', 1280: 'https://c/1280.avif' }, webp: { 640: 'https://c/640.webp', 1280: 'https://c/1280.webp' } } };
    const html = renderToStaticMarkup(<ResponsiveImage photo={photo} sizes="50vw" />);
    expect(html).toContain('srcSet="https://c/640.avif 640w, https://c/1280.avif 1280w"');
    expect(html).toContain('sizes="50vw"');
    expect(html).toContain('alt="Crowd"');
    expect(html).toContain('src="https://c/1280.webp"');
  });
});
