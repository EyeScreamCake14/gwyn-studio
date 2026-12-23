import test from 'node:test'
import assert from 'node:assert/strict'
import { dockScene, layout } from './src/captionStyle.js'
import { captionBox } from './src/staging.js'

// A 3D shot, a map docked at 540 that dissolves in over 8 frames (centre 104) and a 3D shot after a 5-frame
// dissolve (centre 202).
const film = {
  proof: {},
  captionStyle: { x: 270, y: 650, maxWidth: 320 },
  scenes: [
    { shot: 'a', cut: 0 },
    { shot: 'map', cut: 100, transitionIn: 'dissolve', transitionFrames: 8, captionY: 540 },
    { shot: 'b', cut: 200, transitionIn: 'dissolve', transitionFrames: 5 },
  ],
  phrases: [
    { start: 98, end: 110, text: 'So' },
    { start: 195, end: 205, text: 'went' },
    { start: 205, end: 210, text: 'up', y: 300 },
  ],
}
const ctx = { measureText: (t) => ({ width: t.length * 20 }), font: '' }

test('the caption dock follows the shot under each frame and switches at the dissolve centre', () => {
  assert.equal(dockScene(film, 99).shot, 'a')
  assert.equal(dockScene(film, 103).shot, 'a')
  assert.equal(dockScene(film, 104).shot, 'map')
  assert.equal(dockScene(film, 201).shot, 'map')
  assert.equal(dockScene(film, 202).shot, 'b')
  const y = (f) => layout(ctx, film, film.phrases.find((p) => f >= p.start && f < p.end), f).y
  // One card straddles the cut into the map and moves with the dock; so does the one leaving it.
  assert.deepEqual([98, 103, 104, 109].map(y), [650, 650, 540, 540])
  assert.deepEqual([195, 201, 202, 204].map(y), [540, 540, 650, 650])
  // A card's own dock still wins.
  assert.equal(y(206), 300)
})

test('the caption review box uses the same per-frame dock as the drawn caption', () => {
  for (const f of [98, 103, 104, 201, 202]) {
    const q = film.phrases.find((p) => f >= p.start && f < p.end)
    assert.equal(captionBox(ctx, film, film.scenes[0], f).y, layout(ctx, film, q, f).y)
  }
})
