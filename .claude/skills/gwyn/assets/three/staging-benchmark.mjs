// Run after installing dependencies. To test an archived build, supply its installed
// assets/three directory. Otherwise use the preset APIs retained in the current build.
// Synthetic geometry only. See STAGING_BENCHMARK.md for method and limitations.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as T from 'three'
import { compileCameraTrack, compareShotMotion } from './src/cameraTrack.js'
import { compositionGuards, boxMetrics } from './src/composition.js'
import { castActor, gripProp, actorSample, continuityWarnings } from './src/continuity.js'

const archive = process.argv[2]
const legacy = (name) => import(archive ? pathToFileURL(resolve(archive, 'src', name)) : './src/' + name)
const { truck, crane, orbit, chain } = await legacy('cameras.js')
const { toon3d } = await legacy('toon3d.js')
const { visibleTarget, contact } = await legacy('continuity.js')
const { frameWarnings } = await legacy('rules.js')
const camera = new T.PerspectiveCamera(45, 540 / 960, 0.05, 100)
function place({ pos, at, fov, roll = 0 }) {
  camera.position.fromArray(pos)
  camera.lookAt(...at)
  camera.rotateZ(roll)
  camera.fov = fov
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
const delta = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
const flatten = (p) => [...p.pos, ...p.at, p.fov, p.roll]
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length
const round = (x) => Number(x.toFixed(6))

// Fixed 3D subject. Compute the reference rectangle directly from all transformed
// vertices. Use the same composition projection to score both fitted moves.
const block = new T.Mesh(new T.BoxGeometry(0.87, 1.74, 0.6))
block.position.set(0.06, 0.87, 0.15)
block.rotation.y = 0.47
block.updateMatrixWorld()
function vertices() {
  const a = block.geometry.attributes.position
  const rect = new T.Box2()
  for (let i = 0; i < a.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(a, i).applyMatrix4(block.matrixWorld).project(camera)
    assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1, 'Subject clipped')
    rect.expandByPoint(new T.Vector2(270 * (1 + p.x), 480 * (1 - p.y)))
  }
  return [...rect.min.toArray(), ...rect.max.toArray()]
}
let maxProjectionError = 0
function projected() {
  const [guard] = compositionGuards(camera, { subjects: [{ id: 'block', object: block }] })
  const box = guard.composition.box
  maxProjectionError = Math.max(maxProjectionError, delta(vertices(), box))
  return box
}

// Absolute frames 0..72. The analytic paths supply the fitting keys and independent
// holdout poses. The control uses a quintic ease with a stop at every key.
const beats = [0, 18, 36, 54, 72]
function truth(kind, f) {
  const u = f / 72
  const wave = 0.5 - 0.5 * Math.cos(Math.PI * u)
  const t = 4 * u,
    i = Math.floor(t),
    r = t - i
  const stop = (i + r ** 3 * (10 - 15 * r + 6 * r * r)) / 4
  const x = 1.05 * ((kind === 'stop' ? stop : wave) - 0.5)
  const pos = [x, 1.35, 5.8],
    at = [x, 0.92, 0]
  let fov = 43
  if (kind === 'crane') {
    const p = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)
    pos.splice(0, 3, 0, 1 + 2 * p, 5.35 + 0.8 * p)
    at[0] = 0
    fov = 47 - 6 * p
  }
  if (kind === 'orbit') {
    const a = -0.73 + 1.46 * wave + 0.09 * Math.sin(2 * Math.PI * u) ** 2
    pos.splice(0, 3, 5.7 * Math.sin(a), 1.8, 5.7 * Math.cos(a))
    at[0] = 0
  }
  return { pos, at, fov, roll: 0 }
}
function preset(kind, keys) {
  const az = (p) => Math.atan2(p.pos[0], p.pos[2])
  const steps = keys.slice(1).map((b, i) => {
    const a = keys[i]
    const dx = b.pos.map((x, j) => x - a.pos[j])
    const lens = { fov: b.fov, roll: b.roll }
    const move =
      kind === 'crane'
        ? crane(a, dx[1], { ...lens, back: dx[2] })
        : kind === 'orbit'
          ? orbit(a, ((az(b) - az(a)) * 180) / Math.PI, lens)
          : truck(a, dx, lens)
    return [a.frame, b.frame, move]
  })
  return chain(keys[0], steps)
}
function score(kind) {
  const keys = beats.map((frame) => ({ frame, ...truth(kind, frame) }))
  const reference = Array.from({ length: 73 }, (_, frame) => ({ frame, ...truth(kind, frame) }))
  const results = {}
  const methods = {
    preset: preset(kind, keys),
    cameraTrack: compileCameraTrack(keys),
  }
  // Repeat only the stopped move with the same key poses and an explicit stop
  // at the three internal joins. Preset chains always stop at each join.
  if (kind === 'stop')
    methods.explicitStop = compileCameraTrack(
      keys.map((key, i) => (i > 0 && i < keys.length - 1 ? { ...key, stop: true } : key)),
    )
  for (const [method, move] of Object.entries(methods)) {
    const center = [],
      iou = [],
      eye = []
    const samples = reference.map((ref) => {
      const frame = ref.frame,
        actual = move(frame)
      if (beats.includes(frame)) {
        assert.ok(delta(flatten(ref), flatten(actual)) < 1e-8, 'Fitting keys must match')
      } else {
        place(ref)
        const target = vertices()
        place(actual)
        const measure = boxMetrics(projected(), target)
        iou.push(measure.iou)
        center.push(measure.centerError)
        eye.push(delta(ref.pos, actual.pos) ** 2)
      }
      return { frame, pos: actual.pos }
    })
    results[method] = {
      withheld: center.length,
      meanIoU: mean(iou),
      meanCenterPx: mean(center),
      eyeRMSE: Math.sqrt(mean(eye)),
      speedRMSEAllIntervals: compareShotMotion(reference, samples).speedRMSE,
    }
  }
  return results
}

// The real toon3d constructor paints an unused canvas face. Stub only its drawing
// calls in Node. Geometry, materials, joint transforms and camera checks are live.
const noop = () => {}
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      clearRect: noop,
      beginPath: noop,
      ellipse: noop,
      fill: noop,
      moveTo: noop,
      quadraticCurveTo: noop,
      stroke: noop,
    }),
  }),
}
const member = { id: 'guide', type: 'toon3d', coat: '#257575' }
function trial(modern, error, angle) {
  const snapshots = [],
    physical = [],
    warnings = []
  for (const frame of [29, 30]) {
    const after = frame === 30
    const scene = new T.Scene()
    const a = after ? angle : -angle
    place({ pos: [5 * Math.sin(a), 1.55, 5 * Math.cos(a)], at: [0, 0.98, 0], fov: 48 })
    const actor = modern ? castActor({ cast: [member] }, member.id, scene) : toon3d(scene, member)
    // The original toon3d exposes its mesh tree but has no named wrist.
    const hand = actor.root.children.filter((p) => p.isGroup)[1].children[1]
    if (modern) assert.equal(hand, actor.rightHand)
    const coat = actor.root.children[0].material.color
    const fault = after ? error : 'clean'
    if (fault === 'identity') coat.set('#764626')
    actor.update({ right: 0.35 + 0.01 * frame + (fault === 'pose' ? 1 : 0), yaw: 0.04 })
    const prop = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.08))
    scene.add(prop)
    const grip = modern ? gripProp(hand, prop, { id: 'lamp' }) : null
    if (grip) grip.seek(frame)
    else {
      hand.getWorldPosition(prop.position)
      hand.getWorldQuaternion(prop.quaternion)
    }
    if (fault === 'grip') prop.position.x += 0.08
    const wrist = hand.getWorldPosition(new T.Vector3())
    const socket = prop.getWorldPosition(new T.Vector3())
    physical.push([coat.getHexString(), ...wrist.toArray(), ...socket.toArray()])
    if (modern) {
      snapshots.push(actorSample(actor, camera, frame, { shot: after ? 'B' : 'A', prop: grip }))
    } else {
      const guard = visibleTarget(camera, 'wrist', hand, 5)
      warnings.push(...frameWarnings([contact(guard, wrist, socket, 0.015)], {}, frame))
    }
  }
  if (modern) warnings.push(...continuityWarnings(snapshots))
  return { physical, flagged: warnings.some((w) => w.frame === 30 || w.name === 'wrist') }
}
const cuts = {}
for (const error of ['clean', 'identity', 'pose', 'grip']) {
  let legacyGuards = 0,
    continuity = 0
  const angles = [0.35, -0.55, 0.85, -1]
  for (const angle of angles) {
    const a = trial(false, error, angle),
      b = trial(true, error, angle)
    assert.deepEqual(a.physical, b.physical, 'Physical inputs must agree at the cut')
    legacyGuards += Number(a.flagged)
    continuity += Number(b.flagged)
  }
  cuts[error] = { trials: angles.length, legacyGuards, continuity }
}
const moves = Object.fromEntries(['truck', 'crane', 'orbit', 'stop'].map((k) => [k, score(k)]))
// Each move contributes the same number of frames and speed intervals.
function aggregate(rows) {
  return Object.fromEntries(
    ['preset', 'cameraTrack'].map((k) => {
      const samples = rows.map((row) => row[k])
      const rms = (field) => Math.sqrt(mean(samples.map((s) => s[field] ** 2)))
      return [
        k,
        {
          withheld: samples.length * samples[0].withheld,
          meanIoU: mean(samples.map((s) => s.meanIoU)),
          meanCenterPx: mean(samples.map((s) => s.meanCenterPx)),
          eyeRMSE: rms('eyeRMSE'),
          speedRMSEAllIntervals: rms('speedRMSEAllIntervals'),
        },
      ]
    }),
  )
}
assert.ok(maxProjectionError < 1e-6)
console.log(
  JSON.stringify(
    {
      baseline: archive ? 'external installation' : 'retained preset APIs',
      keys: beats,
      moves,
      continuous: aggregate([moves.truck, moves.crane, moves.orbit]),
      all: aggregate(Object.values(moves)),
      allWithExplicitStop: aggregate([
        moves.truck,
        moves.crane,
        moves.orbit,
        { ...moves.stop, cameraTrack: moves.stop.explicitStop },
      ]),
      maxCornerBoxErrorPx: maxProjectionError,
      flaggedCuts: cuts,
    },
    (key, value) => (typeof value === 'number' && key !== 'maxCornerBoxErrorPx' ? round(value) : value),
    2,
  ),
)
