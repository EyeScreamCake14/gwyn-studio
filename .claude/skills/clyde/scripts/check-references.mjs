#!/usr/bin/env node
// Optional production-side manifest. Never mutates story, voice or timeline.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
export function checkReferences(record, timing) {
  const shots = new Set(timing.scenes.map((s) => s.shot))
  const ids = new Set()
  for (const kind of ['maps', 'models']) {
    assert(Array.isArray(record[kind]), 'Supply arrays for maps and models')
    for (const row of record[kind]) {
      for (const key of ['id', 'subject', 'period', 'asset', 'rights', 'details', 'verification']) {
        assert(typeof row[key] === 'string' && row[key].trim(), kind + ' missing ' + key)
      }
      assert(!ids.has(row.id), 'Duplicate reference ID ' + row.id)
      ids.add(row.id)
      for (const key of ['sources', 'shots']) {
        assert(
          Array.isArray(row[key]) &&
            row[key].length &&
            row[key].every((v) => typeof v === 'string' && v.trim()),
          row.id + ' missing ' + key,
        )
      }
      for (const shot of row.shots) assert(shots.has(shot), 'Unknown shot ' + shot)
      if (kind === 'maps') {
        assert(row.shots.includes(row.intro), row.id + ' needs its introduction shot')
        assert(Array.isArray(row.anchors) && row.anchors.length, row.id + ' needs map anchors')
        for (const xy of row.anchors)
          assert(
            Array.isArray(xy) &&
              xy.length === 2 &&
              xy.every(Number.isFinite) &&
              Math.abs(xy[0]) <= 180 &&
              Math.abs(xy[1]) <= 90,
            'Check longitude and latitude',
          )
      } else {
        assert(['imported', 'reconstructed', 'schematic'].includes(row.method), 'Describe model method')
      }
    }
  }
  const records = [...record.maps, ...record.models]
  for (const scene of timing.scenes) {
    if (scene.referenceIds === undefined) continue
    const expected = records.filter((item) => item.shots.includes(scene.shot)).map((item) => item.id)
    assert(Array.isArray(scene.referenceIds), 'Expected reference ID list')
    assert.deepEqual([...scene.referenceIds].sort(), expected.sort(), 'Reference mismatch in ' + scene.shot)
  }
  for (const item of record.maps) {
    if (timing.scenes.some((s) => s.referenceIds !== undefined && item.shots.includes(s.shot))) {
      assert.equal(
        timing.scenes.find((s) => item.shots.includes(s.shot)).shot,
        item.intro,
        'Check map introduction order',
      )
    }
  }
  assert(ids.size, 'Empty reference list')
  return ids.size
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [refs, timing] = process.argv.slice(2)
  assert(refs && timing, 'Usage: node check-references.mjs REFERENCES.json TIMING.json')
  const load = (file) => JSON.parse(readFileSync(file, 'utf8'))
  console.log(
    checkReferences(load(refs), load(timing)),
    'reference records checked. Verify actual sources and images separately.',
  )
}
