// Toon post (world.look "toon"): ink lines on the 3D set from three's own OutlineEffect, with no new dependency.
// The line is an inverted hull, drawn after the set. Only solid, lit meshes get one. Sprites (the inked cast,
// halos and effect cards), shadow cards and proxies, the sky, flat sheets and transparent or unlit meshes are
// left out, and the screen-space ink layer is painted later on the 2D canvas, so neither is ever outlined.
// mesh.userData.outline = false skips a mesh; true outlines an unlit one. A material's
// userData.outlineParameters { thickness, color, alpha, visible } tunes it, thickness as a multiple of the line.
// There is no depth of field: the drawn cast writes no depth for a lens pass to read.
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js'
import { T } from './world.js'
import { TOON as INK } from './worldplan.js'

// The line keeps its share of the frame: 2 px at 720 wide is 1 px at 360 and 3 px at 1080.
export const lineWidth = (outline, width) => (outline * width) / 720

// OutlineEffect pushes the hull a fixed distance in clip space, which is wider vertically in a portrait frame,
// and ignores instance matrices. This version pushes it a fixed number of pixels along the normal's direction
// on screen, for instanced meshes too.
const STOCK =
  /vec4 calculateOutline\( vec4 pos, vec3 normal, vec4 skinned \) \{[^}]*normalize\( pos - pos2 \);[^}]*\}/
const HULL = `uniform vec3 inkLine;
vec4 calculateOutline( vec4 pos, vec3 normal, vec4 skinned ) {
	vec4 tip = vec4( skinned.xyz + normal, 1.0 );
	#ifdef USE_INSTANCING
		tip = instanceMatrix * tip;
	#endif
	vec4 d = pos - projectionMatrix * modelViewMatrix * tip;
	vec2 s = ( d.xy - pos.xy / pos.w * d.w ) * inkLine.xy;
	float n = length( s );
	if ( pos.w <= 0.0 || n < 1e-9 ) return pos;
	return pos + vec4( s / n * outlineThickness * inkLine.z / inkLine.xy * pos.w, 0.0, 0.0 );
}`
const line = { value: new T.Vector3() }
function patch(m) {
  if (m.userData.hull) return
  if (!STOCK.test(m.vertexShader)) throw Error('Three.js changed OutlineEffect. Recheck src/toonpost.js.')
  m.userData.hull = true
  m.onBeforeCompile = (shader) => {
    shader.uniforms.inkLine = line
    shader.vertexShader = shader.vertexShader.replace(STOCK, HULL)
  }
  m.customProgramCacheKey = () => 'clyde-hull'
  m.needsUpdate = true
}

// Split normals (box edges, cylinder rims, many models) tear the hull open at every crease. The hull uses a copy
// of the geometry whose normals are averaged over each shared position. Smooth geometry is used as it is.
const hulls = new WeakMap()
export function hullGeometry(g) {
  if (hulls.has(g)) return hulls.get(g)
  const p = g.attributes.position,
    n = g.attributes.normal,
    key = (i) =>
      Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4),
    sums = new Map(),
    keys = []
  for (let i = 0; i < p.count; i++) {
    const k = key(i),
      s = sums.get(k) ?? [0, 0, 0]
    s[0] += n.getX(i)
    s[1] += n.getY(i)
    s[2] += n.getZ(i)
    sums.set(k, s)
    keys.push(k)
  }
  const out = new Float32Array(p.count * 3),
    v = new T.Vector3()
  let split = false
  for (let i = 0; i < p.count; i++) {
    v.fromArray(sums.get(keys[i])).normalize()
    if (v.x * n.getX(i) + v.y * n.getY(i) + v.z * n.getZ(i) < 0.999) split = true
    v.toArray(out, i * 3)
  }
  let h = g
  if (split) {
    h = g.clone()
    h.setAttribute('normal', new T.BufferAttribute(out, 3))
    g.addEventListener('dispose', () => h.dispose())
  }
  hulls.set(g, h)
  return h
}

const lit = (m) =>
  m?.isMeshToonMaterial || m?.isMeshStandardMaterial || m?.isMeshLambertMaterial || m?.isMeshPhongMaterial
// A flat sheet (ground plate, water, card) has no inside for a hull: seen from behind, its hull would fill it
// with ink. Sheets are skipped unless userData.outline is true.
const flat = (g) => {
  if (!g.boundingBox) g.computeBoundingBox()
  const { min, max } = g.boundingBox
  return Math.min(max.x - min.x, max.y - min.y, max.z - min.z) < 1e-6
}
export const inks = (o) =>
  o.isMesh &&
  !!o.geometry?.attributes.normal &&
  (o.userData.outline ??
    (!o.userData.shadowProxy &&
      [o.material]
        .flat()
        .every((m) => lit(m) && m.visible && !m.transparent && m.depthWrite && m.colorWrite) &&
      !flat(o.geometry)))

// Layers hide an object without hiding its children, so a skipped mesh never takes its props with it.
function hide(scene, test) {
  const list = []
  scene.traverse((o) => {
    if (o.visible && !o.isLight && test(o)) {
      list.push([o, o.layers.mask])
      o.layers.mask = 0
    }
  })
  return () => list.reverse().forEach(([o, mask]) => (o.layers.mask = mask))
}

// One toon frame on the current target: the set, its ink lines, then the cards. Sprites (the cast, halos,
// effect cards) write no depth, so they are drawn last, over any line behind them and still behind the set.
// opt: world.toon.
export function drawToon(renderer, scene, cam, opt = {}) {
  let show = hide(scene, (o) => o.isSprite)
  try {
    renderer.render(scene, cam)
    outline(renderer, scene, cam, opt)
  } finally {
    show()
  }
  show = hide(scene, (o) => !o.isSprite && o.material)
  const { autoClear } = renderer,
    { background } = scene,
    shadows = renderer.shadowMap.enabled
  renderer.autoClear = false
  renderer.shadowMap.enabled = false
  scene.background = null
  try {
    renderer.render(scene, cam)
  } finally {
    renderer.autoClear = autoClear
    renderer.shadowMap.enabled = shadows
    scene.background = background
    show()
  }
}

const effects = new WeakMap()
// Draw the ink over a frame already rendered to the current target. opt: { outline, ink } from world.toon.
export function outline(renderer, scene, cam, opt = {}) {
  const width = opt.outline ?? INK.outline
  if (!(width > 0)) return
  const ink = opt.ink ?? INK.ink
  let fx = effects.get(renderer)
  if (fx?.ink !== ink) {
    // Thickness 1 is the full line; a material's outlineParameters.thickness scales it.
    fx = new OutlineEffect(renderer, {
      defaultThickness: 1,
      defaultColor: new T.Color(ink).toArray(),
      defaultKeepAlive: true,
    })
    fx.ink = ink
    effects.set(renderer, fx)
  }
  const size = renderer.getDrawingBufferSize(new T.Vector2()),
    swapped = []
  line.value.set(size.x / 2, size.y / 2, lineWidth(width, size.x))
  const show = hide(scene, (o) => o.material && !inks(o))
  scene.traverse((o) => {
    if (!o.visible || !inks(o)) return
    const g = hullGeometry(o.geometry)
    if (g === o.geometry) return
    swapped.push([o, o.geometry])
    o.geometry = g
  })
  const before = scene.onBeforeRender
  // The outline materials are in place when the outline render starts. Give each the screen-space hull.
  scene.onBeforeRender = (...a) => {
    scene.traverse((o) => [o.material].flat().forEach((m) => m?.type === 'OutlineEffect' && patch(m)))
    before.apply(scene, a)
  }
  try {
    fx.renderOutline(scene, cam)
  } finally {
    scene.onBeforeRender = before
    show()
    for (const [o, g] of swapped) o.geometry = g
  }
}
