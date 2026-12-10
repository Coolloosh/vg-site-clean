// Google Drive API source (Phase 3b / GitHub Action). Read-only service account:
// share ONLY the "VG Website/Publish" folder with the service account as Viewer.
// Credentials: GDRIVE_SA_KEY (JSON, base64 JSON, or a path) or GOOGLE_APPLICATION_CREDENTIALS (path).
import { readFileSync } from 'node:fs';
import { JWT } from 'google-auth-library';
import { exifTimeToIso, isSidecarName, skipReason } from '../folders.mjs';

const API = 'https://www.googleapis.com/drive/v3';
const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const FIELDS = 'nextPageToken,files(id,name,mimeType,md5Checksum,size,description,modifiedTime,trashed,imageMediaMetadata(width,height,time,rotation))';

export function loadServiceAccount(env = process.env) {
  let raw = env.GDRIVE_SA_KEY;
  if (!raw && env.GOOGLE_APPLICATION_CREDENTIALS) raw = readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8');
  if (!raw) throw new Error('Drive source needs GDRIVE_SA_KEY (service-account JSON) or GOOGLE_APPLICATION_CREDENTIALS.');
  raw = raw.trim();
  if (!raw.startsWith('{')) {
    try {
      raw = readFileSync(raw, 'utf8');
    } catch {
      raw = Buffer.from(raw, 'base64').toString('utf8');
    }
  }
  const creds = JSON.parse(raw);
  if (!creds.client_email || !creds.private_key) throw new Error('Service-account JSON is missing client_email/private_key.');
  return creds;
}

export function createDriveSource(folderId, { env = process.env, fetchImpl = globalThis.fetch, getToken = null } = {}) {
  if (!folderId) throw new Error('Drive source needs a folder id: --source drive:<folderId> (the Publish folder).');
  let client;
  const token = async () => {
    if (getToken) return getToken();
    if (!client) {
      const creds = loadServiceAccount(env);
      client = new JWT({ email: creds.client_email, key: creds.private_key, scopes: [SCOPE] });
    }
    const { token: t } = await client.getAccessToken();
    return t;
  };
  const call = async (url, { binary = false } = {}) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${await token()}` } });
      if (res.ok) return binary ? Buffer.from(await res.arrayBuffer()) : res.json();
      if ((res.status === 429 || res.status >= 500) && attempt < 4) {
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
        continue;
      }
      const body = await res.text().catch(() => '');
      if (res.status === 404) throw new Error(`Drive: not found (${url.split('?')[0]}). Is the folder shared with the service account?`);
      throw new Error(`Drive API ${res.status}: ${body.slice(0, 300)}`);
    }
  };
  const download = (id) => call(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, { binary: true });

  async function listChildren(id) {
    const out = [];
    let pageToken = '';
    do {
      const q = encodeURIComponent(`'${id}' in parents and trashed=false`);
      const url = `${API}/files?q=${q}&fields=${encodeURIComponent(FIELDS)}&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
      const j = await call(url);
      out.push(...(j.files ?? []));
      pageToken = j.nextPageToken ?? '';
    } while (pageToken);
    return out;
  }

  return {
    name: `drive:${folderId}`,
    async list({ log = () => {} } = {}) {
      const root = await call(`${API}/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType&supportsAllDrives=true`);
      if (root.mimeType !== 'application/vnd.google-apps.folder') throw new Error(`Drive id ${folderId} is not a folder.`);
      log(`  Drive folder "${root.name}"`);
      const entries = [];
      const skipped = [];
      const walk = async (id, path) => {
        for (const f of await listChildren(id)) {
          if (f.trashed) continue;
          const rel = [...path, f.name];
          const isFolder = f.mimeType === 'application/vnd.google-apps.folder';
          const why = skipReason(f.name, { isFolder, mimeType: f.mimeType });
          if (why) {
            skipped.push({ path: rel.join('/'), reason: why });
            continue;
          }
          if (isFolder) {
            entries.push({ kind: 'folder', path: rel, name: f.name, description: f.description ?? null });
            await walk(f.id, rel);
            continue;
          }
          const e = {
            kind: 'file',
            path: rel,
            name: f.name,
            size: f.size ? Number(f.size) : null,
            md5: f.md5Checksum ?? null,
            mimeType: f.mimeType,
            description: f.description ?? null,
            captureTime: exifTimeToIso(f.imageMediaMetadata?.time),
            width: f.imageMediaMetadata?.width ?? null,
            height: f.imageMediaMetadata?.height ?? null,
            read: () => download(f.id),
          };
          if (isSidecarName(f.name)) e.text = (await download(f.id)).toString('utf8');
          entries.push(e);
        }
      };
      await walk(folderId, []);
      return { entries, skipped };
    },
  };
}
