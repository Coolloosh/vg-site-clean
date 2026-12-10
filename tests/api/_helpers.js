import { Readable } from 'node:stream';

/** Minimal Vercel/Node-style response mock. */
export function createRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end(payload) {
      this.body = payload;
      return this;
    },
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
      return this;
    },
  };
  return res;
}

export function createReq({ method = 'POST', body, headers = {} } = {}) {
  return { method, body, headers: { host: 'www.vanyllagodzylla.com', ...headers }, socket: {} };
}

/** A request whose body is a readable stream (for the raw-body webhook). */
export function createStreamReq(raw, headers = {}) {
  const stream = Readable.from([Buffer.from(raw)]);
  stream.method = 'POST';
  stream.headers = headers;
  return stream;
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
