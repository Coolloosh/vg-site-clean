import { describe, expect, it } from 'vitest';
import { diffAlbums, fileMapFor, mediaToEncode, updateMediaLifecycle } from '../../scripts/media/diff.mjs';
import {
  buildAlbumManifest, buildAudioManifest, buildIndex, refsOfSnapshot, sameManifest, validatePhoto,
} from '../../scripts/media/manifest.mjs';

const md5 = (n) => n.toString(16).padStart(32, '0');
const album = (slug, ids, extra = {}) => ({
  slug, title: slug, date: '2026-01-17', kind: 'show', credit: null, location: null, folderPath: ['Shows', slug],
  cover: md5(ids[0]),
  photos: ids.map((n) => ({ md5: md5(n), relName: `IMG_${n}.jpg`, name: `IMG_${n}.jpg`, alt: `alt ${n}`, caption: '', credit: null })),
  ...extra,
});
const info = { w: 4000, h: 3000, lqip: 'data:image/webp;base64,AAAA', widths: [640, 1280], formats: ['avif', 'webp'] };
const url = (k) => `https://cdn.test/${k}`;

describe('diffAlbums', () => {
  const live = { a: { photos: [{ id: md5(1) }, { id: md5(2) }] }, gone: { photos: [{ id: md5(9) }] }, same: { photos: [{ id: md5(5) }, { id: md5(6) }] } };
  const state = { albums: { a: { files: fileMapFor(album('a', [1, 2])) } } };
  it('detects new / changed / unchanged / removed / reordered / replaced', () => {
    const planned = [album('a', [1, 3]), album('new', [4]), album('same', [6, 5])];
    // Same file name IMG_2.jpg now has new content md5(3) → "replaced"
    planned[0].photos[1].relName = 'IMG_2.jpg';
    const d = Object.fromEntries(diffAlbums(planned, live, state).map((x) => [x.slug, x]));
    expect(d.a).toMatchObject({ status: 'changed', added: [md5(3)], removed: [md5(2)] });
    expect(d.a.replaced).toEqual([{ name: 'IMG_2.jpg', from: md5(2), to: md5(3) }]);
    expect(d.new.status).toBe('new');
    expect(d.same).toMatchObject({ status: 'unchanged', orderChanged: true });
    expect(d.gone).toMatchObject({ status: 'removed', removed: [md5(9)] });
  });
  it('--album restricts the diff', () => {
    const d = diffAlbums([album('a', [1, 2]), album('new', [4])], live, state, { only: 'a' });
    expect(d.map((x) => x.slug)).toEqual(['a']);
  });
  it('mediaToEncode skips known media and dedupes the same md5 across albums', () => {
    const planned = [album('x', [1, 2]), album('y', [2, 3])];
    expect(mediaToEncode(planned, { [md5(1)]: info })).toEqual([md5(2), md5(3)]);
  });
  it('fileMapFor hashes names (no original filenames in state)', () => {
    const m = fileMapFor(album('a', [1]));
    expect(Object.keys(m)[0]).toMatch(/^[0-9a-f]{16}$/);
    expect(JSON.stringify(m)).not.toMatch(/IMG_/);
  });
});

describe('updateMediaLifecycle', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  it('marks, restores, keeps within grace, purges after grace unless retained', () => {
    const media = {
      live: { ...info },
      newlyGone: { ...info },
      back: { ...info, removedAt: '2026-12-09T00:00:00Z' },
      recent: { ...info, removedAt: '2026-12-08T00:00:00Z' },
      old: { ...info, removedAt: '2026-11-01T00:00:00Z' },
      oldRetained: { ...info, removedAt: '2026-11-01T00:00:00Z' },
    };
    const r = updateMediaLifecycle(media, new Set(['live', 'back']), new Set(['oldRetained']), now, 7);
    expect(r.marked).toEqual(['newlyGone']);
    expect(r.restored).toEqual(['back']);
    expect(r.purge).toEqual(['old']);
    expect(r.media.newlyGone.removedAt).toBe(now.toISOString());
    expect(r.media.back.removedAt).toBeUndefined();
    expect(Object.keys(r.media).sort()).toEqual(['back', 'live', 'newlyGone', 'oldRetained', 'recent']);
  });
});

describe('manifests', () => {
  it('builds §1-shaped photos/albums/index and skips failed media', () => {
    const a = album('2026-01-17-dp', [1, 2, 3], { credit: 'Jane' });
    const media = { [md5(1)]: info, [md5(3)]: info }; // md5(2) failed → absent
    const m = buildAlbumManifest(a, media, url);
    expect(m).toMatchObject({ slug: '2026-01-17-dp', title: '2026-01-17-dp', date: '2026-01-17', credit: 'Jane', count: 2, cover: md5(1) });
    expect(m.photos.map((p) => p.id)).toEqual([md5(1), md5(3)]);
    const p = m.photos[0];
    expect(Object.keys(p).sort()).toEqual(['alt', 'caption', 'credit', 'h', 'id', 'lqip', 'src', 'w']);
    expect(p.src.webp['640']).toBe(`https://cdn.test/media/${md5(1)}/640.webp`);
    expect(p.src.avif['1280']).toBe(`https://cdn.test/media/${md5(1)}/1280.avif`);
    expect(validatePhoto(p)).toEqual([]);

    const other = buildAlbumManifest({ ...album('band', [4]), kind: 'band', date: null }, { [md5(4)]: info }, url);
    const older = buildAlbumManifest(album('2025-01-01-old', [5]), { [md5(5)]: info }, url);
    older.date = '2025-01-01';
    const idx = buildIndex([other, older, m], { version: 'v1', generatedAt: 't' });
    expect(idx.version).toBe('v1');
    expect(idx.albums.map((x) => x.slug)).toEqual(['2026-01-17-dp', '2025-01-01-old', 'band']);
    expect(idx.albums[0]).toMatchObject({ slug: '2026-01-17-dp', title: expect.any(String), date: '2026-01-17', count: 2, credit: 'Jane' });
    expect(validatePhoto(idx.albums[0].cover)).toEqual([]);
    expect(refsOfSnapshot({ albums: { x: m } })).toEqual(new Set([md5(1), md5(3)]));
  });
  it('sameManifest ignores volatile fields', () => {
    expect(sameManifest({ a: 1, updatedAt: 'x', version: 1 }, { a: 1, updatedAt: 'y', version: 2 })).toBe(true);
    expect(sameManifest({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameManifest(null, { a: 1 })).toBe(false);
  });
  it('validatePhoto flags bad shapes', () => {
    expect(validatePhoto({ id: 'nope', w: 0, h: 1, alt: '', caption: 1, credit: 2, lqip: 'x', src: {} }).length).toBeGreaterThan(4);
  });
  it('audio manifest lists encoded tracks only', () => {
    const am = buildAudioManifest([{ md5: md5(7), title: 'Song' }, { md5: md5(8), title: 'Failed' }], { [md5(7)]: { duration: 200, bytes: 10 } }, url, { version: 'v', generatedAt: 't' });
    expect(am.tracks).toEqual([{ id: md5(7), title: 'Song', duration: 200, bytes: 10, src: `https://cdn.test/audio/${md5(7)}.m4a`, type: 'audio/mp4' }]);
  });
});
