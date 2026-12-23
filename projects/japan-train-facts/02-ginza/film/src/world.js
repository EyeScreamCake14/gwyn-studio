import * as T from '../node_modules/three/build/three.module.js'
import { handGuard } from './gestures.js'
export const posedHands = []
// Cards drawn this frame whose drawing depends on the camera (automatic light side, point and count guards).
// A camera() call after them redraws them, so a shot may place the camera before or after its actors.
const camCards = []
import * as I from './ink.js'
export { T, I }
export const { sin, cos, abs, pow, PI, max, min, sqrt, exp, floor } = Math,
  TAU = PI * 2,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  C = (x) => new T.Color(x)
export const mod = (x, n = 1) => ((x % n) + n) % n,
  rand = (x) => mod(sin(x * 94.193 + 71.327) * 15384.1622),
  clamp = (x) => min(1, max(0, x)),
  mix = (a, b, t) => a + (b - a) * t,
  ez = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  s = (a, b, x = F) => ez((x - a) / (b - a)),
  lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
export let scene,
  cam,
  F = 0,
  t = 0,
  px = 1,
  sy = 1,
  fx = [],
  top = [],
  basis = V(),
  sunset = false
import { shake as cameraShake } from './cameras.js'
let shakeSpec, trackedPose, correction, shiftedCamera
export function frame(f, spec, pose, optics) {
  shakeSpec = spec
  trackedPose = pose
  correction = optics
  if (shiftedCamera && !correction) {
    shiftedCamera.zoom = 1
    shiftedCamera.clearViewOffset()
    shiftedCamera = undefined
  }
  F = f
  t = f / 30
  fx = []
  top = []
  posedHands.length = 0
  camCards.length = 0
}
const shared = new Set()
export function canvas(w, h = w) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function texture(w, h, fn, rx = 1, ry = 1) {
  let c = canvas(w, h),
    d = c.getContext('2d')
  fn(d, w, h)
  let map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(rx, ry)
  map.colorSpace = T.SRGBColorSpace
  return map
}
let maps = {},
  geos = {},
  mats = {}
export const cached = (key, fn) => {
  if (!maps[key]) {
    maps[key] = fn()
    shared.add(maps[key])
  }
  return maps[key]
}
// The film's world.look, set by preloadWorld(). Only "toon" changes what the helpers build.
export let look = 'photoreal'
export const useLook = (l) => (look = l ?? 'photoreal')
// The one ramp every toon material shares: shade, half light and full light, with hard steps.
// MeshToonMaterial reads it at N·L × 0.5 + 0.5: N·L below −1/3 gets only the fill light, like a surface in cast
// shadow, −1/3 to 1/3 (either side of the terminator) gets 0.55 of the sun and above 1/3 gets all of it.
export const TOON_BANDS = [0, 0.55, 1]
export const bands = () =>
  cached('toon-bands', () => {
    const g = new T.DataTexture(
      Uint8Array.from(TOON_BANDS, (v) => Math.round(v * 255)),
      3,
      1,
      T.RedFormat,
    )
    g.minFilter = g.magFilter = T.NearestFilter
    g.generateMipmaps = false
    g.needsUpdate = true
    return g
  })
export const toon = (color, opt = {}) => new T.MeshToonMaterial({ color, gradientMap: bands(), ...opt })
// Seeded generator (mulberry32). Painted toon textures draw from it, so a seed always paints the same canvas.
export function seeded(seed = 1) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let k = Math.imul(a ^ (a >>> 15), 1 | a)
    k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k
    return ((k ^ (k >>> 14)) >>> 0) / 4294967296
  }
}
// A flat, hand-painted surface for the toon look: a base coat, broad soft patches and short brush strokes in
// the palette, low in contrast so the light bands carry the form. Strokes wrap at the edges, so it tiles.
// stretch > 1 drags the strokes along x, as for wood grain.
export function painter(colors, seed = 1, stretch = 1) {
  return (d, w, h) => {
    const r = seeded(seed),
      pick = () => colors[floor(r() * colors.length)],
      wrap = (fn) => {
        for (const x of [-w, 0, w]) for (const y of [-h, 0, h]) fn(x, y)
      }
    d.fillStyle = colors[floor(colors.length / 2)]
    d.fillRect(0, 0, w, h)
    for (let i = 0; i < 26; i++) {
      const x = r() * w,
        y = r() * h,
        rad = (0.12 + r() * 0.2) * w,
        c = pick()
      wrap((ox, oy) => {
        const g = d.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
        g.addColorStop(0, c + '66')
        g.addColorStop(1, c + '00')
        d.fillStyle = g
        d.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
      })
    }
    d.lineCap = 'round'
    for (let i = 0; i < 520; i++) {
      const x = r() * w,
        y = r() * h,
        len = (0.02 + r() * 0.05) * w * stretch,
        a = (r() - 0.5) * (stretch > 1 ? 0.12 : PI),
        c = pick(),
        lw = (0.004 + r() * 0.01) * w,
        bend = (r() - 0.5) * len * 0.4
      d.strokeStyle = c + (i % 4 ? '55' : '99')
      d.lineWidth = lw
      wrap((ox, oy) => {
        const dx = cos(a) * len,
          dy = sin(a) * len
        d.beginPath()
        d.moveTo(x + ox - dx / 2, y + oy - dy / 2)
        d.quadraticCurveTo(x + ox - dy * 0.1 + bend, y + oy + dx * 0.1, x + ox + dx / 2, y + oy + dy / 2)
        d.stroke()
      })
    }
  }
}
function wood(d, w, h) {
  d.fillStyle = '#d69b6a'
  d.fillRect(0, 0, w, h)
  for (let i = 0; i < 3000; i++) {
    let y = rand(i) * h,
      x = rand(i + 300) * w,
      r = 1.8 + rand(i * 12) * 7
    d.beginPath()
    d.moveTo(x - 300, y)
    d.quadraticCurveTo(x, y + r, x + 310, y - 1)
    d.strokeStyle = i % 3 ? '#53272922' : '#ffffc731'
    d.lineWidth = 0.3 + rand(i * 64) * 3
    d.stroke()
  }
  for (let i = 0; i < 12; i++) {
    let x = w * rand(i * 34),
      y = h * rand(i * 125)
    for (let j = 0; j < 4; j++) {
      d.strokeStyle = '#35162e33'
      d.beginPath()
      d.ellipse(x, y, j * 7 + 8, j * 1.2 + 1, 0, 0, TAU)
      d.stroke()
    }
  }
}
function stones(d, w, h) {
  d.fillStyle = '#744c42'
  d.fillRect(0, 0, w, h)
  for (let i = 0; i < 6800; i++) {
    let x = rand(i) * w,
      y = rand(i + 3) * h,
      r = rand(i + 15) * 10 + 2
    let a = ['#c3b4ac', '#e5bc9f', '#818598', '#af8374', '#b8ada5', '#cf8964', '#d89865', '#e6d8c4'][i % 8]
    d.save()
    d.translate(x, y)
    d.rotate(rand(i + 5) * PI)
    d.scale(r, r * (0.47 + rand(i + 7) * 0.5))
    d.beginPath()
    for (let j = 0; j < 7; j++) {
      let v = (TAU * j) / 7,
        b = rand(j * 73 + i) * 0.4 + 0.8
      d.lineTo(cos(v) * b, sin(v) * b)
    }
    d.closePath()
    let g = d.createLinearGradient(-1, -1, 1, 1)
    g.addColorStop(0, '#ffe9c8')
    g.addColorStop(0.42, a)
    g.addColorStop(0.7, a)
    g.addColorStop(1, '#492c38')
    d.fillStyle = g
    d.lineWidth = 0.26
    d.strokeStyle = '#3f2935ad'
    d.stroke()
    d.fill()
    d.restore()
  }
}
const grain = (d, w, h, amt = 20) => {
  let img = d.getImageData(0, 0, w, h),
    pix = img.data,
    k = 141
  for (let i = 0; i < pix.length; i += 4) {
    k = (k * 16807) % 2147483647
    let n = amt * (k / 2147483647 - 0.5)
    for (let j = 0; j < 3; j++) pix[i + j] += n
  }
  d.putImageData(img, 0, 0)
}
function strata(d, w, h) {
  let pal = [
    '#a63d2c',
    '#c0482c',
    '#f18139',
    '#af3529',
    '#e15d27',
    '#f98b3c',
    '#c74c29',
    '#ec6b2f',
    '#ffac57',
    '#9e3430',
    '#822737',
    '#dd5532',
  ]
  d.fillStyle = pal[5]
  d.fillRect(0, 0, w, h)
  for (let i = 0; i < 146; i++) {
    let y = (i * h) / 140 - 25
    d.beginPath()
    d.moveTo(0, h)
    for (let j = 0; j <= 128; j++)
      d.lineTo(
        (j * w) / 128,
        y +
          12 * sin((TAU * j) / 128 + y * 0.008) +
          2.2 * sin((j * TAU) / 32) +
          sin((j * TAU) / 16 + y * 0.14) * 1.8 +
          rand(i * 130 + j) * 3,
      )
    d.lineTo(w, h)
    d.closePath()
    d.fillStyle = pal[floor(rand(i + 98) * pal.length)]
    d.fill()
    d.strokeStyle = i % 4 ? '#ffbe674a' : '#60142b77'
    d.lineWidth = 1 + rand(i * 20) * 5
    d.stroke()
  }
  for (let i = 0; i < 750; i++) {
    let x = rand(i) * w,
      y = rand(i + 41) * h,
      r = rand(i + 81) * 43
    d.fillStyle = i % 3 ? '#691c2d12' : '#ffcd862d'
    d.fillRect(x, y, r, 8 + rand(i + 50) * 60)
    if (i % 6 == 2) {
      d.beginPath()
      for (let j = 0; j < 11; j++) d.lineTo(x + rand(2 * i + j) * 6 + j * 0.65, y + j * 5)
      d.strokeStyle = '#58243758'
      d.lineWidth = rand(i) * 3
      d.stroke()
    }
  }
  grain(d, w, h, 43)
}
function cloud(d, w, h, dusk) {
  let img = d.createImageData(w, h),
    p = img.data
  let seeds = Array.from({ length: 65536 }, (_, i) => rand(i))
  function noise(x, y, n) {
    let a = floor(x),
      b = floor(y),
      u = ez(x - a),
      v = ez(y - b),
      R = (i, j) => seeds[(j * 97 + (i % n)) % 65536]
    return mix(mix(R(a, b), R(a + 1, b), u), mix(R(a, b + 1), R(a + 1, b + 1), u), v)
  }
  let pal = dusk
    ? [
        [255, 205, 155],
        [255, 231, 194],
        [252, 182, 146],
        [199, 140, 158],
        [97, 108, 175],
        [53, 65, 132],
      ]
    : [
        [251, 201, 178],
        [231, 220, 213],
        [131, 186, 255],
        [51, 128, 230],
        [30, 80, 174],
        [29, 47, 112],
      ]
  for (let y = 0; y < h; y++) {
    let r = clamp((1 - y / h) * 1.17),
      q = r * 4.999,
      i = floor(q),
      base = lerp(pal[i], pal[i + 1], q - i)
    for (let x = 0; x < w; x++) {
      let n = 0
      for (let j = 0; j <= 5; j++) {
        let k = 16 * (1 << j)
        n += noise((x / w) * k, (y / h) * k * 0.8, k) * 0.56 ** j
      }
      let a = clamp((n - 0.96) * 2.9) * 0.72 * ez((r - 0.05) * 6),
        off = (x + w * y) * 4
      for (let j = 0; j < 3; j++) p[off + j] = mix(base[j], (dusk ? [255, 218, 179] : [255, 254, 250])[j], a)
      p[off + 3] = 255
    }
  }
  d.putImageData(img, 0, 0)
}
// Shared colour materials. The toon look caches its own set beside the Lambert one.
export function mat(co, opt = {}) {
  if (co?.isMaterial) return co
  let key = typeof co === 'string' ? (look === 'toon' ? 'toon:' : '') + co : ''
  if (!Object.keys(opt).length && key && mats[key]) return mats[key]
  let m = look === 'toon' ? toon(co, opt) : new T.MeshLambertMaterial({ color: co, ...opt })
  if (!Object.keys(opt).length && key) {
    shared.add(m)
    mats[key] = m
  }
  return m
}
export const steel = (color = '#8299b3') =>
  look === 'toon' ? toon(color) : new T.MeshPhongMaterial({ color, specular: 0xffe7bf, shininess: 24 })
export const basic = (color, map = null, opt = {}) => new T.MeshBasicMaterial({ color, map, ...opt })
export const timber = (color = '#fff4d5') =>
  mat(color, { map: cached('wood', () => texture(512, 256, wood)) })
export const stone = (color = '#fff4ff', u = 1, v = 1) =>
  mat(color, { map: cached('mesa' + u + 'x' + v, () => texture(1024, 1024, strata, u, v)) })
function geometry(key, fn) {
  if (!geos[key]) {
    geos[key] = fn()
    shared.add(geos[key])
  }
  return geos[key]
}
export function group(parent = scene, x = 0, y = 0, z = 0) {
  let o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
export function mesh(g, m, p, x = 0, y = 0, z = 0) {
  let o = new T.Mesh(g, mat(m))
  p.add(o)
  o.position.set(x, y, z)
  return o
}
export function box(p, m, x, y, z, w, h, l) {
  let o = mesh(
    geometry('cube', () => new T.BoxGeometry()),
    m,
    p,
    x,
    y,
    z,
  )
  o.scale.set(w, h, l)
  return o
}
export function plate(p, m, x, y, z, w, h, flat = false) {
  let o = mesh(
    geometry('card', () => new T.PlaneGeometry()),
    m,
    p,
    x,
    y,
    z,
  )
  o.scale.set(w, h, 1)
  if (flat) o.rotation.x = -PI / 2
  return o
}
export function cyl(p, m, x, y, z, r, h, axis = 'y', n = 20, b = 1) {
  let o = mesh(
    geometry('tube' + n + 'x' + b, () => new T.CylinderGeometry(1, b, 1, n)),
    m,
    p,
    x,
    y,
    z,
  )
  o.scale.set(r, h, r)
  if (axis === 'x') o.rotation.z = -PI / 2
  if (axis === 'z') o.rotation.x = PI / 2
  return o
}
export function ball(p, m, x, y, z, w, h = w, l = w, n = 12) {
  let o = mesh(
    geometry('sphere' + n, () => new T.SphereGeometry(1, n, n / 2)),
    m,
    p,
    x,
    y,
    z,
  )
  o.scale.set(w, h, l)
  return o
}
export function beam(p, m, a, b, w, h = w) {
  let v = V(...a),
    d = V(...b).sub(v),
    o = box(p, m, ...v.addScaledVector(d, 0.5).toArray(), w, h, d.length())
  o.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize())
  return o
}
export function batch(p) {
  let sets = {}
  for (let o of p.children) {
    if (!o.isMesh || o.material.transparent) continue
    let k = o.material.id + '_' + o.geometry.id
    ;(sets[k] ??= []).push(o)
  }
  for (let a of Object.values(sets)) {
    if (a.length < 3) continue
    let b = new T.InstancedMesh(a[0].geometry, a[0].material, a.length)
    a.forEach((o, i) => {
      o.updateMatrix()
      b.setMatrixAt(i, o.matrix)
      p.remove(o)
    })
    p.add(b)
  }
  return p
}
export function release() {
  if (!scene) return
  let garbage = new Set()
  scene.traverse((o) => {
    if (o.isInstancedMesh) garbage.add(o)
    for (let obj of [o.geometry, o.material, o.material?.map]) if (obj && !shared.has(obj)) garbage.add(obj)
  })
  garbage.forEach((o) => o.dispose())
}
// Photoreal sets from photoreal.js hand their scene and camera to the shared helpers here.
export function adopt(nextScene, nextCam) {
  scene = nextScene
  cam = nextCam
  sunset = false
}
export function world(dusk = false, fog = 0.007) {
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(55, 9 / 16, 0.045, 1100)
  sunset = dusk
  scene.fog = new T.FogExp2(dusk ? 0xffc59c : 0x7b9eda, fog)
  scene.add(new T.HemisphereLight(dusk ? 0xffebfe : 0xfffaff, 0xd7a5d1, 1.72))
  let sun = new T.DirectionalLight(dusk ? 0xffb773 : 0xffecd1, 2.12)
  sun.position.set(-32, 43, 21)
  scene.add(sun)
  let rim = new T.DirectionalLight(dusk ? 0xffd07d : 0x9dc5ff, 1.05)
  rim.position.set(25, 17, -22)
  scene.add(rim)
  let dome = mesh(
    geometry('dome', () => new T.SphereGeometry(780, 48, 32, 0, TAU, 0, PI * 0.78)),
    basic(
      'white',
      cached('sky' + dusk, () => texture(1536, 512, (...a) => cloud(...a, dusk))),
      { side: T.BackSide, fog: false, depthWrite: false },
    ),
    scene,
  )
  dome.name = 'sky'
  dome.renderOrder = 900
  scene.background = C(dusk ? 0xee966e : 0x394c9c)
}
export function camera(pos, at, fov = 55, roll = 0) {
  if (trackedPose) ({ pos, at, fov, roll } = trackedPose)
  if (shakeSpec) ({ at, roll } = cameraShake({ pos, at, fov, roll }, F, shakeSpec))
  if (correction) {
    cam.zoom = correction.scale
    cam.setViewOffset(540, 960, -correction.x, -correction.y, 540, 960)
    roll += correction.roll
    shiftedCamera = cam
  }
  cam.position.set(...pos)
  cam.fov = fov
  cam.lookAt(...at)
  cam.rotateZ(roll)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  let sky = scene.getObjectByName('sky')
  sky?.position.copy(cam.position)
  for (const card of camCards.splice(0)) card.recheck()
}
export function screen(x, y, z) {
  let q = V(x, y, z).project(cam)
  return [(q.x + 1) * 270, (1 - q.y) * 480, q.z]
}
export function halo(p, x, y, z, size, tint = '#ff9b40', power = 0.77, overlay = false) {
  let a = new T.Sprite(
    new T.SpriteMaterial({
      map: cached('flare', () =>
        texture(128, 128, (d) => {
          let g = d.createRadialGradient(64, 64, 1, 64, 64, 64)
          ;[1, 0.65, 0.31, 0.15, 0.055, 0].forEach((k, i) =>
            g.addColorStop(i / 5, 'rgba(255,255,255,' + k + ')'),
          )
          d.fillStyle = g
          d.fillRect(0, 0, 128, 128)
        }),
      ),
      color: tint,
      opacity: power,
      blending: T.AdditiveBlending,
      // Opt in only for light on a visible surface. Hide it if the emitter is occluded.
      depthTest: !overlay,
      depthWrite: false,
      transparent: true,
      fog: false,
    }),
  )
  p.add(a)
  a.position.set(x, y, z)
  if (overlay) a.renderOrder = 30
  a.scale.set(size, size, 1)
  return a
}
export function shadow(p, x, y, z, w, l, a = 0.59) {
  return plate(
    p,
    basic(
      '#22152f',
      cached('occlusion', () =>
        texture(128, 128, (d) => {
          let g = d.createRadialGradient(64, 64, 2, 64, 64, 64)
          g.addColorStop(0, 'white')
          g.addColorStop(0.5, '#ffffffbe')
          g.addColorStop(1, '#ffffff00')
          d.fillStyle = g
          d.fillRect(0, 0, 128, 128)
        }),
      ),
      { transparent: true, opacity: a, depthWrite: false },
    ),
    x,
    y,
    z,
    w,
    l,
    true,
  )
}
// Inked, articulated characters are attached to a point on the 3D set.
export function player(id, scale = 1, ground = true, res = 640) {
  let spriteCanvas = canvas(res),
    ctx = spriteCanvas.getContext('2d'),
    map = new T.CanvasTexture(spriteCanvas)
  map.colorSpace = T.SRGBColorSpace
  map.minFilter = T.LinearFilter
  map.generateMipmaps = false
  let m = new T.SpriteMaterial({ map, transparent: true, alphaTest: 0.01, depthWrite: false })
  let spr = new T.Sprite(m)
  spr.userData.performer = true
  spr.center.set(0.5, 64 / 512)
  scene.add(spr)
  let sh = ground && shadow(scene, 0, 0, 0, 1.23 * scale, 0.52 * scale, 0.75),
    sh2 = ground && shadow(scene, 0, 0, 0, 2.2 * scale, 0.71 * scale, 0.36)
  if (sh2) sh2.rotation.z = -0.44
  let k = scale * 0.0076
  spr.scale.set(k * 512, k * 512, 1)
  function show(x, y, z, opt = {}, extra) {
    const given = opt
    spr.position.set(x, y, z)
    if (sh) {
      sh.position.set(x, y + 0.013, z)
      sh2.position.set(x + 0.53 * scale, y + 0.01, z + 0.24 * scale)
    }
    let q = ctx
    q.clearRect(0, 0, res, res)
    q.save()
    q.scale(res / 512, res / 512)
    I.ink(q, F)
    // Shade the skin and jacket away from the sun: its side in camera space, unless the shot sets light.
    const sun = scene.userData.photoreal?.dir,
      sunSide = () => (sun.clone().transformDirection(cam.matrixWorldInverse).x < 0 ? -1 : 1)
    const auto = opt.light === undefined && !!sun
    if (auto) opt = { ...opt, light: sunSide() }
    let guard = null
    const posed = opt.pose ?? (opt.count ? 'count' : undefined)
    if (posed === 'point' || posed === 'count') {
      const target = posed === 'point' ? opt.pointAt : null
      if (posed === 'point' && (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)))
        throw Error('Pointing requires pointAt from a live projected target')
      const [px, py, depth] = screen(x, y, z)
      const step = V(k, 0, 0).applyQuaternion(cam.quaternion).add(spr.position)
      const unit = screen(...step.toArray())[0] - px
      if (!(unit > 0)) throw Error('Pointing actor behind camera')
      const aim = target
        ? {
            pointLocal: [(target.x - px) / unit, (target.y - py) / unit],
            clearance: opt.clearance ?? (target.r + 12) / unit,
          }
        : {}
      const { p, anchor, toFoot, scale, palette } = I.actor(id, 256, 448, 1, {
        shadow: false,
        ...opt,
        ...aim,
      })
      const project = (v) => {
        const [a, b] = toFoot(v)
        return [px + unit * a, py + unit * b]
      }
      // A count is a held pose: the same hand checks (socket, lengths, wrist, face, clipping) without a target.
      guard = handGuard(opt.handId ?? id, p, {
        project,
        anchor,
        palette,
        arm: [73 * scale, 71 * scale],
        digits: [13.3 * scale, 9.4 * scale, 7.5 * scale],
        face: I.RIG.face,
        sleeve: I.RIG.sleeve,
        radius: 5 * scale * unit,
        z: depth,
      })
      if (target) guard.hand.aimedAt = target.name
      posedHands.push(guard)
    } else I.actor(id, 256, 448, 1, { shadow: false, ...opt })
    if (extra) {
      q.translate(256, 448)
      extra(q)
    }
    q.restore()
    map.needsUpdate = true
    if (auto || guard)
      camCards.push({
        recheck() {
          if (!guard && sunSide() === opt.light) return
          const i = posedHands.indexOf(guard)
          if (i >= 0) posedHands.splice(i, 1)
          show(x, y, z, given, extra)
        },
      })
  }
  show.o = spr
  show.k = k
  show.shadows = [sh, sh2].filter(Boolean)
  return show
}
// Camera presets (src/cameras.js): eased moves that give { pos, at, fov, roll }. shoot() hands one to camera().
export {
  whip,
  shake,
  truck,
  crane,
  topDown,
  orbit,
  arc,
  pushThrough,
  reverse,
  chain,
  pace,
} from './cameras.js'
export const shoot = (p) => (camera(p.pos, p.at, p.fov, p.roll), trackedPose ?? p)
export { overlay } from './overlay.js'
export { particles } from './particles.js'
export { rail } from './rail.js'
import { toon3d } from './toon3d.js'
export { toon3d }
// Call in a shot factory. Existing card actors still use player() directly.
export function castMember(parent, film, id) {
  const m = film.cast?.find((member) => member.id === id)
  if (!m || m.type !== 'toon3d') throw Error('Expected a declared toon3d cast member: ' + id)
  return toon3d(parent, m)
}
