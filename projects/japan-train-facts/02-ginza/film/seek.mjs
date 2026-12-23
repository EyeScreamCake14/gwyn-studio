// A short regression run for a finished shot. Include a range crossing a cut and points inside any effects.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const frames = (process.argv[2] ?? '0,1,44,45,46,47,48,54').split(',').map(Number)
if (frames.length < 2 || !frames.every(Number.isFinite)) throw Error('Supply a list of at least two frames')
const tmp = mkdtempSync(join(tmpdir(), 'clyde-seek-'))
function render(order, name) {
  const dir = join(tmp, name)
  execFileSync(process.execPath, ['render.mjs', order.join(',')], {
    stdio: 'inherit',
    env: { ...process.env, CLYDE_SEEK: '1', DIR: dir },
  })
  return frames.map((f) =>
    createHash('md5')
      .update(readFileSync(join(dir, String(f).padStart(4, '0') + '.jpg')))
      .digest('hex'),
  )
}
try {
  const ref = render(
    [...frames].sort((a, b) => a - b),
    'sequence',
  )
  const seeks = render(
    [...frames.filter((_, i) => !(i % 2)), ...frames.filter((_, i) => i % 2)].reverse(),
    'seek',
  )
  for (const [i, f] of frames.entries()) if (ref[i] !== seeks[i]) throw Error('Seek differs at ' + f)
  console.log('Identical sequence and seeks:', frames.length)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
