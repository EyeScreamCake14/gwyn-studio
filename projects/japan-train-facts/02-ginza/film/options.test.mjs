import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as T from 'three'
import { whip, chain, shake } from './src/cameras.js'
import { checkOptions } from './src/options.js'
import { dissolveAlpha } from './src/rules.js'
import { gradePixels, vignette, shutterTimes } from './src/finish.js'
import { overlay } from './src/overlay.js'
import { particles } from './src/particles.js'
import { toon3d } from './src/toon3d.js'
import { rail } from './src/rail.js'
import { layout, typeface } from './src/captionStyle.js'
import { proofWarnings } from './src/proof.js'
import { lensPass } from './src/lens.js'
import { chunkWords } from './captions.mjs'
import { bedSamples, synthSamples } from './mix.mjs'

const plan = { durationInFrames: 60, scenes: [{ cut: 0 }, { cut: 30, transitionIn: 'dissolve' }] }
const check = (fields = {}, scene = {}) =>
  checkOptions({ ...plan, ...fields, scenes: [plan.scenes[0], { ...plan.scenes[1], ...scene }] })
const seek = (fn) => {
  const frames = [0, 1, 3.25, 6, 12.5, 15, 20, 27, 30, 60, 120]
  const expected = new Map(frames.map((f) => [f, structuredClone(fn(f))]))
  for (const i of [5, 7, 2, 0, 6, 9, 10, 8, 1, 4, 3]) assert.deepEqual(fn(frames[i]), expected.get(frames[i]))
}
test('A1 whip pivots at the eye and shake has a deterministic envelope', () => {
  const p = { pos: [0, 1, 4], at: [0, 1, 0], roll: 0, fov: 54 },
    o = { range: [0, 30], seed: 8, hz: 6, amp: 0.1, roll: 0.01 }
  const move = chain(p, [
    [0, 15, (q) => whip(q, 90)],
    [15, 30, (q) => whip(q, -90)],
  ])
  assert.deepEqual(move(15).pos, p.pos)
  assert.ok(Math.abs(move(15).at[0] + 4) < 1e-8)
  assert.deepEqual(shake(p, 30, o), p)
  assert.notDeepEqual(shake(p, 15, o), p)
  seek((f) => shake(move(f), f, o))
  assert.throws(() => check({}, { shake: o }), /shake/)
})
test('A2 linear outgoing weights and cut validation', () => {
  check({}, { transitionMotion: 'continue', transitionCurve: 'linear' })
  assert.equal(dissolveAlpha(0, 3, 'linear'), 0.75)
  assert.equal(dissolveAlpha(2, 3, 'linear'), 0.25)
  assert.equal(dissolveAlpha(3, 3, 'linear'), 0)
  assert.throws(() => check({}, { transitionMotion: 'run' }))
  assert.throws(() => check({}, { transitionIn: 'cut', transitionCurve: 'linear' }))
  seek((f) => dissolveAlpha(f, 15, 'linear'))
})
test('A3 vignette can be removed or recoloured', () => {
  const events = [],
    ctx = {
      createRadialGradient(...a) {
        events.push(a)
        return { addColorStop: (...v) => events.push(v) }
      },
      fillRect() {},
    }
  vignette(ctx, false)
  assert.equal(events.length, 0)
  vignette(ctx, { inner: 4, outer: 9, color: '#00112233' })
  assert.equal(events[0][2], 4)
  assert.deepEqual(events[2], [1, '#00112233'])
  assert.throws(() => check({ vignette: { inner: 9, outer: 5, color: '#000000' } }))
})
test('A4 growing glow and strip retain their full buffers when seeking', () => {
  const { root, update } = overlay(
    new T.Group(),
    [
      [0, 0, 0],
      [1, 1, 0],
      [3, 0, 0],
    ],
    { segments: 60, width: 6, color: '#ffaa22', ribbon: 0.1 },
  )
  const line = root.children[2],
    strip = root.children[3]
  assert.equal(line.material.color.getHex(), 0xffaa22)
  assert.equal(line.material.linewidth, 6)
  assert.ok(root.children.every((o) => o.userData.noAO))
  update(15)
  assert.equal(line.geometry.instanceCount, 30)
  assert.equal(strip.geometry.drawRange.count, 180)
  assert.equal(strip.geometry.attributes.arc.getX(60), 0.5)
  seek((f) => {
    update(f)
    return [line.geometry.instanceCount, strip.geometry.drawRange.count]
  })
  update(30)
  assert.equal(line.geometry.instanceCount, 60)
})
test('A6 approved web font and its licence are present', () => {
  const file = (f) => readFileSync(new URL('./assets/' + f, import.meta.url))
  assert.equal(
    createHash('sha256').update(file('montserrat-latin-800-normal.woff2')).digest('hex'),
    'ba826fb84c2e961578adf3a08b5778b87905d4443445d1d56d84f9f157d5ea4b',
  )
  assert.match(file('Montserrat-OFL.txt').toString(), /SIL OPEN FONT LICENSE/)
  assert.equal(typeface({ font: 'Montserrat 800' }), '800 38px Montserrat')
})
test('A7 cast geometry carries its own outline and refuses unverified hand actions', (t) => {
  const paint = []
  const ctx = {
    clearRect() {
      paint.length = 0
    },
    beginPath() {},
    fill() {},
    moveTo() {},
    stroke() {},
    ellipse(...args) {
      paint.push(args)
    },
    quadraticCurveTo(...args) {
      paint.push(args)
    },
  }
  const old = globalThis.document
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  const { head, update } = toon3d(new T.Group(), { outline: 0.02 })
  assert.equal(head.userData.outline, false)
  assert.ok(Math.abs(head.children[0].geometry.attributes.position.getY(0) - 0.31) < 1e-5)
  const face = (f) => {
    update({ mouth: f < 10 ? 'open' : 'smile', yaw: f * 0.02 })
    return [head.rotation.y, [...paint]]
  }
  assert.notDeepEqual(face(5)[1], face(20)[1])
  seek(face)
  for (const kind of ['point', 'grip', 'press'])
    assert.throws(
      () =>
        check({
          cast: [{ type: 'toon3d', id: 'pilot' }],
          review: [{ gesture: { kind, id: 'pilot-right' } }],
        }),
      /hand contact/,
    )
})
test('A8 grading uses normalized channels, luma and unclipped intermediate values', () => {
  const input = new Uint8ClampedArray([64, 128, 255, 255, 0, 0, 0, 128])
  const transform = () => [
    ...gradePixels(input.slice(), { saturation: 0, shadows: [0.1, 0, 0], highlights: [0, 0, -0.05] }),
  ]
  assert.deepEqual(transform(), [137, 124, 117, 255, 26, 0, 0, 128])
  assert.deepEqual(gradePixels(input.slice(), {}), input)
  seek(transform)
  assert.throws(() => check({ grade: { gamma: 0 } }))
})
test('A9 samples are centred and cannot cross a shot boundary', () => {
  const b = { samples: 2, shutter: 1 }
  assert.deepEqual(shutterTimes(20, 0, 30, b), [19.75, 20.25])
  assert.deepEqual(shutterTimes(30, 30, 60, b), [30, 30.25])
  assert.ok(shutterTimes(29.99, 0, 30, b).every((x) => x < 30))
  seek((f) => shutterTimes(f, 0, 121, b))
  assert.throws(() => check({ motionBlur: { ...b, samples: 1 } }))
})
test('A10 one mesh per emitter, exact lifetime and reversible positions', () => {
  for (const kind of ['steam', 'smoke', 'dust', 'hay', 'sparks']) {
    const { mesh, births, update } = particles(new T.Group(), { kind, count: 5, range: [3, 14], life: 20 })
    assert.ok(mesh.isInstancedMesh && births.every((x) => x >= 3 && x < 14))
    const at = (f) => {
      update(f)
      return [...mesh.geometry.attributes.opacityAt.array, ...mesh.instanceMatrix.array]
    }
    assert.equal(at(2)[0], 0)
    assert.ok(at(births[0] + 10)[0] > 0.8)
    assert.equal(at(36)[0], 0)
    seek(at)
  }
})
test('A10b particle style overrides and a moving source stay seeded', () => {
  const opt = { count: 4, range: [0, 6], life: 10, seed: 3 },
    still = particles(new T.Group(), opt),
    moving = particles(new T.Group(), { ...opt, style: { size: 1, edge: 0.2, rim: 0.5 }, from: (f) => [0, 0, -f] })
  still.update(8)
  moving.update(8)
  const a = still.mesh.instanceMatrix.array,
    b = moving.mesh.instanceMatrix.array
  for (let i = 0; i < 4; i++) {
    assert.ok(Math.abs(b[i * 16] - 5 * a[i * 16]) < 1e-5)
    assert.ok(Math.abs(b[i * 16 + 14] - (a[i * 16 + 14] - moving.births[i])) < 1e-4)
  }
  seek((f) => (moving.update(f), [...moving.mesh.instanceMatrix.array]))
  assert.throws(() => particles(new T.Group(), { style: { colour: 1 } }))
  assert.throws(() => particles(new T.Group(), { from: [0, 0, 0] }))
})
test('A11 circular profile, gauge, roll, vehicles and arc length', () => {
  const kit = rail({ gauge: 1.5, wheelRadius: 0.5 }),
    a = kit.wheelset()
  assert.equal(a.children[3].position.x - a.children[1].position.x, 1.5)
  const v = kit.wheel().attributes.position
  for (let i = 1; i < v.count; i += 10) assert.ok(Math.abs(Math.hypot(v.getY(i), v.getZ(i)) - 0.535) < 1e-5)
  const path = kit.track(new T.Group(), [
    [0, 0, 0],
    [0, 0, 3],
    [0, 0, 10],
  ])
  assert.ok(path.sleepers.isInstancedMesh)
  path.place(a, 3)
  assert.ok(Math.abs(a.position.z - 3) < 0.001)
  assert.equal(a.rotation.x, -6)
  for (const car of [kit.wagon(), kit.locomotive()])
    seek((f) => {
      path.place(car, f / 12)
      return [car.position.z, car.children[0].children[0].rotation.x]
    })
  assert.throws(() => check({ world: { rail: { gauge: 0 } } }))
})
test('A12 styled proof uses measured wrapped lines, pop and dock clearance', () => {
  const q = { text: 'A wide view', start: 0, end: 120 },
    film = {
      proof: {},
      phrases: [q],
      captionStyle: { size: 30, pop: [1.2, 1], x: 418, y: 520, maxWidth: 90 },
    }
  const at = (f) => layout({ measureText: (t) => ({ width: t.length * 12 }) }, film, q, f)
  const b = at(0)
  assert.deepEqual(b.lines, ['A wide', 'view'])
  assert.equal(b.scale, 1.2)
  assert.ok(proofWarnings(film, 0, [], b.width, b).length)
  assert.equal(at(1).scale, 1)
  seek(at)
  assert.throws(() => check({ captionStyle: { font: 'other' } }))
  // A hard drop shadow: small offsets only.
  check({ captionStyle: { shadowX: 1.5, shadowY: 1.5 } })
  assert.throws(() => check({ captionStyle: { shadowX: 20 } }))
})
test('A13 depth gather binds the eye planes and rejects toon worlds', () => {
  const dof = { focus: 5, blur: 12, max: 7 }
  for (const look of ['photoreal', 'stylized']) check({ world: { look, post: { dof } } })
  assert.throws(() => check({ world: { look: 'toon', post: { dof } } }))
  const pass = lensPass(new T.PerspectiveCamera(45, 1, 0.1, 100), 360, 640, dof)
  assert.equal(pass.uniforms.focus.value, 5)
  assert.match(pass.material.fragmentShader, /i<48/)
  assert.match(pass.material.fragmentShader, /if\(d>c\)continue/)
  pass.dispose()
})
test('A14 repeatable noise bed and seeded cues', () => {
  const at = (seed) => bedSamples(0.4, { style: 'noise', seed })
  assert.deepEqual(at(5), at(5))
  assert.notDeepEqual(at(2), at(5))
  for (const name of ['steam', 'screech', 'whistle']) {
    assert.deepEqual(synthSamples(name, 2), synthSamples(name, 2))
    assert.notDeepEqual(synthSamples(name, 1), synthSamples(name, 2))
  }
})
test('A15 short pairs respect punctuation, lead, gap and hold', () => {
  const words = ['A', 'word.', 'So,', 'it', 'goes'].map((text, i) => ({
    text,
    start: [0, 0.1, 1, 1.1, 1.2][i],
    end: [0.08, 0.2, 1.08, 1.18, 1.3][i],
  }))
  const cards = chunkWords(words, { durationInFrames: 90, lead: 2, gap: 400, hold: 3, pairs: true })
  assert.deepEqual(
    cards.map((q) => q.text),
    ['A word.', 'So,', 'it goes'],
  )
  assert.equal(cards[0].end, 9)
  assert.equal(cards[1].start, 28)
  assert.throws(() => chunkWords(words, { durationInFrames: 90, gap: -1 }))
})
