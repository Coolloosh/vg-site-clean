import { describe, expect, it, vi } from 'vitest';
import { createDriveSource, loadServiceAccount } from '../../scripts/media/sources/drive.mjs';

const FOLDER = 'application/vnd.google-apps.folder';
function fakeDrive(tree) {
  // tree: { [folderId]: [files…] }; pages of 1 item to exercise pagination
  return vi.fn(async (url, { headers }) => {
    expect(headers.Authorization).toBe('Bearer test-token');
    const u = new URL(url);
    if (u.pathname.endsWith('/files') && u.searchParams.get('q')) {
      const id = /'([^']+)' in parents/.exec(u.searchParams.get('q'))[1];
      expect(u.searchParams.get('q')).toContain('trashed=false');
      expect(u.searchParams.get('fields')).toContain('md5Checksum');
      const all = tree[id] ?? [];
      const i = Number(u.searchParams.get('pageToken') ?? 0);
      return { ok: true, status: 200, json: async () => ({ files: all.slice(i, i + 1), nextPageToken: i + 1 < all.length ? String(i + 1) : undefined }) };
    }
    const id = decodeURIComponent(u.pathname.split('/').pop());
    if (u.searchParams.get('alt') === 'media') return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(`bytes:${id}`).buffer };
    if (id === 'root') return { ok: true, status: 200, json: async () => ({ id, name: 'Publish', mimeType: FOLDER }) };
    return { ok: false, status: 404, text: async () => 'nope' };
  });
}

describe('Drive source', () => {
  it('recurses, paginates, skips shortcuts/_files/Docs, reads sidecars and downloads', async () => {
    const fetchImpl = fakeDrive({
      root: [{ id: 'shows', name: 'Shows', mimeType: FOLDER }, { id: 'inbox', name: '_Inbox', mimeType: FOLDER }],
      shows: [{ id: 'dp', name: '2026-01-17 Deer Park', mimeType: FOLDER, description: 'Photos: Jane' }],
      dp: [
        { id: 'p1', name: 'IMG_1.jpg', mimeType: 'image/jpeg', md5Checksum: 'a'.repeat(32), size: '123', description: 'Alt', imageMediaMetadata: { time: '2026:01:17 21:00:00' } },
        { id: 's1', name: 'link', mimeType: 'application/vnd.google-apps.shortcut' },
        { id: 'd1', name: 'Notes', mimeType: 'application/vnd.google-apps.document' },
        { id: 'c1', name: 'captions.txt', mimeType: 'text/plain', md5Checksum: 'b'.repeat(32) },
      ],
      inbox: [{ id: 'never', name: 'x.jpg', mimeType: 'image/jpeg', md5Checksum: 'c'.repeat(32) }],
    });
    const src = createDriveSource('root', { fetchImpl, getToken: async () => 'test-token' });
    const { entries, skipped } = await src.list();
    expect(entries.map((e) => e.path.join('/'))).toEqual(['Shows', 'Shows/2026-01-17 Deer Park', 'Shows/2026-01-17 Deer Park/IMG_1.jpg', 'Shows/2026-01-17 Deer Park/captions.txt']);
    expect(skipped.map((s) => s.path).sort()).toEqual(['Shows/2026-01-17 Deer Park/Notes', 'Shows/2026-01-17 Deer Park/link', '_Inbox']);
    const img = entries[2];
    expect(img).toMatchObject({ md5: 'a'.repeat(32), size: 123, description: 'Alt', captureTime: '2026-01-17T21:00:00Z' });
    expect(entries[1].description).toBe('Photos: Jane');
    expect(entries[3].text).toBe('bytes:c1');
    expect((await img.read()).toString()).toBe('bytes:p1');
    expect(fetchImpl.mock.calls.some(([u]) => u.includes('never'))).toBe(false);
  });

  it('explains a missing/unshared folder and missing credentials', async () => {
    const src = createDriveSource('nope', { fetchImpl: fakeDrive({}), getToken: async () => 'test-token' });
    await expect(src.list()).rejects.toThrow(/shared with the service account/);
    expect(() => loadServiceAccount({})).toThrow(/GDRIVE_SA_KEY/);
    const b64 = Buffer.from(JSON.stringify({ client_email: 'x@y', private_key: 'k' })).toString('base64');
    expect(loadServiceAccount({ GDRIVE_SA_KEY: b64 }).client_email).toBe('x@y');
  });
});
