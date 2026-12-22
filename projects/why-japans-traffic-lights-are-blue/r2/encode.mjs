import './check.mjs'
import { verifyPass } from './hand-pass.mjs'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const cfg = JSON.parse(readFileSync('assets/timing.json')),
  dir = process.env.DIR || 'out'
verifyPass(cfg, dir)
const [name = 'film.mp4', mode = 'master'] = process.argv.slice(2)
if (!['master', 'mobile'].includes(mode)) throw Error('Choose master or mobile')
for (let i = 0; i < cfg.durationInFrames; i++) {
  let p = dir + '/' + String(i).padStart(4, '0') + '.jpg'
  if (!existsSync(p) || !statSync(p).size) throw Error('Missing ' + p)
}
for (let file of readdirSync(dir).filter((n) => /^framing-.*\.json$/.test(n))) {
  if (JSON.parse(readFileSync(dir + '/' + file)).length)
    throw Error('Resolve ' + file + ' and rerender into a clean directory')
}
const sound = 'assets/sound.m4a'
const info = JSON.parse(
  execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', sound]),
).streams.find((s) => s.codec_type === 'audio')
if (
  !info ||
  info.codec_name !== 'aac' ||
  !(Math.abs(+info.duration - cfg.durationInFrames / 30) < 1 / 30 + 0.002)
)
  throw Error('Keep the whole mix. Match the plan and the AAC audio length to within one frame.')
// Mobile: constrained quality, capped at 1.6 Mbit/s, so a simple film is never larger than its master (r1 finding A7).
const rate = mode === 'mobile' ? ['-crf', '23', '-maxrate', '1600k', '-bufsize', '3200k'] : ['-crf', '16']
execFileSync(
  'ffmpeg',
  [
    '-nostdin',
    '-v',
    'error',
    '-xerror',
    '-n',
    '-framerate',
    '30',
    '-i',
    dir + '/%04d.jpg',
    '-i',
    sound,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-vf',
    'scale=iw:ih:in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    ...rate,
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:a',
    'copy',
    '-metadata',
    'title=' + cfg.title,
    '-movflags',
    '+faststart',
    name,
  ],
  { stdio: 'inherit' },
)
