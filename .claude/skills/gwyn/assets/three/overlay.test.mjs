// Drawn overlays (cards, badges, map insets) must not cover the caption, a guarded subject or each other.
import test from 'node:test'
import assert from 'node:assert/strict'
import { overlayWarnings, captionBox, frameWarnings } from './src/rules.js'
import { proofWarnings } from './src/proof.js'

const plan = {
  scenes: [
    { id: 'a', cut: 0 },
    { id: 'b', cut: 10, captionY: 150 },
  ],
  phrases: [
    { text: 'Leo has just landed', start: 0, end: 10 },
    { text: 'the law itself changed', start: 10, end: 20 },
  ],
}
const card = (x, y, w = 150, h = 120, more = {}) => ({ name: 'card', overlay: true, x, y, w, h, ...more })
const head = { name: 'leo', x: 270, y: 560, z: 0.5, r: 40 }

test('caption box follows the scene caption height', () => {
  assert.equal(captionBox(plan, 0, 300).y, 695)
  assert.equal(captionBox(plan, 12, 300).y, 150)
  assert.equal(captionBox(plan, 30, 300), null)
  assert.equal(captionBox({ ...plan, captions: false }, 0, 300), null)
  assert.ok(captionBox(plan, 0, 900).half <= 479 / 2 + 8)
})

test('an overlay on the caption band is reported', () => {
  const w = overlayWarnings([head, card(270, 690)], plan, 0, 300)
  assert.equal(w.length, 1)
  assert.match(w[0].reason, /caption/)
  // The 1947 badge case: the caption moves up to y 150 in this scene.
  assert.match(overlayWarnings([head, card(270, 140, 160, 60)], plan, 12, 300)[0].reason, /caption/)
  assert.deepEqual(overlayWarnings([head, card(270, 78, 160, 60)], plan, 12, 300), [])
})

test('an overlay on a guarded subject is reported unless allowed', () => {
  const w = overlayWarnings([head, card(280, 520)], plan, 30, 0)
  assert.equal(w.length, 1)
  assert.match(w[0].reason, /covers leo/)
  assert.deepEqual(overlayWarnings([head, card(280, 520, 150, 120, { allow: ['leo'] })], plan, 30, 0), [])
  assert.deepEqual(overlayWarnings([head, card(270, 300)], plan, 30, 0), [])
})

test('overlapping overlays and overlays outside the frame are reported', () => {
  const two = overlayWarnings([head, card(150, 260), { ...card(250, 250), name: 'card2' }], plan, 30, 0)
  assert.equal(two.length, 1)
  assert.match(two[0].reason, /overlaps card/)
  assert.match(overlayWarnings([head, card(20, 300)], plan, 30, 0)[0].reason, /frame/)
  for (const bad of [card(NaN, 300), card(200, 300, 0), card(200, 300, 100, -4)])
    assert.match(overlayWarnings([head, bad], plan, 30, 0)[0].reason, /size or position/)
})

test('overlays are not treated as framing subjects', () => {
  // An overlay has no depth or radius; framing and gesture checks must skip it.
  assert.deepEqual(frameWarnings([head, card(270, 300)], plan, 30), [])
  // Only overlays: the shot still needs a subject guard.
  assert.match(frameWarnings([card(270, 300)], plan, 30)[0].name, /No subject guard/)
  // The proof caption check leaves overlays to the overlay check.
  const proof = { proof: {}, phrases: [{ text: 'x', start: 0, end: 5 }] }
  assert.deepEqual(proofWarnings(proof, 1, [card(239, 636)], 100), [])
})

test('a laid-out caption box from the renderer replaces the computed one', () => {
  // A styled caption moved to the top of the frame: the card at the default caption height is clear of it.
  const styled = { x: 270, y: 200, half: 150, height: 40 }
  const low = card(270, 695)
  assert.ok(overlayWarnings([low], plan, 0, 300).some((w) => w.reason === 'overlay covers the caption'))
  assert.ok(!overlayWarnings([low], plan, 0, 300, styled).some((w) => w.reason === 'overlay covers the caption'))
  assert.ok(overlayWarnings([card(270, 210)], plan, 0, 300, styled).some((w) => w.reason === 'overlay covers the caption'))
})
