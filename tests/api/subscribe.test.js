import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createReq, createRes, jsonResponse } from './_helpers.js';

let ipCounter = 0;

async function post(body, headers = {}) {
  const { default: handler } = await import('../../api/subscribe.js');
  const res = createRes();
  ipCounter += 1;
  await handler(createReq({ body, headers: { 'x-forwarded-for': `10.0.0.${ipCounter}`, ...headers } }), res);
  return res;
}

describe('POST /api/subscribe', () => {
  let fetchMock;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('MAILCHIMP_API_KEY', 'abc123-us21');
    vi.stubEnv('MAILCHIMP_AUDIENCE_ID', 'list42');
    vi.stubEnv('MAILCHIMP_SERVER_PREFIX', 'us21');
    vi.stubEnv('MAILCHIMP_ZIP_MERGE_FIELD', '');
    fetchMock = vi.fn(async () => jsonResponse({ id: 'm1', status: 'pending' }));
    vi.stubGlobal('fetch', fetchMock);
  });

  it('upserts the member by md5(lowercase email) with double opt-in', async () => {
    const res = await post({ email: '  Fan@Example.COM ', firstName: 'Vig', source: 'footer' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ ok: true });

    const hash = crypto.createHash('md5').update('fan@example.com').digest('hex');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://us21.api.mailchimp.com/3.0/lists/list42/members/${hash}`);
    expect(init.method).toBe('PUT');
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('anystring:abc123-us21').toString('base64')}`);
    expect(JSON.parse(init.body)).toEqual({
      email_address: 'fan@example.com',
      status_if_new: 'pending',
      merge_fields: { FNAME: 'Vig' },
    });

    const [tagUrl, tagInit] = fetchMock.mock.calls[1];
    expect(tagUrl).toBe(`https://us21.api.mailchimp.com/3.0/lists/list42/members/${hash}/tags`);
    expect(JSON.parse(tagInit.body)).toEqual({
      tags: [{ name: 'website', status: 'active' }, { name: 'footer', status: 'active' }],
    });
  });

  it('sends ZIP only when a merge tag is configured', async () => {
    await post({ email: 'a@example.com', zip: '19711' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).merge_fields).toBeUndefined();

    vi.stubEnv('MAILCHIMP_ZIP_MERGE_FIELD', 'ZIP');
    await post({ email: 'b@example.com', zip: '19711' });
    expect(JSON.parse(fetchMock.mock.calls[2][1].body).merge_fields).toEqual({ ZIP: '19711' });
  });

  it('honeypot: returns ok without calling Mailchimp', async () => {
    const res = await post({ email: 'bot@example.com', company: 'Spam Inc' });
    expect(res.statusCode).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['', 'not-an-email', 'a@b', 'a b@example.com', `${'x'.repeat(250)}@example.com`])(
    'rejects invalid email %j with 400',
    async (email) => {
      const res = await post({ email });
      expect(res.statusCode).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('returns 500 when Mailchimp env is missing', async () => {
    vi.stubEnv('MAILCHIMP_API_KEY', '');
    const res = await post({ email: 'a@example.com' });
    expect(res.statusCode).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 502 on Mailchimp server errors and 400 on rejected addresses', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ title: 'Internal Server Error' }, 500));
    expect((await post({ email: 'a@example.com' })).statusCode).toBe(502);

    fetchMock.mockResolvedValueOnce(jsonResponse({ title: 'Invalid Resource', detail: 'looks fake' }, 400));
    const res = await post({ email: 'fake@example.com' });
    expect(res.statusCode).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/looks fake/);

    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    expect((await post({ email: 'c@example.com' })).statusCode).toBe(502);
  });

  it('still succeeds if tagging fails', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ status: 'pending' }))
      .mockResolvedValueOnce(jsonResponse({ title: 'oops' }, 500));
    const res = await post({ email: 'a@example.com' });
    expect(res.statusCode).toBe(200);
  });

  it('rate limits per IP (5/min)', async () => {
    const { default: handler } = await import('../../api/subscribe.js');
    const statuses = [];
    for (let i = 0; i < 7; i += 1) {
      const res = createRes();
      await handler(createReq({ body: { email: `r${i}@example.com` }, headers: { 'x-forwarded-for': '203.0.113.9' } }), res);
      statuses.push(res.statusCode);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });

  it('rejects cross-origin browser requests and sends no CORS headers', async () => {
    const res = await post({ email: 'a@example.com' }, { origin: 'https://evil.example' });
    expect(res.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();

    const ok = await post({ email: 'a@example.com' }, { origin: 'https://www.vanyllagodzylla.com' });
    expect(ok.statusCode).toBe(200);
    expect(ok.headers['access-control-allow-origin']).toBeUndefined();

    const preview = await post(
      { email: 'b@example.com' },
      { origin: 'https://vg-site-git-x.vercel.app', host: 'vg-site-git-x.vercel.app' },
    );
    expect(preview.statusCode).toBe(200);
  });

  it('rejects non-POST methods', async () => {
    const { default: handler } = await import('../../api/subscribe.js');
    const res = createRes();
    await handler(createReq({ method: 'GET' }), res);
    expect(res.statusCode).toBe(405);
  });
});
