// Audio → AAC (.m4a, faststart) via ffmpeg. Tags are dropped except title.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { AUDIO } from './config.mjs';

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';

export async function encodeAac(inPath, outPath, { bitrate = AUDIO.bitrate, title } = {}) {
  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', inPath,
    '-map', '0:a:0', '-vn', '-map_metadata', '-1', '-map_chapters', '-1',
    '-c:a', 'aac', '-b:a', bitrate,
    '-movflags', '+faststart',
  ];
  if (title) args.push('-metadata', `title=${title}`);
  args.push(outPath);
  try {
    await run(FFMPEG, args, { timeout: 15 * 60 * 1000, maxBuffer: 8 * 1024 * 1024 });
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('ffmpeg not found (install it, or set FFMPEG_PATH).', { cause: err });
    throw new Error(`ffmpeg failed: ${(err.stderr || err.message).toString().slice(0, 400)}`, { cause: err });
  }
}

export async function probeDuration(path) {
  try {
    const { stdout } = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path]);
    const d = Number.parseFloat(stdout.trim());
    return Number.isFinite(d) ? Math.round(d * 100) / 100 : null;
  } catch {
    return null;
  }
}
