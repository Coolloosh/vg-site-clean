import { describe, expect, it } from 'vitest';
import {
  exifTimeToIso, parseAlbumJson, parseCaptionsTxt, parseDescription, parseShowFolder, planAlbums, skipReason, sortPhotos,
} from '../../scripts/media/folders.mjs';
import { slugify } from '../../scripts/media/util.mjs';

const md5 = (n) => n.toString(16).padStart(32, '0');
const file = (path, n, extra = {}) => ({ kind: 'file', path: path.split('/'), name: path.split('/').pop(), md5: md5(n), size: 1000, ...extra });
const folder = (path, description = null) => ({ kind: 'folder', path: path.split('/'), name: path.split('/').pop(), description });

describe('slugify', () => {
  it('handles punctuation, accents and ampersands', () => {
    expect(slugify("Letty's Bar & Grill")).toBe('lettys-bar-and-grill');
    expect(slugify('Café  Olé!!')).toBe('cafe-ole');
    expect(slugify('  --Deer Park--  ')).toBe('deer-park');
  });
});

describe('parseShowFolder', () => {
  it('parses date, title and City ST', () => {
    expect(parseShowFolder('2026-01-17 Deer Park Tavern, Newark DE')).toEqual({
      date: '2026-01-17', title: 'Deer Park Tavern', location: 'Newark DE', slug: '2026-01-17-deer-park-tavern',
    });
  });
  it('works without a location', () => {
    expect(parseShowFolder('2025-06-20 Conch Island')).toMatchObject({ title: 'Conch Island', location: null, slug: '2025-06-20-conch-island' });
  });
  it('keeps commas that are not a City ST suffix in the title', () => {
    expect(parseShowFolder('2025-07-04 Rock, Paper, Scissors')).toMatchObject({ title: 'Rock, Paper, Scissors', location: null });
  });
  it('accepts . and _ date separators', () => {
    expect(parseShowFolder('2025.11.29 Deer Park')?.slug).toBe('2025-11-29-deer-park');
  });
  it('rejects names without a valid date', () => {
    expect(parseShowFolder('Deer Park Tavern')).toBeNull();
    expect(parseShowFolder('2025-13-01 Bad Month')).toBeNull();
    expect(parseShowFolder('2025-01-01 !!!')).toBeNull();
  });
});

describe('skipReason', () => {
  it('skips underscore-prefixed files and folders', () => {
    expect(skipReason('_private.jpg')).toMatch(/underscore/);
    expect(skipReason('_Inbox', { isFolder: true })).toMatch(/underscore/);
  });
  it('skips Drive for desktop placeholders and shortcuts', () => {
    expect(skipReason('notes.gdoc')).toMatch(/placeholder/);
    expect(skipReason('link.gshortcut')).toMatch(/placeholder/);
    expect(skipReason('x.jpg', { isSymlink: true })).toMatch(/symlink/);
    expect(skipReason('x', { mimeType: 'application/vnd.google-apps.shortcut' })).toMatch(/shortcut/);
    expect(skipReason('Doc', { mimeType: 'application/vnd.google-apps.document' })).toMatch(/Google Docs/);
  });
  it('skips system, RAW and unsupported files', () => {
    expect(skipReason('.DS_Store')).toBeTruthy();
    expect(skipReason('desktop.ini')).toBeTruthy();
    expect(skipReason('DSC_0001.NEF')).toMatch(/RAW/);
    expect(skipReason('clip.mov')).toMatch(/unsupported/);
  });
  it('keeps images, audio, sidecars and folders', () => {
    for (const n of ['a.JPG', 'b.jpeg', 'c.png', 'd.webp', 'e.heic', 'f.tif', 'song.wav', 'captions.txt', 'album.json']) expect(skipReason(n)).toBeNull();
    expect(skipReason('Shows', { isFolder: true })).toBeNull();
  });
});

describe('descriptions and sidecars', () => {
  it('parses Drive descriptions', () => {
    expect(parseDescription('Guitar solo\nSecond set\nPhotos: Jane Doe')).toEqual({ alt: 'Guitar solo', caption: 'Second set', credit: 'Jane Doe' });
    expect(parseDescription('slug: My Custom Slug\nPhotos: X')).toEqual({ slug: 'my-custom-slug', credit: 'X' });
    expect(parseDescription('Alt: A\nCaption: C')).toEqual({ alt: 'A', caption: 'C' });
    expect(parseDescription(null)).toEqual({});
  });
  it('parses captions.txt', () => {
    const r = parseCaptionsTxt('# c\nPhotos: Jane\nSlug: x-y\nCover: B.jpg\nA.JPG: Alt A | Cap A\nb.jpg: Alt B | | Photos: Fan');
    expect(r.album).toEqual({ credit: 'Jane', slug: 'x-y', cover: 'B.jpg' });
    expect(r.photos['a.jpg']).toEqual({ alt: 'Alt A', caption: 'Cap A' });
    expect(r.photos['b.jpg']).toEqual({ alt: 'Alt B', credit: 'Fan' });
  });
  it('parses album.json', () => {
    const r = parseAlbumJson(JSON.stringify({ title: 'T', slug: 'S S', photos: { 'X.jpg': { alt: 'x' } } }));
    expect(r).toEqual({ album: { title: 'T', slug: 's-s' }, photos: { 'x.jpg': { alt: 'x' } } });
  });
  it('converts EXIF times', () => {
    expect(exifTimeToIso('2017:08:21 12:00:05')).toBe('2017-08-21T12:00:05Z');
    expect(exifTimeToIso('0000:00:00 00:00:00')).toBeNull();
    expect(exifTimeToIso(undefined)).toBeNull();
  });
});

describe('sortPhotos', () => {
  it('cover first, then numeric prefixes, then capture time, then name', () => {
    const photos = [
      { name: 'IMG_9.jpg', captureTime: '2025-01-01T10:00:00Z' },
      { name: 'IMG_1.jpg', captureTime: '2025-01-01T12:00:00Z' },
      { name: '02-b.jpg' },
      { name: '10-c.jpg' },
      { name: 'cover.jpg' },
      { name: 'z.jpg' },
      { name: 'a.jpg' },
    ];
    expect(sortPhotos(photos, 'cover.jpg').map((p) => p.name)).toEqual(['cover.jpg', '02-b.jpg', '10-c.jpg', 'IMG_9.jpg', 'IMG_1.jpg', 'a.jpg', 'z.jpg']);
  });
});

describe('planAlbums', () => {
  const show = 'Shows/2026-01-17 Deer Park Tavern, Newark DE';
  it('groups files into albums with metadata, cover, dedupe and warnings', () => {
    const entries = [
      folder('Shows'),
      folder(show, 'Photos: Jane Doe'),
      file(`${show}/IMG_2.jpg`, 2, { description: 'Crowd shot\nEncore' }),
      file(`${show}/cover-shot.jpg`, 1),
      file(`${show}/zz-dup.jpg`, 2),
      file(`${show}/Featured/IMG_3.jpg`, 3),
      { ...file(`${show}/captions.txt`, 99), text: 'IMG_2.jpg: Override alt' },
      folder('Band'),
      file('Band/promo.png', 4),
      file('Shows/loose.jpg', 5),
      folder('Shows/No Date Here'),
      file('Shows/No Date Here/x.jpg', 6),
      file('Audio/01 Nothing Left.wav', 7),
      file('Audio/cover.jpg', 8),
      file('stray.jpg', 9),
    ];
    const { albums, audio, warnings } = planAlbums(entries);
    expect(albums.map((a) => a.slug).sort()).toEqual(['2026-01-17-deer-park-tavern', 'band']);
    const dp = albums.find((a) => a.kind === 'show');
    expect(dp).toMatchObject({ title: 'Deer Park Tavern', date: '2026-01-17', location: 'Newark DE', credit: 'Jane Doe', cover: md5(1) });
    expect(dp.photos.map((p) => p.md5)).toEqual([md5(1), md5(3), md5(2)]); // cover, then by relative path
    const p2 = dp.photos.find((p) => p.md5 === md5(2));
    expect(p2.alt).toBe('Override alt'); // captions.txt beats the Drive description
    expect(p2.caption).toBe('Encore');
    expect(dp.photos[0].alt).toMatch(/Deer Park Tavern/); // default alt
    expect(audio).toEqual([expect.objectContaining({ md5: md5(7), title: 'Nothing Left' })]);
    const w = warnings.join('\n');
    expect(w).toMatch(/zz-dup\.jpg: duplicate of IMG_2\.jpg/);
    expect(w).toMatch(/directly in Publish\/Shows/);
    expect(w).toMatch(/must start with a date/);
    expect(w).toMatch(/only audio files/);
    expect(w).toMatch(/directly in Publish\//);
  });
  it('honours slug override and de-conflicts duplicate slugs', () => {
    const entries = [
      folder('Shows/2026-01-17 Deer Park', 'slug: dp-jan'),
      file('Shows/2026-01-17 Deer Park/a.jpg', 1),
      folder('Shows/2026-01-17 Deer-Park'),
      file('Shows/2026-01-17 Deer-Park/b.jpg', 2),
      folder('Shows/2026.01.17 Deer Park!'),
      file('Shows/2026.01.17 Deer Park!/c.jpg', 3),
    ];
    const { albums, warnings } = planAlbums(entries);
    expect(albums.map((a) => a.slug).sort()).toEqual(['2026-01-17-deer-park', '2026-01-17-deer-park-2', 'dp-jan']);
    expect(warnings.join('\n')).toMatch(/already used/);
  });
  it('subfolders of Band/Press become their own albums', () => {
    const { albums } = planAlbums([file('Press/2025 Kit/a.jpg', 1), file('Press/b.jpg', 2)]);
    expect(albums.map((a) => [a.slug, a.kind, a.title]).sort()).toEqual([['press', 'press', 'Press'], ['press-2025-kit', 'press', '2025 Kit']]);
  });
});
