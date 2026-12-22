import test from 'node:test'
import assert from 'node:assert/strict'
import { checkReferences } from './check-references.mjs'
const timing = { scenes: [{ shot: 'locator' }, { shot: 'hero' }] }
function fixture() {
  const item = {
    subject: 'Example',
    period: '1989',
    asset: 'key',
    sources: ['source'],
    rights: 'original',
    details: 'details',
    verification: 'reviewed',
  }
  return {
    maps: [{ ...item, id: 'map', shots: ['locator'], intro: 'locator', anchors: [[132, 35]] }],
    models: [{ ...item, id: 'model', method: 'reconstructed', shots: ['hero'] }],
  }
}
test('accepts a sourced locator and a distinct model', () =>
  assert.equal(checkReferences(fixture(), timing), 2))
for (const [name, change] of [
  ['reversed coordinates', (f) => (f.maps[0].anchors = [[35, 132]])],
  ['missing locator', (f) => (f.maps[0].intro = 'hero')],
  ['missing evidence', (f) => (f.models[0].sources = [])],
  ['unknown shot', (f) => (f.models[0].shots = ['unknown'])],
  ['duplicate identity', (f) => (f.models[0].id = 'map')],
  ['undocumented method', (f) => delete f.models[0].method],
])
  test('rejects ' + name, () => {
    const f = fixture()
    change(f)
    assert.throws(() => checkReferences(f, timing))
  })

test('Versioned scene references expose a retired train ID or missed comparison shot', () => {
  const record = fixture(),
    p = structuredClone(timing)
  p.scenes[1].referenceIds = ['model']
  checkReferences(record, p)
  p.scenes[1].referenceIds = ['retired']
  assert.throws(() => checkReferences(record, p), /mismatch/)
  p.scenes[1].referenceIds = []
  assert.throws(() => checkReferences(record, p), /mismatch/)
})
test('Check the first map introduction against scene order', () => {
  const record = fixture(),
    p = structuredClone(timing)
  p.scenes[1].referenceIds = ['map', 'model']
  record.maps[0].shots.push('hero')
  record.maps[0].intro = 'hero'
  assert.throws(() => checkReferences(record, p), /introduction order/)
})
