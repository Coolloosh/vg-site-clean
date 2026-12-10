// Image decoding + derivative generation (sharp). Metadata (EXIF, GPS, XMP, IPTC,
// ICC) is never copied to outputs: sharp drops it unless withMetadata()/keepMetadata()
// is called, and we never call those. EXIF orientation is applied via rotate().
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { FORMATS, HEIC_EXTS, LQIP_WIDTH, QUALITY } from './config.mjs';
import { extOf } from './util.mjs';

const run = promisify(execFile);

/** Widths from `list` that don't exceed the source; the source width itself if it is smaller than all. */
export function chooseWidths(srcW, list) {
  const ok = list.filter((w) => w <= srcW);
  return ok.length ? ok : [srcW];
}

/** Oriented dimensions (EXIF orientation 5–8 swaps width/height). */
export function orientedSize(meta) {
  const swap = (meta.orientation ?? 1) >= 5;
  return swap ? { w: meta.height, h: meta.width } : { w: meta.width, h: meta.height };
}

/** Earliest EXIF-style timestamp found in a raw EXIF block (DateTimeOriginal ≤ ModifyDate). */
export function exifCaptureTime(exif) {
  if (!exif) return null;
  const s = Buffer.isBuffer(exif) ? exif.toString('latin1') : String(exif);
  const all = [...s.matchAll(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/g)]
    .filter((m) => m[1] !== '0000')
    .map((m) => `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`)
    .sort();
  return all[0] ?? null;
}

let heicWarned = false;
/** Convert HEVC-HEIC to JPEG with whatever system tool exists (sharp's prebuilt libheif has no HEVC decoder). */
export async function convertHeic(buf, name = 'image.heic') {
  const dir = await mkdtemp(join(tmpdir(), 'vg-heic-'));
  const inPath = join(dir, 'in.heic');
  const outPath = join(dir, 'out.jpg');
  try {
    await writeFile(inPath, buf);
    const attempts = [];
    if (process.platform === 'darwin') attempts.push(['sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '95', inPath, '--out', outPath]]);
    attempts.push(['heif-dec', ['-q', '95', inPath, outPath]]);
    attempts.push(['heif-convert', ['-q', '95', inPath, outPath]]);
    const errors = [];
    for (const [cmd, args] of attempts) {
      try {
        await run(cmd, args, { timeout: 120000 });
        return await readFile(outPath);
      } catch (err) {
        errors.push(`${cmd}: ${err.code === 'ENOENT' ? 'not installed' : err.message.split('\n')[0]}`);
      }
    }
    if (!heicWarned) {
      heicWarned = true;
      console.error(
        '  ! HEIC/HEIF (iPhone) photos need a HEVC decoder. This sharp build cannot decode them.\n'
        + '    macOS: uses the built-in "sips". Linux/GitHub Actions: apt-get install libheif-examples libheif-plugin-libde265.\n'
        + '    Or export the photo as JPEG before putting it in Publish/.',
      );
    }
    throw new Error(`cannot decode HEIC "${name}" (${errors.join('; ')})`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Return { input: Buffer sharp can decode, meta } — HEIC is converted via system tools when needed.
 */
export async function prepareInput(buf, name = '') {
  let meta;
  try {
    meta = await sharp(buf, { failOn: 'none' }).metadata();
  } catch (err) {
    if (!HEIC_EXTS.has(extOf(name))) throw new Error(`cannot read image "${name}": ${err.message}`, { cause: err });
  }
  const needsHeic = (meta && meta.format === 'heif' && meta.compression === 'hevc') || (!meta && HEIC_EXTS.has(extOf(name)));
  if (needsHeic) {
    const jpeg = await convertHeic(buf, name);
    const m2 = await sharp(jpeg).metadata();
    return { input: jpeg, meta: { ...m2, exif: m2.exif ?? meta?.exif } };
  }
  if (!meta?.width || !meta?.height) throw new Error(`cannot read image size of "${name}"`);
  return { input: buf, meta };
}

/**
 * Generate AVIF + WebP derivatives at the chosen widths (never upscaled), sRGB, no metadata.
 * @returns {Promise<{w:number,h:number,hasAlpha:boolean,widths:number[],formats:string[],lqip:string|null,
 *   outputs:Array<{width:number,format:string,data:Buffer}>}>}
 */
export async function makeDerivatives(input, meta, opts) {
  const { widths: wanted, formats = FORMATS, lqip = true, quality = QUALITY } = opts;
  const { w, h } = orientedSize(meta);
  const widths = chooseWidths(w, wanted);
  const maxW = Math.max(...widths);
  // Decode once (orientation applied, sRGB, 8-bit), resize to the largest needed width.
  const { data, info } = await sharp(input, { failOn: 'none' })
    .rotate()
    .toColourspace('srgb')
    .resize({ width: maxW, withoutEnlargement: true })
    .raw({ depth: 'uchar' })
    .toBuffer({ resolveWithObject: true });
  const raw = { raw: { width: info.width, height: info.height, channels: info.channels } };
  const hasAlpha = info.channels === 4 && (await hasTransparency(data, info));
  const base = () => {
    const s = sharp(data, raw);
    return hasAlpha ? s : s.removeAlpha();
  };
  const outputs = [];
  for (const width of widths) {
    for (const format of formats) {
      let p = base().resize({ width, withoutEnlargement: true });
      if (format === 'avif') p = p.avif({ quality: quality.avif, effort: 4 });
      else if (format === 'webp') p = p.webp({ quality: quality.webp, effort: 4, alphaQuality: 90 });
      else if (format === 'jpeg') p = p.flatten({ background: '#000' }).jpeg({ quality: quality.jpeg, mozjpeg: true });
      else throw new Error(`unknown format ${format}`);
      outputs.push({ width, format, data: await p.toBuffer() });
    }
  }
  let lqipUri = null;
  if (lqip) {
    const b = await base().resize({ width: LQIP_WIDTH }).webp({ quality: quality.lqip, effort: 6 }).toBuffer();
    lqipUri = `data:image/webp;base64,${b.toString('base64')}`;
  }
  return { w, h, hasAlpha, widths, formats: [...formats], lqip: lqipUri, outputs };
}

async function hasTransparency(data, info) {
  if (info.channels !== 4) return false;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

/** Cover-crop a 1200×630 social/OG JPEG. */
export async function makeOgImage(input, { width = 1200, height = 630, position = 'attention' } = {}) {
  return sharp(input, { failOn: 'none' })
    .rotate()
    .toColourspace('srgb')
    .resize({ width, height, fit: 'cover', position })
    .jpeg({ quality: QUALITY.jpeg, mozjpeg: true })
    .toBuffer();
}
