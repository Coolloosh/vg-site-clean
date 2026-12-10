// Local-folder source: the Publish/ folder as synced by Google Drive for desktop
// (or any folder). Drive file *descriptions* are not visible through Drive for desktop,
// so captions/credits come from captions.txt / album.json sidecars in local mode.
import { lstat, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { exifCaptureTime } from '../encode.mjs';
import { isImageName, isSidecarName, skipReason } from '../folders.mjs';
import { md5File } from '../util.mjs';

const CACHE_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../../../node_modules/.cache/vg-media/local-index.json');

async function loadCache() {
  try {
    return JSON.parse(await readFile(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function createLocalSource(rootDir, { useCache = true } = {}) {
  const root = resolve(rootDir);
  return {
    name: `local:${root}`,
    async list({ log = () => {} } = {}) {
      const cache = useCache ? await loadCache() : {};
      const nextCache = {};
      const entries = [];
      const skipped = [];
      try {
        if (!(await stat(root)).isDirectory()) throw new Error('not a directory'); // stat: the root itself may be a symlink
      } catch (err) {
        throw new Error(`Publish folder not found: ${root} (${err.message}). Is Google Drive for desktop running and the folder available offline?`, { cause: err });
      }
      const walk = async (dir, path) => {
        const dirents = await readdir(dir, { withFileTypes: true });
        for (const d of dirents) {
          const abs = join(dir, d.name);
          const st = await lstat(abs);
          const isFolder = st.isDirectory();
          const why = skipReason(d.name, { isFolder, isSymlink: st.isSymbolicLink() });
          const rel = [...path, d.name];
          if (why) {
            if (!d.name.startsWith('.')) skipped.push({ path: rel.join('/'), reason: why });
            continue;
          }
          if (isFolder) {
            entries.push({ kind: 'folder', path: rel, name: d.name, description: null });
            await walk(abs, rel);
            continue;
          }
          if (!st.isFile()) continue;
          const e = { kind: 'file', path: rel, name: d.name, size: st.size, description: null, captureTime: null };
          if (isSidecarName(d.name)) {
            e.text = await readFile(abs, 'utf8');
            entries.push(e);
            continue;
          }
          const c = cache[abs];
          if (c && c.size === st.size && c.mtimeMs === st.mtimeMs) {
            e.md5 = c.md5;
            e.captureTime = c.captureTime ?? null;
          } else {
            log(`  reading ${rel.join('/')}`);
            e.md5 = await md5File(abs);
            if (isImageName(d.name)) {
              try {
                const meta = await sharp(abs, { failOn: 'none' }).metadata();
                e.captureTime = exifCaptureTime(meta.exif);
              } catch { /* undecodable here (e.g. HEIC metadata quirks) — ordering falls back to name */ }
            }
          }
          nextCache[abs] = { size: st.size, mtimeMs: st.mtimeMs, md5: e.md5, captureTime: e.captureTime };
          e.read = () => readFile(abs);
          entries.push(e);
        }
      };
      await walk(root, []);
      if (useCache) {
        await mkdir(dirname(CACHE_FILE), { recursive: true });
        await writeFile(CACHE_FILE, JSON.stringify({ ...cache, ...nextCache }));
      }
      return { entries, skipped };
    },
  };
}
