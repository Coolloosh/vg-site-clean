#!/usr/bin/env node
// One-off (re-runnable): encode the homepage album player's WAV masters to AAC .m4a
// in public/audio/songN-<hash8>.m4a and write src/media/audio.json:
//   { "/song1.wav": { "src": "/audio/song1-1a2b3c4d.m4a", "duration": 210.91, "bytes": 4300000 }, … }
// WAVs missing from the working tree are read from git HEAD one at a time into a temp dir
// (read-only git use) and deleted right after encoding.
//
//   node scripts/media/encode-site-audio.mjs [--bitrate 128k] [--force] [--tmp <dir>]
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pipeline } from 'node:stream/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeAac, probeDuration } from './audio.mjs';
import { fmtBytes, md5File } from './util.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = join(ROOT, 'public/audio');
const MAP_FILE = join(ROOT, 'src/media/audio.json');
const PLAYER = join(ROOT, 'src/albumpromo.jsx');

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : d;
};
// 128k keeps all 13 tracks (~56 min) under the 60 MB repo budget (160k ≈ 68 MB).
// Publish/Audio via media:publish uses 160k (storage, not the repo).
const BITRATE = opt('--bitrate', '128k');
const FORCE = args.includes('--force');

async function gitBlobToFile(spec, outPath) {
  const p = spawn('git', ['cat-file', 'blob', spec], { cwd: ROOT });
  let err = '';
  p.stderr.on('data', (d) => (err += d));
  const exited = new Promise((res, rej) => {
    p.on('error', rej);
    p.on('close', (code) => (code === 0 ? res() : rej(new Error(`git cat-file ${spec}: ${err.trim()}`))));
  });
  await Promise.all([pipeline(p.stdout, createWriteStream(outPath)), exited]);
}

async function main() {
  const player = await readFile(PLAYER, 'utf8');
  const songs = [...new Set([...player.matchAll(/['"](\/song\d+\.wav)['"]/g)].map((m) => m[1]))];
  const map = existsSync(MAP_FILE) ? JSON.parse(await readFile(MAP_FILE, 'utf8')) : {};
  await mkdir(OUT_DIR, { recursive: true });
  const tmp = opt('--tmp') ? resolve(opt('--tmp')) : await mkdtemp(join(tmpdir(), 'vg-wav-'));
  await mkdir(tmp, { recursive: true });
  console.log(`${songs.length} tracks referenced by src/albumpromo.jsx; AAC ${BITRATE}`);
  try {
    for (const song of songs) {
      const prev = map[song];
      if (!FORCE && prev && existsSync(join(ROOT, 'public', prev.src))) {
        console.log(`  = ${song} → ${prev.src} (exists)`);
        continue;
      }
      const name = song.replace(/^\//, '');
      const local = join(ROOT, 'public', name);
      let wav = local;
      let fromGit = false;
      if (!existsSync(local)) {
        wav = join(tmp, name);
        await gitBlobToFile(`HEAD:public/${name}`, wav);
        fromGit = true;
      }
      try {
        const hash8 = (await md5File(wav)).slice(0, 8);
        const base = name.replace(/\.wav$/, '');
        const outName = `${base}-${hash8}.m4a`;
        const outPath = join(OUT_DIR, outName);
        await encodeAac(wav, outPath, { bitrate: BITRATE });
        const duration = await probeDuration(outPath);
        const { size } = await stat(outPath);
        if (prev && prev.src !== `/audio/${outName}`) await rm(join(ROOT, 'public', prev.src), { force: true });
        map[song] = { src: `/audio/${outName}`, duration, bytes: size };
        console.log(`  + ${song}${fromGit ? ' (from git HEAD)' : ''} → /audio/${outName} ${fmtBytes(size)}, ${duration} s`);
      } finally {
        if (fromGit) await rm(wav, { force: true });
      }
      await writeFile(MAP_FILE, `${JSON.stringify(sortMap(map), null, 2)}\n`);
    }
  } finally {
    if (!opt('--tmp')) await rm(tmp, { recursive: true, force: true });
  }
  await writeFile(MAP_FILE, `${JSON.stringify(sortMap(map), null, 2)}\n`);
  const total = Object.values(map).reduce((s, e) => s + (e.bytes ?? 0), 0);
  console.log(`src/media/audio.json: ${Object.keys(map).length} tracks, ${fmtBytes(total)} total in public/audio`);
}

const sortMap = (m) => Object.fromEntries(Object.keys(m).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((k) => [k, m[k]]));

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
