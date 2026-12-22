// Tie the full hand pass to the actual shot code and edit. No source or voice
// recordings leave the project. Partial previews cannot certify a full export.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { gestureZones } from './src/gestures.js'
export function signature() {
  const hash = createHash('sha256')
  for (const file of [
    'assets/timing.json',
    'index.html',
    'render.mjs',
    'hand-pass.mjs',
    ...(existsSync('assets/world')
      ? readdirSync('assets/world', { recursive: true })
          .map((p) => 'assets/world/' + p)
          .filter((p) => statSync(p).isFile())
          .sort()
      : []),
    ...readdirSync('src', { recursive: true })
      .filter((p) => /\.m?js$/.test(p))
      .sort()
      .map((p) => 'src/' + p),
  ]) {
    hash.update(file).update(readFileSync(file))
  }
  return hash.digest('hex')
}
export function evidence(signature, width, bytes) {
  return { signature, width, sha256: createHash('sha256').update(bytes).digest('hex') }
}
export function validImage(path, signature, width) {
  try {
    const rec = JSON.parse(readFileSync(path + '.hand.json'))
    return (
      rec.signature === signature &&
      (!width || width === rec.width) &&
      rec.sha256 === evidence(signature, width, readFileSync(path)).sha256
    )
  } catch {
    return false
  }
}
export function verifyPass(plan, dir) {
  const zones = gestureZones(plan)
  if (!zones.length) return
  const file = 'review/preflight/hands.json'
  if (!existsSync(file)) throw Error('Run npm run preflight on the complete gesture sequence')
  const report = JSON.parse(readFileSync(file))
  const sign = signature()
  if (
    report.signature !== sign ||
    report.frames !== plan.durationInFrames ||
    report.failures ||
    report.samples.length !== zones.reduce((n, z) => n + z.end - z.start, 0)
  )
    throw Error('Hand checks incomplete, stale or failed. Fix and run npm run preflight again.')
  if (dir !== undefined) {
    const checked = new Set()
    for (const z of zones)
      for (let f = z.start; f < z.end; f++) {
        if (checked.has(f)) continue
        const path = dir + '/' + String(f).padStart(4, '0') + '.jpg'
        if (!validImage(path, sign)) throw Error('Missing or stale gesture frame. Render again — ' + path)
        checked.add(f)
      }
  }
}
