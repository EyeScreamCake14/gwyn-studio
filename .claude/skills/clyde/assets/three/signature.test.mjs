// The Node hand pass and the Python verifier must fingerprint the same files, or verify.py
// rejects a complete preflight as stale. Photoreal projects keep world assets in assets/world.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, cpSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

function project(world) {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-signature-'))
  for (const f of ['index.html', 'render.mjs', 'hand-pass.mjs', 'hand_review.py']) copyFileSync(join(here, f), join(dir, f))
  mkdirSync(join(dir, 'assets'))
  copyFileSync(join(here, 'assets/timing.json'), join(dir, 'assets/timing.json'))
  // The real hand modules (hand-pass.mjs imports them), plus a nested module and a non-code file.
  cpSync(join(here, 'src'), join(dir, 'src'), { recursive: true })
  mkdirSync(join(dir, 'src/sub'), { recursive: true })
  writeFileSync(join(dir, 'src/sub/b.mjs'), 'export const b = 2\n')
  writeFileSync(join(dir, 'src/notes.txt'), 'not code\n')
  for (const [path, body] of Object.entries(world)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), body)
  }
  return dir
}
const node = (dir) =>
  execFileSync(process.execPath, ['--input-type=module', '-e', "import('./hand-pass.mjs').then((m) => process.stdout.write(m.signature()))"], { cwd: dir }).toString()
const python = (dir) =>
  execFileSync('python3', ['-c', 'import hand_review, sys; sys.stdout.write(hand_review.signature())'], { cwd: dir }).toString()

test('Node and Python signatures match without a world folder', () => {
  const dir = project({})
  try {
    assert.equal(python(dir), node(dir))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Node and Python signatures match with nested world assets', () => {
  const dir = project({
    'assets/world/hdri/sky_2k.hdr': 'sky',
    'assets/world/surfaces/asphalt/color.jpg': 'colour',
    'assets/world/surfaces/asphalt/normal.jpg': 'normal',
    'assets/world/Zeta.json': '{}',
    'assets/world/alpha.png': 'png',
  })
  try {
    const before = node(dir)
    assert.equal(python(dir), before)
    // A changed world asset must change both signatures.
    writeFileSync(join(dir, 'assets/world/alpha.png'), 'png v2')
    assert.notEqual(node(dir), before)
    assert.equal(python(dir), node(dir))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
