/* Assemble tools/preview/frames into docs/preview.gif with a tuned palette.
   Uses stamps.json (real capture times) when present, so variable frame
   intervals still play back at the speed they were recorded. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const frames = path.join(here, 'frames');
const out = path.resolve(here, '..', '..', 'docs', 'preview.gif');
const width = Number(process.argv[2] || 1280);
const colors = Number(process.argv[3] || 224);
const fallbackMs = Number(process.argv[4] || 7000);

const FFMPEG = [
  'C:/Users/30672/AppData/Local/Programs/ffmpeg/ffmpeg-9.0.2-full_build/bin/ffmpeg.exe',
  'ffmpeg',
].find((p) => p === 'ffmpeg' || existsSync(p));

const files = readdirSync(frames)
  .filter((f) => /^f\d+\.(png|jpg)$/.test(f))
  .sort();
if (!files.length) throw new Error('no frames in ' + frames);

const stampsPath = path.join(frames, 'stamps.json');
const stamps = existsSync(stampsPath) ? JSON.parse(readFileSync(stampsPath, 'utf8')) : null;

const vf = [
  `[0:v]scale=${width}:-1:flags=lanczos,split[a][b]`,
  `[a]palettegen=max_colors=${colors}:stats_mode=diff[p]`,
  '[b][p]paletteuse=dither=none:diff_mode=rectangle',
].join(';');

let args;
if (stamps && stamps.length === files.length) {
  const lines = [];
  for (let i = 0; i < files.length; i += 1) {
    const next = i + 1 < stamps.length ? stamps[i + 1] : stamps[i] + 1000;
    const dur = Math.min(0.5, Math.max(0.03, (next - stamps[i]) / 1000));
    lines.push(`file '${path.join(frames, files[i]).replace(/\\/g, '/')}'`);
    lines.push(`duration ${dur.toFixed(3)}`);
  }
  lines.push(`file '${path.join(frames, files[files.length - 1]).replace(/\\/g, '/')}'`);
  const list = path.join(frames, 'list.txt');
  writeFileSync(list, lines.join('\n') + '\n');
  args = ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-filter_complex', vf, '-loop', '0', out];
} else {
  const fps = (files.length / (fallbackMs / 1000)).toFixed(3);
  args = ['-y', '-framerate', fps, '-i', path.join(frames, 'f%04d.png'), '-filter_complex', vf, '-loop', '0', out];
}

execFileSync(FFMPEG, args, { stdio: 'inherit' });

const kb = Math.round(statSync(out).size / 1024);
console.log(JSON.stringify({ frames: files.length, timed: Boolean(stamps), width, colors, out, kb }));
