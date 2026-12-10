// Local-filesystem storage adapter (testing, or to stage files for another uploader).
import { mkdir, readFile, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

export function createFsStorage(dir, { publicBase = '' } = {}) {
  const root = resolve(dir);
  const pathOf = (key) => {
    const p = resolve(root, key);
    if (p !== root && !p.startsWith(root + sep)) throw new Error(`key escapes storage root: ${key}`);
    return p;
  };
  const base = publicBase.replace(/\/+$/, '');
  return {
    name: `fs:${root}`,
    root,
    url: (key) => `${base}/${key}`,
    async exists(key) {
      try {
        return (await stat(pathOf(key))).isFile();
      } catch {
        return false;
      }
    },
    async put(key, body, { contentType, cacheControlMaxAge } = {}) {
      const p = pathOf(key);
      await mkdir(dirname(p), { recursive: true });
      // write-then-rename so readers never see a half-written manifest
      const tmp = `${p}.tmp-${process.pid}`;
      await writeFile(tmp, body);
      await rename(tmp, p);
      return { url: this.url(key), contentType, cacheControlMaxAge };
    },
    async getText(key) {
      try {
        return await readFile(pathOf(key), 'utf8');
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    async getJSON(key) {
      const t = await this.getText(key);
      return t == null ? null : JSON.parse(t);
    },
    async del(keys) {
      for (const k of keys) await rm(pathOf(k), { force: true });
      // tidy empty media/<md5>/ dirs
      for (const k of keys) {
        try {
          const d = dirname(pathOf(k));
          if (d !== root) await rmdir(d).catch(() => {}); // only succeeds when empty
        } catch { /* ignore */ }
      }
    },
  };
}
