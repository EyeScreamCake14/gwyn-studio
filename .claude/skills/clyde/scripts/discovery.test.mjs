import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

function linkedSkill(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-discovery-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const link = join(dir, 'clyde')
  symlinkSync(fileURLToPath(new URL('../', import.meta.url)), link, 'junction')
  return { dir, script: (name) => join(link, 'scripts', name + '.mjs') }
}

test('Step 1 creates a Japan facts board through the Codex skill link', (t) => {
  const { dir, script } = linkedSkill(t)
  const file = join(dir, 'board.json')
  execFileSync(process.execPath, [script('facts'), 'init', file])
  const board = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(board.focus, 'japan')
  assert.equal(board.ideas.length, 10)
  assert.equal(board.duration, 'per-story')
  assert.ok(board.ideas.every((row) => row.duration === null && row.timingReason === ''))
})

test('Missing arguments on linked commands cannot silently succeed', (t) => {
  const { script } = linkedSkill(t)
  for (const name of ['camfit', 'world', 'check-prompts', 'check-references', 'check-narration', 'step8']) {
    const result = spawnSync(process.execPath, [script(name)], { encoding: 'utf8' })
    assert.equal(result.status, 1, name)
    assert.doesNotMatch(result.stderr, /ERR_MODULE_NOT_FOUND|SyntaxError/)
  }
})
