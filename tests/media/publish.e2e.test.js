// End-to-end: local-folder source → fs storage, using small generated images.
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runPublish } from '../../scripts/media/publish.mjs';
import { validatePhoto } from '../../scripts/media/manifest.mjs';
import { createLocalSource } from '../../scripts/media/sources/local.mjs';
import { createFsStorage } from '../../scripts/media/storage/fs.mjs';

let dir;
let pub;
let out;
const SHOW = 'Shows/2026-01-17 Test Venue, Newark DE';
const quiet = () => {};

async function jpeg(path, width, height, { gps = false, color = '#c33' } = {}) {
  let img = sharp({ create: { width, height, channels: 3, background: color } }).jpeg({ quality: 80 });
  if (gps) {
    img = img.withExif({
      IFD0: { Make: 'TestCam', Model: 'Secret Phone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '39/1 41/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '75/1 45/1 0/1' },
    });
  }
  await writeFile(path, await img.toBuffer());
}

const run = (extra = {}) => runPublish({
  sourceImpl: createLocalSource(pub, { useCache: false }),
  storageImpl: createFsStorage(out, { publicBase: 'https://cdn.test' }),
  log: quiet,
  warn: quiet,
  ...extra,
});
const readJson = async (k) => JSON.parse(await readFile(join(out, k), 'utf8'));

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vg-media-e2e-'));
  pub = join(dir, 'Publish');
  out = join(dir, 'out');
  await mkdir(join(pub, SHOW), { recursive: true });
  await mkdir(join(pub, 'Band'), { recursive: true });
  await mkdir(join(pub, 'Shows/_Inbox'), { recursive: true });
  await jpeg(join(pub, SHOW, 'IMG_0001.jpg'), 3000, 2000, { gps: true });
  await jpeg(join(pub, SHOW, 'IMG_0002.jpg'), 800, 1200, { color: '#3c3' });
  await jpeg(join(pub, SHOW, 'cover.jpg'), 1300, 900, { color: '#33c' });
  await jpeg(join(pub, 'Shows/_Inbox/hidden.jpg'), 100, 100);
  await writeFile(join(pub, SHOW, 'notes.gdoc'), '{}');
  await writeFile(join(pub, SHOW, 'captions.txt'), 'Photos: Jane Doe\nIMG_0002.jpg: Singer at the mic | Encore\n');
  const png = await sharp({ create: { width: 700, height: 500, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  await writeFile(join(pub, 'Band/logo.png'), png);
}, 60000);

afterAll(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe('media:publish end-to-end (local → fs)', () => {
  it('dry run writes nothing', async () => {
    const r = await run({ dryRun: true });
    expect(r.toEncode).toHaveLength(4);
    expect(existsSync(out)).toBe(false);
  });

  it('publishes derivatives + manifests in the §1 shape, without metadata', async () => {
    const r = await run();
    expect(r.failures).toEqual([]);
    expect(r.changed).toBe(true);
    const index = await readJson('manifests/index.json');
    expect(index.version).toBe(r.version);
    expect(index.albums.map((a) => a.slug)).toEqual(['2026-01-17-test-venue', 'band']);
    const show = index.albums[0];
    expect(show).toMatchObject({ title: 'Test Venue', date: '2026-01-17', location: 'Newark DE', count: 3, credit: 'Jane Doe' });
    const album = await readJson('manifests/albums/2026-01-17-test-venue.json');
    expect(album.photos[0].id).toBe(show.cover.id); // cover.jpg first
    for (const p of album.photos) expect(validatePhoto(p)).toEqual([]);
    const big = album.photos.find((p) => p.w === 3000);
    expect(Object.keys(big.src.webp)).toEqual(['640', '1280', '1920', '2560']);
    expect(big.src.avif['2560']).toBe(`https://cdn.test/media/${big.id}/2560.avif`);
    const small = album.photos.find((p) => p.w === 800);
    expect(Object.keys(small.src.webp)).toEqual(['640']);
    expect(small).toMatchObject({ alt: 'Singer at the mic', caption: 'Encore' });
    // Metadata (incl. GPS) stripped from every derivative
    const src = await sharp(join(pub, SHOW, 'IMG_0001.jpg')).metadata();
    expect(src.exif).toBeTruthy();
    for (const f of await readdir(join(out, 'media', big.id))) {
      const m = await sharp(join(out, 'media', big.id, f)).metadata();
      expect(m.exif).toBeUndefined();
      expect(m.xmp).toBeUndefined();
    }
    // Transparent PNG keeps alpha; no LQIP leaks Drive ids / filenames
    const band = await readJson('manifests/albums/band.json');
    expect((await sharp(join(out, 'media', band.photos[0].id, '640.webp')).metadata()).hasAlpha).toBe(true);
    const all = await readFile(join(out, 'manifests/index.json'), 'utf8') + await readFile(join(out, 'manifests/_state.json'), 'utf8');
    expect(all).not.toMatch(/IMG_0001|hidden\.jpg|notes\.gdoc/);
  }, 120000);

  it('re-running without changes writes nothing new', async () => {
    const before = await readJson('manifests/_state.json');
    const r = await run();
    expect(r.changed).toBe(false);
    expect((await readJson('manifests/_state.json')).versions).toEqual(before.versions);
  });

  it('removal unpublishes but keeps derivatives during the grace period; rollback restores', async () => {
    const album1 = await readJson('manifests/albums/2026-01-17-test-venue.json');
    const removed = album1.photos.find((p) => p.w === 800);
    await unlink(join(pub, SHOW, 'IMG_0002.jpg'));
    const r = await run();
    expect(r.changed).toBe(true);
    const album2 = await readJson('manifests/albums/2026-01-17-test-venue.json');
    expect(album2.photos.map((p) => p.id)).not.toContain(removed.id);
    let state = await readJson('manifests/_state.json');
    expect(state.media[removed.id].removedAt).toBeTruthy();
    expect(existsSync(join(out, 'media', removed.id, '640.webp'))).toBe(true);

    // 8 days later: still referenced by a retained version → kept (rollback stays possible)
    const later = await run({ now: new Date(Date.now() + 8 * 86400000) });
    expect(later.purged).toEqual([]);
    expect(existsSync(join(out, 'media', removed.id, '640.webp'))).toBe(true);

    const rb = await run({ rollback: 'previous' });
    expect(rb.rollback).toBe(state.versions[0]);
    const album3 = await readJson('manifests/albums/2026-01-17-test-venue.json');
    expect(album3.photos.map((p) => p.id)).toContain(removed.id);
    state = await readJson('manifests/_state.json');
    expect(state.current).toBe(state.versions[0]);
    expect(state.media[removed.id].removedAt).toBeUndefined();
  }, 120000);

  it('--album limits processing to one album', async () => {
    await jpeg(join(pub, 'Band/new.jpg'), 700, 700, { color: '#999' });
    const r = await run({ album: '2026-01-17-test-venue', dryRun: true });
    expect(r.diffs.map((d) => d.slug)).toEqual(['2026-01-17-test-venue']);
    expect(r.toEncode).toEqual([]);
  });
});
