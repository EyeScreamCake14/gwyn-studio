import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { signature } from './hand-pass.mjs'

// verify.py trusts the hand evidence only when hand_review.py computes the same signature as hand-pass.mjs.
// A Step 4 world under assets/world must be signed by both, or every factual film fails verification.
const here = dirname(fileURLToPath(import.meta.url))
const python = spawnSync('python3', ['-c', 'import PIL'], { encoding: 'utf8' }).status === 0
function project(world) {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-sign-'))
  for (const f of ['index.html', 'render.mjs', 'hand-pass.mjs']) cpSync(join(here, f), join(dir, f))
  cpSync(join(here, 'src'), join(dir, 'src'), { recursive: true })
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'assets/timing.json'), '{"title":"t"}\n')
  for (const [name, body] of Object.entries(world)) {
    mkdirSync(dirname(join(dir, 'assets/world', name)), { recursive: true })
    writeFileSync(join(dir, 'assets/world', name), body)
  }
  return dir
}
function both(dir) {
  const cwd = process.cwd()
  process.chdir(dir)
  try {
    const js = signature()
    const r = spawnSync('python3', ['-c', 'import sys; sys.path.insert(0, sys.argv[1]); import hand_review; print(hand_review.signature())', here], { cwd: dir, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    return { js, py: r.stdout.trim() }
  } finally {
    process.chdir(cwd)
  }
}
test('hand_review.py and hand-pass.mjs sign the same files, with and without a Step 4 world', { skip: !python && 'python3 with Pillow is not installed' }, () => {
  const plain = project({})
  const world = project({ 'sky/sky.hdr': 'a', 'stone/diff.jpg': 'b', 'stone/nor.jpg': 'c', 'model.gltf': 'd' })
  const edited = project({ 'sky/sky.hdr': 'a', 'stone/diff.jpg': 'B', 'stone/nor.jpg': 'c', 'model.gltf': 'd' })
  try {
    assert.ok(!existsSync(join(plain, 'assets/world')))
    const a = both(plain), b = both(world), c = both(edited)
    assert.equal(a.py, a.js)
    assert.equal(b.py, b.js)
    assert.equal(c.py, c.js)
    assert.notEqual(b.js, a.js)
    assert.notEqual(c.js, b.js)
  } finally {
    for (const d of [plain, world, edited]) rmSync(d, { recursive: true, force: true })
  }
})
