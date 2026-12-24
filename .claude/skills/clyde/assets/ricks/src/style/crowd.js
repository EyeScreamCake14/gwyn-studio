// Everyone and everything the two rivals call in: guards, their hats, bread, crumbs and chalk.
import * as T from 'three'
import { LIGHT, LINE, RIG } from './styleTokens.js'
import { drawFigure, stroke, shade3 } from './characterRig.js'
import { paint, canvasTexture, figureEdge } from './toonOutlineShader.js'
import { solid } from './environmentLayers.js'

// ---- the guards: one painted sheet of poses per army, shared by every guard in it ----
const U = 150, CW = 3.6, CH = 4.7, FOOT = 0.35, COLS = 6 // px per head, one cell in heads, ground line above its lower edge
const TONE = { [-1]: { torso: ['plumLit', 'plum', 'plumShade'], hat: 'plumCoat', belt: 'cream' }, 1: { torso: ['amberLit', 'amber', 'amberShade'], hat: 'silver', belt: 'navy' } }
// A cooking pot for the Warden's men, a wide felt hat for the Captain's. Open, either holds a lunch.
function helmetShape(c, P, side, { ears = [-1, 1], open = false } = {}) {
  const [lit, mid, dark] = ['Lit', '', 'Shade'].map((k) => P[TONE[side].hat + k]), w = side > 0 ? 0.42 : 0.37, y = side > 0 ? 0.4 : 0.42,
    piece = (path, x) => { c.beginPath(); path(); c.closePath(); c.fillStyle = shade3(c, -x, x, lit, mid, dark); c.fill(); stroke(c, P.ink) }
  if (side > 0) {
    c.beginPath() // ears to carry it by; the one behind a fork is left out, it reads as part of the fork
    for (const s of ears) { c.moveTo(s * 0.4, 0.6); c.quadraticCurveTo(s * 0.6, 0.62, s * 0.58, 0.52); c.quadraticCurveTo(s * 0.56, 0.45, s * 0.4, 0.47) }
    stroke(c, P.ink, 0.085)
    stroke(c, mid, 0.036)
    piece(() => { c.moveTo(-0.45, 0.24); c.lineTo(-0.41, 0.68); c.quadraticCurveTo(-0.4, 0.77, -0.3, 0.775); c.quadraticCurveTo(0, 0.8, 0.3, 0.775); c.quadraticCurveTo(0.4, 0.77, 0.41, 0.68); c.lineTo(0.45, 0.24); c.quadraticCurveTo(0, 0.33, -0.45, 0.24) }, 0.46)
  } else {
    if (!open) { // a small feather behind the band
      c.beginPath()
      c.moveTo(-0.26, 0.45)
      for (const q of [[-0.34, 0.54, -0.34, 0.64], [-0.37, 0.74, -0.47, 0.77], [-0.55, 0.78, -0.59, 0.71], [-0.54, 0.66, -0.52, 0.61], [-0.47, 0.51, -0.34, 0.42]]) c.quadraticCurveTo(...q)
      c.fillStyle = P.cream
      c.fill()
      stroke(c, P.ink, 0.026)
    }
    piece(() => { c.moveTo(-0.37, 0.34); c.bezierCurveTo(-0.39, 0.6, -0.27, 0.72, 0, 0.72); c.bezierCurveTo(0.27, 0.72, 0.39, 0.6, 0.37, 0.34) }, 0.46)
  }
  c.beginPath()
  c.moveTo(-w, y)
  c.quadraticCurveTo(0, y + 0.09, w, y)
  stroke(c, P.ink, 0.135)
  stroke(c, P[side > 0 ? 'amber' : 'plumLit'], 0.085)
  if (open) for (const [rx, ry, color] of side > 0 ? [[0.45, 0.13, P.silverLit], [0.36, 0.085, P.silverShade]] : [[0.64, 0.17, P.cream], [0.37, 0.1, P.plumCoatShade]]) { // its mouth: pale rim, dark hollow
    c.beginPath()
    c.ellipse(0, side > 0 ? 0.26 : 0.3, rx, ry, 0, 0, 7)
    c.fillStyle = color
    c.fill()
    stroke(c, P.ink, 0.024)
  }
  if (side > 0 || open) return
  const edge = () => { c.moveTo(-0.64, 0.45); c.bezierCurveTo(-0.52, 0.2, -0.2, 0.25, 0, 0.26); c.bezierCurveTo(0.2, 0.25, 0.52, 0.2, 0.64, 0.45) }
  piece(() => { edge(); c.bezierCurveTo(0.44, 0.34, 0.2, 0.37, 0, 0.38); c.bezierCurveTo(-0.2, 0.37, -0.44, 0.34, -0.64, 0.45) }, 0.64)
  c.beginPath() // its brim is bound in cream
  edge()
  stroke(c, P.ink, 0.08)
  stroke(c, P.cream, 0.036)
}
// A toasting fork: brass collar, a neck that opens into a U, three blunt tines. The whole head is 0.8 long.
function drawnFork(c, P, [x, y], angle, below, above) {
  c.save()
  c.translate(x, y)
  c.rotate(-angle)
  for (const [col, w] of [[P.ink, 0.11], [P.shaft, 0.062]]) { c.beginPath(); c.moveTo(0, -below); c.lineTo(0, above); stroke(c, col, w) }
  const root = above + 0.33, top = above + 0.82, half = [[0.21, root], [0.21, top - 0.05], [0.17, top], [0.13, top - 0.05], [0.13, root], [0.085, root - 0.045], [0.04, root], [0.04, top - 0.05]]
  c.beginPath()
  c.moveTo(-0.04, above)
  c.bezierCurveTo(-0.05, above + 0.15, -0.21, above + 0.1, -0.21, root)
  for (const [u, v] of [...half.map(([u, v]) => [-u, v]), [0, top], ...half.toReversed()]) c.lineTo(u, v)
  c.bezierCurveTo(0.21, above + 0.1, 0.05, above + 0.15, 0.04, above)
  c.closePath()
  c.fillStyle = shade3(c, -0.2, 0.24, P.silverLit, '#d3d9e4', P.silver)
  c.fill()
  stroke(c, P.ink, 0.028)
  for (const [col, w] of [[P.ink, 0.15], [P.goldLit, 0.095]]) { c.beginPath(); c.moveTo(0, above - 0.04); c.lineTo(0, above + 0.04); stroke(c, col, w) }
  c.restore()
}
const bread = (c, P, x, y, s = 1) => {
  c.beginPath()
  c.ellipse(x, y, 0.2 * s, 0.13 * s, 0.25, 0, 7)
  c.fillStyle = '#e2a653'
  c.fill()
  stroke(c, P.ink, 0.026)
  for (const k of [-0.07, 0.04]) { c.beginPath(); c.moveTo(x + k * s, y + 0.07 * s); c.lineTo(x + (k + 0.05) * s, y - 0.04 * s); stroke(c, '#fff0c8', 0.026) }
}
const bowl = (c, P, side, x, y, turn = 0) => { // the same hat, upside down; half a turn more lifts it off the right way up
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.scale(-0.8, -0.8)
  c.translate(0, -0.3)
  helmetShape(c, P, side, { open: Math.abs(turn) < 3 })
  c.restore()
}
// d is +1 when the guard faces right. Hands are given for a guard facing right and mirrored for the other army.
// fork: [hand, angle, shaft above the hand]. Its tines must stay on the cell, 1.8 to each side and 4.35 up.
const POSES = {
  run1: { face: 'angry_scowl', lean: 9, feet: [[-0.42, 0.14], [0.4, 0]], fork: [[0.52, 1.75], 0.17] },
  run2: { face: 'angry_scowl', lean: 9, feet: [[0.34, 0.1], [-0.3, 0]], fork: [[0.52, 1.8], 0.13] },
  stand: { face: 'neutral', look: 1, fork: [[0.5, 1.8], 0.03] },
  bite: { face: 'happy_squint', mouth: 'o', look: 0.4, fork: [[0.5, 1.8], 0.03], back: [-0.12, 2.42], bread: [-0.02, 2.5] },
  chew: { face: 'happy_squint', mouth: 'smirk', look: 0.4, fork: [[0.5, 1.8], 0.03], back: [-0.42, 1.9], bread: [-0.42, 2.02] },
  shock: { face: 'wide_eyed_shock', look: 0.9, fork: [[0.55, 2.1], -0.08], back: [-0.55, 2.35] },
  charge: { face: 'angry_scowl', look: 1, lean: 8, feet: [[-0.4, 0], [0.34, 0]], fork: [[0.3, 1.85], 0.32, 1.4], back: [0.12, 1.45] },
  brake: { face: 'wide_eyed_shock', look: 1, lean: -13, feet: [[0.1, 0], [0.5, 0.06]], fork: [[0.35, 1.9], 0.2], back: [-0.7, 2.1] },
  fall: { face: 'wide_eyed_shock', look: 0, feet: [[-0.34, 0.2], [0.36, 0.3]], front: [0.72, 2.6], back: [-0.72, 2.6] },
  huh: { face: 'wide_eyed_shock', mouth: 'o', look: 1, fork: [[0.5, 1.8], 0.03] },
  lay: { face: 'happy_squint', look: 0.3, fork: [[0.4, 1.38], 1.15, 0.5] },
  doff: { face: 'happy_squint', bare: true, look: 0.2, front: [0.46, 3.3], bowl: [0.05, 3.34, Math.PI] },
  don: { face: 'wide_eyed_shock', bare: true, look: 0.6, front: [0.46, 3.3], bowl: [0.05, 3.34, Math.PI] },
  lunch1: { face: 'happy_squint', mouth: 'o', bare: true, look: 0.3, front: [0.08, 2.4], bread: [0.04, 2.48], back: [-0.3, 1.78], bowl: [-0.2, 1.86] },
  lunch2: { face: 'happy_squint', mouth: 'smirk', bare: true, look: 0.3, front: [0.3, 1.8], bread: [0.32, 1.92], back: [-0.3, 1.78], bowl: [-0.2, 1.86] },
  tip: { face: 'happy_squint', bare: true, look: 0, lean: 5, front: [0.5, 2.12], back: [0.3, 1.8], bowl: [0.64, 1.94, 2.2] },
  gulp: { face: 'wide_eyed_shock', mouth: 'line', bare: true, look: 1, front: [0.3, 1.8], bread: [0.32, 1.92], back: [-0.3, 1.78], bowl: [-0.2, 1.86] },
  drop: { face: 'nervous_grimace', sweat: false, look: 0.6, fork: [[0.4, 1.38], 1.15, 0.5] },
  sorry: { face: 'nervous_grimace', sweat: false, look: -0.6, front: [0.1, 1.45], back: [-0.06, 1.42] },
  walk1: { face: 'neutral', mouth: 'frown', look: 0.7, feet: [[-0.34, 0.1], [0.3, 0]], front: [0.42, 1.4], back: [-0.42, 1.45] },
  walk2: { face: 'neutral', mouth: 'frown', look: 0.7, feet: [[0.26, 0.08], [-0.26, 0]], front: [0.3, 1.45], back: [-0.3, 1.4] },
}
const NAMES = Object.keys(POSES)
function guardSheet(P, side) {
  const d = -side, w = CW * U, h = CH * U, rows = Math.ceil(NAMES.length / COLS), cell = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  return canvasTexture(w * COLS, h * rows, (sheet) => NAMES.forEach((name, i) => {
    const p = POSES[name], raw = cell(), out = cell(), c = raw.getContext('2d'), m = ([x, y]) => [d * x, y],
      who = { seed: 6 + side * 2 + (i % 3), facing: d, torso: (Q) => TONE[side].torso.map((k) => Q[k]), hat: p.bare ? tuft : (k, Q) => helmetShape(k, Q, side, { ears: p.fork ? [side] : [-1, 1] }), front: belt(P[TONE[side].belt]) },
      hand = p.front ?? p.fork?.[0]
    c.translate(w / 2, (CH - FOOT) * U)
    c.scale(U, -U)
    if (p.fork) { // it leans with the arm that holds it
      c.save()
      c.rotate(-(d * (p.lean ?? 0) * Math.PI) / 180)
      drawnFork(c, P, m(p.fork[0]), d * p.fork[1], p.fork[0][1] - 0.05, p.fork[2] ?? 1.3)
      c.restore()
    }
    drawFigure(c, who, { face: p.face, mouth: p.mouth, look: [d * (p.look ?? 0), 0.05], lean: d * (p.lean ?? 0), feet: p.feet?.map(m),
      front: hand && { target: m(hand), bend: d }, back: { target: m(p.back ?? [-0.27, 1.45]), bend: -d }, sweat: p.sweat }, P)
    if (hand) { // the near arm goes over the body, as it does on the rivals
      c.save()
      c.rotate(-(d * (p.lean ?? 0) * Math.PI) / 180)
      const s = [d * 0.24, RIG.torso.top - 0.16], t = m(hand)
      c.beginPath()
      c.moveTo(...s)
      c.quadraticCurveTo((s[0] + t[0]) / 2 + d * 0.24, (s[1] + t[1]) / 2 - 0.26, ...t)
      stroke(c, P.limb, LINE.arm)
      c.beginPath()
      c.arc(...t, RIG.hand, 0, 7)
      c.fillStyle = P.limb
      c.fill()
      c.restore()
    }
    if (p.bowl) bowl(c, P, side, d * p.bowl[0], p.bowl[1], d * -(p.bowl[2] ?? 0))
    if (p.bread) bread(c, P, d * p.bread[0], p.bread[1])
    figureEdge(raw, out, U, P)
    sheet.drawImage(out, (i % COLS) * w, Math.floor(i / COLS) * h)
  }))
}
const belt = (color) => (c, P) => {
  c.beginPath()
  c.moveTo(-0.4, 1.62)
  c.quadraticCurveTo(0, 1.55, 0.4, 1.62)
  stroke(c, P.ink, 0.12)
  stroke(c, color, 0.085)
}
function tuft(c, P) {
  for (const x of [-0.07, 0, 0.07]) { c.beginPath(); c.moveTo(x * 0.6, 0.46); c.quadraticCurveTo(x, 0.56, x * 2.2, 0.6); stroke(c, P.limb, 0.034) }
}
// side is -1 for the plum army and 1 for the marigold one. set() stands guard i on the deck; tilt is in radians.
export function createArmy(scene, P, side, n) {
  const map = guardSheet(P, side), rows = Math.ceil(NAMES.length / COLS), px = 0.5 / (CW * U * COLS),
    shapes = Object.fromEntries(NAMES.map((name, i) => {
      const g = new T.PlaneGeometry(CW, CH).translate(0, CH / 2 - FOOT, 0), uv = g.attributes.uv, u = i % COLS, v = rows - 1 - Math.floor(i / COLS)
      for (let k = 0; k < 4; k++) uv.setXY(k, (u + uv.getX(k)) / COLS + (uv.getX(k) ? -px : px), (v + uv.getY(k)) / rows)
      return [name, g]
    })),
    skin = new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.05, side: T.DoubleSide, toneMapped: false }),
    dark = new T.MeshBasicMaterial({ map, alphaTest: 0.5, side: T.DoubleSide, colorWrite: false, depthWrite: false })
  return Array.from({ length: n }, () => {
    const group = new T.Group(), card = new T.Mesh(shapes.stand, skin), caster = new T.Mesh(shapes.stand, dark)
    caster.castShadow = true
    caster.rotation.y = T.MathUtils.degToRad(LIGHT.sun.shadowAzimuth)
    card.userData.outline = caster.userData.outline = false
    group.add(card, caster)
    group.visible = false
    scene.add(group)
    return {
      hide() { group.visible = false },
      set({ x, y = 0, z, pose = 'stand', tilt = 0, flip = false, scale = 0.86, squash = 1 }) {
        group.visible = true
        group.position.set(x, y, z)
        group.rotation.z = tilt
        group.scale.set((flip ? -1 : 1) * scale * (2 - squash), scale * squash, scale)
        card.geometry = caster.geometry = shapes[pose]
      },
    }
  })
}

// ---- small props ----
// A battered hat, open side up, standing on its crown.
export function helmetPot(P, side) {
  const g = new T.Group(), [felt, trim] = side < 0 ? ['plumCoat', 'plum'] : ['silver', 'amber'], tone = (k) => paint({ lit: P[k + 'Lit'] ?? P[k], mid: P[k], shade: P[k + 'Shade'] }),
    ring = (r, thick, y, k) => solid(g, new T.TorusGeometry(r, thick, 8, 36).rotateX(Math.PI / 2), tone(k), P, { at: [0, y, 0], crease: false }),
    prof = (side < 0 ? [[0.001, 0], [0.15, 0.015], [0.26, 0.08], [0.3, 0.2], [0.305, 0.3], [0.35, 0.295], [0.385, 0.325], [0.385, 0.345], [0.35, 0.315], [0.28, 0.325], [0.27, 0.2], [0.23, 0.1], [0.14, 0.04], [0.001, 0.025]]
      : [[0.001, 0], [0.2, 0], [0.26, 0.03], [0.28, 0.1], [0.3, 0.36], [0.27, 0.36], [0.25, 0.1], [0.2, 0.035], [0.001, 0.03]]).map((p) => new T.Vector2(...p))
  const dome = new T.LatheGeometry(prof, 30), p = dome.attributes.position
  if (side > 0) for (let i = 0; i < p.count; i++) { // two dents in the tin
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    for (const [dx, dy, dz, r, k] of [[0.18, 0.14, 0.2, 0.16, 0.07], [-0.22, 0.17, 0.14, 0.12, 0.05]]) {
      const q = Math.max(0, 1 - Math.hypot(x - dx, y - dy, z - dz) / r) * k
      p.setX(i, p.getX(i) - Math.sign(dx) * q)
      p.setZ(i, p.getZ(i) - q)
    }
  }
  dome.computeVertexNormals()
  solid(g, dome, tone(felt), P, { crease: false })
  ring(0.305, 0.026, side < 0 ? 0.25 : 0.28, trim)
  if (side < 0) {
    ring(0.385, 0.02, 0.34, 'cream')
    solid(g, new T.CircleGeometry(0.275, 30).rotateX(-Math.PI / 2), paint({ mid: P.plumCoatShade, flat: true }), P, { at: [0, 0.27, 0], cast: false }) // looks down into the crown
  } else for (const s of [-1, 1]) solid(g, new T.TorusGeometry(0.07, 0.018, 8, 18).rotateX(Math.PI / 2), tone(felt), P, { at: [s * 0.33, 0.2, 0], crease: false })
  return g
}
export function roll(P, half = false) {
  const g = new T.Group(), crust = paint({ lit: '#f3c878', mid: '#dd9d4c', shade: '#a9682c' })
  solid(g, half ? new T.SphereGeometry(1, 28, 18, 0, Math.PI).rotateY(Math.PI / 2).scale(0.24, 0.15, 0.17) : new T.SphereGeometry(1, 28, 18).scale(0.26, 0.15, 0.17), crust, P, { crease: false })
  if (half) solid(g, new T.CircleGeometry(1, 28).rotateY(-Math.PI / 2).scale(1, 0.15, 0.17), paint({ mid: '#fff0cf', flat: true, side: T.DoubleSide }), null, { at: [-0.004, 0, 0], cast: false })
  for (const x of half ? [0.07, 0.15] : [-0.1, 0.0, 0.1]) solid(g, new T.SphereGeometry(1, 10, 8).scale(0.022, 0.02, 0.07), paint({ mid: '#fff0c8', flat: true }), null, { at: [x, 0.14 - Math.abs(x) * 0.12, 0.05], cast: false })
  return g
}
// Crumbs: set() records one, commit() shows them. Sizes are in heads.
export function crumbs(scene, P, n) {
  const lump = new T.SphereGeometry(1, 12, 8), p = lump.attributes.position
  for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.16 * Math.sin(p.getX(i) * 4 + 1) * Math.cos(p.getY(i) * 5) + 0.08 * Math.sin(p.getZ(i) * 7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) }
  lump.computeVertexNormals()
  const mesh = new T.InstancedMesh(lump, paint({ lit: '#fff3cf', mid: '#f0c67d', shade: '#b97f3f' }), n), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler()
  mesh.frustumCulled = false
  mesh.castShadow = true
  mesh.userData.outline = false
  scene.add(mesh)
  let k = 0
  return {
    set(x, y, z, size, spin = 0) { if (k < n) mesh.setMatrixAt(k++, m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(spin, spin * 1.7, 0)), new T.Vector3(size, size * 0.8, size))) },
    commit() { mesh.count = k; mesh.visible = k > 0; mesh.instanceMatrix.needsUpdate = true; k = 0 },
  }
}
// Chalk drawings on the back wall. show(k) reveals the first k strokes of the list, so a half-drawn mark is possible.
export function chalk(scene, marks) {
  const all = marks.map(([kind, x, y]) => {
    const [w, h] = kind === 'man' ? [0.46, 0.84] : [0.4, 0.34], mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(w * 320, h * 320, (c, W, H) => {
      c.translate(W / 2, H / 2)
      c.scale(320, -320)
      c.beginPath()
      if (kind === 'man') {
        c.arc(0, 0.045, 0.09, 0, 7)
        for (const [a, b] of [[[0, -0.045], [0, -0.2]], [[0, -0.2], [-0.1, -0.35]], [[0, -0.2], [0.1, -0.35]], [[-0.14, -0.1], [0.14, -0.1]]]) { c.moveTo(...a); c.lineTo(...b) }
        c.moveTo(-0.155, 0.075) // a hat worn side to side, like the man they look for
        c.bezierCurveTo(-0.09, 0.12, -0.1, 0.24, 0, 0.24)
        c.bezierCurveTo(0.1, 0.24, 0.09, 0.12, 0.155, 0.075)
        c.quadraticCurveTo(0, 0.15, -0.155, 0.075)
      } else {
        if (kind === 'ghost') c.setLineDash([0.035, 0.045])
        c.moveTo(-0.105, -0.1) // a pot, worn upside down
        c.lineTo(-0.08, 0.05)
        c.quadraticCurveTo(-0.075, 0.09, -0.04, 0.09)
        c.lineTo(0.04, 0.09)
        c.quadraticCurveTo(0.075, 0.09, 0.08, 0.05)
        c.lineTo(0.105, -0.1)
        c.closePath()
        for (const s of [-1, 1]) { c.moveTo(s * 0.085, 0.045); c.lineTo(s * 0.13, 0.04); c.lineTo(s * 0.13, -0.005); c.lineTo(s * 0.095, -0.01) }
      }
      stroke(c, 'rgba(255,252,244,.97)', 0.034)
    }) }))
    mesh.position.set(x, y, -3.31)
    mesh.userData.outline = false
    scene.add(mesh)
    return mesh
  })
  return { show(k) { all.forEach((m, i) => (m.visible = i < k)) } }
}
