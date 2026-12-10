// Vercel Blob storage adapter. Requires BLOB_READ_WRITE_TOKEN (Vercel → Storage → Blob store).
// Derivatives: content-addressed keys, Cache-Control max-age 1 year (immutable).
// Manifests: allowOverwrite, max-age 60 s.
import { del, get, head, put } from '@vercel/blob';

/** Public base URL derived from a read-write token: vercel_blob_rw_<storeId>_<secret>. */
export function baseFromToken(token) {
  const m = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(token ?? '');
  return m ? `https://${m[1].toLowerCase()}.public.blob.vercel-storage.com` : null;
}

export function createBlobStorage({ token = process.env.BLOB_READ_WRITE_TOKEN, publicBase = process.env.MEDIA_PUBLIC_BASE } = {}) {
  if (!token) throw new Error('Blob storage needs BLOB_READ_WRITE_TOKEN (Vercel → Storage → your Blob store → .env.local).');
  let base = (publicBase || baseFromToken(token) || '').replace(/\/+$/, '');
  const opts = { token };
  return {
    name: 'blob',
    get base() {
      return base;
    },
    url: (key) => `${base}/${key}`,
    async exists(key) {
      try {
        await head(key, opts);
        return true;
      } catch (err) {
        if (err?.name === 'BlobNotFoundError' || /not found/i.test(err?.message ?? '')) return false;
        throw err;
      }
    },
    async put(key, body, { contentType, cacheControlMaxAge } = {}) {
      const res = await put(key, body, {
        ...opts,
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true, // immutable keys are content-addressed: overwriting rewrites identical bytes
        contentType,
        cacheControlMaxAge,
        multipart: body?.length > 8 * 1024 * 1024,
      });
      if (!publicBase && res?.url) {
        const u = new URL(res.url);
        const learned = `${u.protocol}//${u.host}`;
        if (learned !== base) base = learned;
      }
      return res;
    },
    async getText(key) {
      const r = await get(key, { ...opts, access: 'public', useCache: false });
      if (!r || r.statusCode !== 200 || !r.stream) return null;
      return await new Response(r.stream).text();
    },
    async getJSON(key) {
      const t = await this.getText(key);
      return t == null ? null : JSON.parse(t);
    },
    async del(keys) {
      for (let i = 0; i < keys.length; i += 100) await del(keys.slice(i, i + 100), opts);
    },
  };
}
