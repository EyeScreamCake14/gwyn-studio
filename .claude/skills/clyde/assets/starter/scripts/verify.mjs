import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';

const runtime = JSON.parse(readFileSync('public/generated/story.json', 'utf8')).duration ?? 60;
const { streams, format } = JSON.parse(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_streams',
    '-show_format',
    '-of',
    'json',
    'out/story.mp4',
  ]),
);
const video = streams.find((s) => s.codec_type === 'video');
const audio = streams.find((s) => s.codec_type === 'audio');
assert.equal(video?.codec_name, 'h264');
assert.equal(video.pix_fmt, 'yuv420p');
assert.equal(video.nb_frames, String(runtime * 24));
assert.equal(video.avg_frame_rate, '24/1');
assert.equal(audio?.codec_name, 'aac');
assert.ok(Math.abs(Number(audio.duration) - runtime) < 0.1);
assert.ok(Math.abs(Number(format.duration) - runtime) < 0.1);
assert.deepEqual(
  [video.width, video.height],
  process.env.QUALITY === 'preview' ? [960, 540] : [1920, 1080],
);
// Decode the actual muxed file and measure the resulting mix, including AAC peaks.
const pass = spawnSync(
  'ffmpeg',
  [
    '-v',
    'info',
    '-nostats',
    '-xerror',
    '-i',
    'out/story.mp4',
    '-af',
    'loudnorm=I=-16:TP=-1.8:LRA=9:print_format=json',
    '-progress',
    'pipe:1',
    '-f',
    'null',
    '-',
  ],
  { encoding: 'utf8', timeout: 180000 },
);
if (pass.status !== 0)
  throw Error('Playback decode failed. ' + (pass.error?.message ?? pass.stderr.slice(-500)));
const decoded = Number([...pass.stdout.matchAll(/^frame=(.*)$/gm)].at(-1)?.[1]);
assert.equal(decoded, runtime * 24);
const stats = JSON.parse(pass.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0] ?? '{}');
const lufs = Number(stats.input_i),
  peak = Number(stats.input_tp);
assert.ok(Number.isFinite(lufs) && Number.isFinite(peak), 'Missing or silent audio');
const warnings = [];
if (peak > -1) warnings.push('Check high peaks before delivery.');
if (Math.abs(lufs + 16) > 2) warnings.push('Check loudness against the project target of -16 LUFS.');
writeFileSync(
  'out/verification.json',
  JSON.stringify(
    { frames: decoded, width: video.width, height: video.height, lufs, peak, warnings },
    null,
    2,
  ),
);
console.log('Audio', lufs, 'LUFS', peak, 'dBTP', warnings);
console.log('Verified ' + runtime + ' seconds of H.264/AAC at', video.width, 'x', video.height);
