// Photographic surfaces and far environments.
// Textures are CC0 photographs from Poly Haven (see assets/tex/CREDITS.md), loaded once before
// frame 0 so every frame renders deterministically. UVs are in metres, so one shared texture
// tiles at true scale on any box or plane.
import { T, keep, group, rand, clamp, mix, PI, TAU, sin, cos, floor, max, min, abs } from './world.js'
import urls from './tex-list.js'

const img = {}
if (typeof document !== 'undefined')
  await Promise.all(
    Object.entries(urls).map(
      ([k, u]) =>
        new Promise((ok, no) => {
          const i = new Image()
          i.onload = () => ((img[k] = i), ok())
          i.onerror = () => no(Error('Missing texture ' + k))
          i.src = u
        }),
    ),
  )
export const photos = img

const texs = {}
export function tex(name, kind = 'diff') {
  const k = name + '_' + kind
  if (texs[k] !== undefined) return texs[k]
  if (!img[k]) return (texs[k] = null)
  const t = keep(new T.Texture(img[k]))
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  if (kind === 'diff') t.colorSpace = T.SRGBColorSpace
  t.needsUpdate = true
  return (texs[k] = t)
}

const mats = {}
// A photographic material. tint multiplies the photo; rough and bump scale its maps.
export function pmat(name, o = {}) {
  const key = name + JSON.stringify(o)
  if (mats[key]) return mats[key]
  const m = new T.MeshStandardMaterial({
    color: o.tint ?? '#ffffff',
    map: tex(name),
    normalMap: o.bump === 0 ? null : tex(name, 'nor'),
    roughnessMap: tex(name, 'rough'),
    roughness: o.rough ?? 1,
    metalness: 0,
    side: o.side ?? T.FrontSide,
  })
  if (m.normalMap) m.normalScale.set(o.bump ?? 1, o.bump ?? 1)
  return (mats[key] = keep(m))
}

const geos = {}
export function metricBox(w, h, l, tile) {
  const k = ['b', w, h, l, tile].join()
  if (geos[k]) return geos[k]
  const g = new T.BoxGeometry(w, h, l)
  const uv = g.attributes.uv,
    dims = [[l, h], [l, h], [w, l], [w, l], [w, h], [w, h]]
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile)
    }
  return (geos[k] = keep(g))
}
export function metricPlane(w, h, tile) {
  const k = ['p', w, h, tile].join()
  if (geos[k]) return geos[k]
  const g = new T.PlaneGeometry(w, h)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile)
  return (geos[k] = keep(g))
}
// Box whose texture repeats every `tile` metres on every face.
export function tbox(p, m, x, y, z, w, h, l, tile = 1) {
  const o = new T.Mesh(metricBox(w, h, l, tile), m)
  o.position.set(x, y, z)
  p.add(o)
  return o
}
// A long slab built from pieces at most `seg` metres long. The software renderer gave very long
// boxes wrong depth: a 650 m rail head showed through the platform and a 1400 m grass layer
// flickered through the road (G1-20, G2-05). Pieces are whole multiples of the tile so the
// texture runs on without seams; the slab may come out a little longer than asked.
export function tslab(p, m, x, y, z, w, h, l, tile = 1, seg = 50) {
  // pieces are whole tiles (so the photo runs on across seams) and the last one takes the
  // remainder, so the slab is exactly w × l. Rounding every piece up made a 400 m slab 408 m
  // long; the extra 4 m slid under the next surface at the same height and flickered (Y-tslab).
  const cut = (len) => {
    if (len <= seg) return [len]
    const piece = Math.ceil(len / Math.ceil(len / seg) / tile) * tile, out = []
    for (let left = len; left > 1e-6; left -= piece) out.push(Math.min(piece, left))
    return out
  }
  let x0 = x - w / 2
  for (const a of cut(w)) {
    let z0 = z - l / 2
    for (const b of cut(l)) { tbox(p, m, x0 + a / 2, y, z0 + b / 2, a, h, b, tile); z0 += b }
    x0 += a
  }
}
export function tplane(p, m, x, y, z, w, h, tile = 1, flat = false) {
  const o = new T.Mesh(metricPlane(w, h, tile), m)
  o.position.set(x, y, z)
  if (flat) o.rotation.x = -PI / 2
  p.add(o)
  return o
}

// ---------- night building facades ----------
// One canvas covers 12 m × 12 m of wall: four 3 m storeys, six 2 m bays.
const facades = {}
const FACADE_BASES = ['rectangular_facade_tiles', 'concrete_tile_facade', 'brick_wall_001', 'grey_plaster', 'beige_wall_001']
export function facade(kind = 0, seed = 0, lit = 0.45, warm = true) {
  const key = [kind, seed, lit, warm].join()
  if (facades[key]) return facades[key]
  const S = 1024,
    c = document.createElement('canvas'),
    e = document.createElement('canvas')
  c.width = c.height = e.width = e.height = S
  const d = c.getContext('2d'),
    q = e.getContext('2d')
  const base = img[FACADE_BASES[kind % FACADE_BASES.length] + '_diff']
  // the photo at about 3 m per image
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) d.drawImage(base, x * 256, y * 256, 256, 256)
  q.fillStyle = '#000'
  q.fillRect(0, 0, S, S)
  const px = S / 12 // pixels per metre
  for (let fl = 0; fl < 4; fl++) {
    // floor slab line
    d.fillStyle = 'rgba(20,18,24,0.55)'
    d.fillRect(0, fl * 3 * px, S, 0.18 * px)
    for (let b = 0; b < 6; b++) {
      const r = rand(seed * 97 + fl * 13 + b * 7 + kind),
        wx = b * 2 * px + 0.35 * px,
        wy = fl * 3 * px + 0.75 * px,
        ww = 1.3 * px,
        wh = 1.55 * px
      d.fillStyle = '#121218'
      d.fillRect(wx - 6, wy - 6, ww + 12, wh + 12)
      if (r < lit) {
        const g = d.createLinearGradient(0, wy, 0, wy + wh),
          hue = warm ? (r < lit * 0.25 ? ['#cfe6ff', '#8fb0d8'] : ['#ffe2a8', '#e9a85a']) : ['#cfe6ff', '#8fb0d8']
        g.addColorStop(0, hue[0])
        g.addColorStop(1, hue[1])
        d.fillStyle = g
        d.fillRect(wx, wy, ww, wh)
        // curtain and blind shapes break the lit rectangles up
        d.fillStyle = 'rgba(80,50,40,0.35)'
        if (r * 7 % 1 < 0.5) d.fillRect(wx, wy, ww * (0.25 + (r * 13) % 0.3), wh)
        if (r * 11 % 1 < 0.4) for (let k = 0; k < 8; k++) d.fillRect(wx, wy + k * (wh / 8), ww, 3)
        q.fillStyle = d.fillStyle = 'rgba(0,0,0,0)'
        q.fillStyle = r < lit * 0.25 ? '#6d86a8' : '#b8854a'
        q.fillRect(wx, wy, ww, wh)
      } else {
        const g = d.createLinearGradient(wx, wy, wx + ww, wy + wh)
        g.addColorStop(0, '#2b3348')
        g.addColorStop(0.55, '#141824')
        g.addColorStop(1, '#232a3c')
        d.fillStyle = g
        d.fillRect(wx, wy, ww, wh)
      }
      // mullion
      d.fillStyle = '#16161c'
      d.fillRect(wx + ww / 2 - 3, wy, 6, wh)
    }
  }
  const map = keep(new T.CanvasTexture(c)),
    emis = keep(new T.CanvasTexture(e))
  map.colorSpace = emis.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = emis.wrapS = emis.wrapT = T.RepeatWrapping
  map.anisotropy = emis.anisotropy = 8
  const m = keep(
    new T.MeshStandardMaterial({ map, emissiveMap: emis, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.92, metalness: 0, normalMap: tex(FACADE_BASES[kind % FACADE_BASES.length], 'nor') }),
  )
  return (facades[key] = m)
}
const roofMat = () => mats.roof ?? (mats.roof = keep(new T.MeshStandardMaterial({ color: '#2a2a33', roughness: 1 })))
// A building with lit-window facades, standing on y = 0. The facade repeats every 12 m.
export function building(p, x, z, w, d, h, kind = 0, seed = 0, lit = 0.45) {
  const m = facade(kind, seed % 4, lit)
  // shift UVs so storeys start at the ground
  const o = new T.Mesh(metricBox(w, h, d, 12), [m, m, roofMat(), roofMat(), m, m])
  o.position.set(x, h / 2, z)
  p.add(o)
  // a few rooftop boxes and red aviation lights on tall ones
  if (h > 18) {
    const cap = new T.Mesh(metricBox(w * 0.4, 2, d * 0.4, 12), roofMat())
    cap.position.set(x + (rand(seed) - 0.5) * w * 0.3, h + 1, z)
    p.add(cap)
    if (h > 28) {
      const l = new T.Mesh(new T.SphereGeometry(0.25, 8, 6), new T.MeshBasicMaterial({ color: '#ff3b30', fog: false }))
      l.position.set(cap.position.x, h + 2.3, z)
      p.add(l)
    }
  }
  return o
}
// Rows of buildings that fill the distance in every direction the camera can see.
export function cityRing(p, cx, cz, r0, r1, n, seed = 0, hMin = 10, hMax = 40, skip = () => false) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(seed + i) * 0.1,
      r = mix(r0, r1, rand(seed + i * 3)),
      x = cx + cos(a) * r,
      z = cz + sin(a) * r
    if (skip(x, z)) continue
    const w = 8 + rand(seed + i * 5) * 10,
      h = mix(hMin, hMax, rand(seed + i * 7) ** 1.5)
    const b = building(p, x, z, w, w, h, floor(rand(seed + i * 11) * 5), i, 0.35 + rand(i) * 0.25)
    b.rotation.y = -a + PI / 2
  }
}

// ---------- views through glass and soft backgrounds ----------
function blurredCity(d, W, H, seed, blur) {
  const g = d.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#0c1030')
  g.addColorStop(0.6, '#1d2450')
  g.addColorStop(1, '#2a2440')
  d.fillStyle = g
  d.fillRect(0, 0, W, H)
  d.save()
  d.filter = `blur(${blur}px)`
  let x = -20
  let i = 0
  while (x < W) {
    const w = 40 + rand(seed + i) * 90,
      h = H * (0.25 + rand(seed + i * 3) * 0.55)
    const base = img[FACADE_BASES[i % 3] + '_diff']
    d.globalAlpha = 1
    d.drawImage(base, 0, 0, 256, 256, x, H - h, w, h)
    d.fillStyle = 'rgba(8,10,24,0.78)'
    d.fillRect(x, H - h, w, h)
    for (let fy = H - h + 10; fy < H - 8; fy += 16)
      for (let fx = x + 6; fx < x + w - 10; fx += 14)
        if (rand(fx * 3.1 + fy * 1.7 + seed) < 0.38) {
          d.fillStyle = rand(fx + fy) < 0.3 ? '#bcd6ff' : '#ffd08a'
          d.fillRect(fx, fy, 7, 9)
        }
    x += w + 4
    i++
  }
  d.restore()
}
const views = {}
// Night city seen through a window, slightly soft.
export function windowView(seed = 1) {
  if (views['w' + seed]) return views['w' + seed]
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 384
  blurredCity(c.getContext('2d'), 512, 384, seed, 1.2)
  const t = keep(new T.CanvasTexture(c))
  t.colorSpace = T.SRGBColorSpace
  return (views['w' + seed] = t)
}
// A shallow-focus night street for close inserts: bokeh over a soft shopfront row.
export function bokehStreet(seed = 3) {
  if (views['b' + seed]) return views['b' + seed]
  const W = 1024,
    H = 1024,
    c = document.createElement('canvas')
  c.width = W
  c.height = H
  const d = c.getContext('2d')
  blurredCity(d, W, H, seed, 10)
  d.save()
  d.filter = 'blur(14px)'
  // street level glow and soft shop windows
  const g = d.createLinearGradient(0, H * 0.55, 0, H)
  g.addColorStop(0, 'rgba(255,190,110,0)')
  g.addColorStop(1, 'rgba(255,170,90,0.55)')
  d.fillStyle = g
  d.fillRect(0, H * 0.55, W, H * 0.45)
  for (let i = 0; i < 40; i++) {
    d.globalAlpha = 0.35 + rand(i * 9) * 0.4
    d.fillStyle = ['#ffc060', '#ff6a5a', '#7ad0ff', '#ffe6a0', '#ffffff'][i % 5]
    d.beginPath()
    d.arc(rand(i) * W, H * (0.25 + rand(i + 4) * 0.7), 14 + rand(i * 2) * 34, 0, TAU)
    d.fill()
  }
  d.restore()
  const t = keep(new T.CanvasTexture(c))
  t.colorSpace = T.SRGBColorSpace
  return (views['b' + seed] = t)
}

// ---------- nature ----------
// A ring of snow-capped mountains around (cx, cz), built as one displaced band.
// Value noise for terrain (deterministic).
const hash2 = (x, y) => {
  const h = sin(x * 127.1 + y * 311.7) * 43758.5453
  return h - floor(h)
}
const vnoise = (x, y) => {
  const xi = floor(x), yi = floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  return mix(mix(hash2(xi, yi), hash2(xi + 1, yi), u), mix(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v)
}
const fbm = (x, y, o = 5) => {
  let a = 0.5, f = 1, t = 0
  for (let i = 0; i < o; i++, a *= 0.5, f *= 2.03) t += a * vnoise(x * f, y * f)
  return t
}
const ridged = (x, y, o = 5) => {
  let a = 0.5, f = 1, t = 0
  for (let i = 0; i < o; i++, a *= 0.5, f *= 2.1) t += a * (1 - abs(vnoise(x * f, y * f) * 2 - 1)) ** 2
  return t
}
// A ring of photographic mountains: a polar heightfield from radius r0 to r0+depth,
// rock on steep faces and snow on gentle high ground, with UVs measured along the slope
// so the photo never stretches. haze blends the range toward the night sky by distance.
export function mountains(p, cx, cz, r0, seed = 2, hMin = 18, hMax = 60, o = {}) {
  const depth = o.depth ?? r0 * 0.7,
    seg = o.seg ?? 540,
    rows = o.rows ?? 40,
    tile = o.tile ?? 28,
    hazeK = o.haze ?? 0.0022
  const pos = [], uv = [], snow = [], idx = []
  const H = []
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU
    // ridge envelope along the angle: big peaks and saddles
    const ridge = mix(hMin, hMax, clamp(fbm(cos(a) * 2.2 + seed, sin(a) * 2.2 - seed, 4) * 1.6 - 0.25))
    let acc = 0, py = 0, pr = r0
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        rr = r0 + t * depth,
        x = cx + cos(a) * rr,
        z = cz + sin(a) * rr
      const env = Math.pow(clamp(t / 0.55), 1.4) * (t < 0.55 ? 1 : mix(1, 0.75, (t - 0.55) / 0.45))
      const n = 0.55 * ridged(x / 90 + seed, z / 90, 5) + 0.45 * fbm(x / 35, z / 35 + seed, 4)
      const y = ridge * env * (0.45 + 0.9 * n) - 2
      acc += j ? Math.hypot(rr - pr, y - py) : 0
      pr = rr
      py = y
      pos.push(x, y, z)
      uv.push(((a * (r0 + depth * 0.5)) / tile) % 4096, acc / tile)
      H.push(y)
    }
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j,
        b = a + rows + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const nrm = g.getAttribute('normal')
  for (let k = 0; k < H.length; k++) {
    const flat = clamp((Math.abs(nrm.getY(k)) - 0.62) / 0.2),
      high = clamp((H[k] - hMin * 0.5) / (hMax * 0.3)),
      jit = 0.18 * (vnoise(pos[k * 3] / 6, pos[k * 3 + 2] / 6) - 0.5)
    snow.push(clamp(flat * (0.45 + high) + high * 0.5 + jit))
  }
  g.setAttribute('snow', new T.Float32BufferAttribute(snow, 1))
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, map: tex(o.rockTex ?? 'dark_rock'), normalMap: tex(o.rockTex ?? 'dark_rock', 'nor'), roughness: 1, color: o.rock ?? '#8e93a6', emissive: '#ffffff', emissiveIntensity: 1, fog: false })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.snowMap = { value: tex(o.cover ?? 'snow_02') }
    sh.uniforms.coverTint = { value: C3(o.coverTint ?? '#e6f0ff') }
    sh.uniforms.haze = { value: C3(o.hazeColor ?? '#323c74') }
    sh.uniforms.hazeK = { value: hazeK }
    sh.uniforms.moon = { value: o.moon ?? 0.16 }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', 'attribute float snow;\nvarying float vSnow;\nvarying float vDist;\n#include <common>')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSnow = snow;\nvDist = length(mvPosition.xyz);')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', 'uniform sampler2D snowMap;\nuniform vec3 coverTint;\nuniform vec3 haze;\nuniform float hazeK;\nuniform float moon;\nvarying float vSnow;\nvarying float vDist;\n#include <common>')
      .replace(
        '#include <map_fragment>',
        `vec4 rockC = texture2D(map, vMapUv);
        vec4 snowC = texture2D(snowMap, vMapUv * 0.7);
        float sn = smoothstep(0.35, 0.65, vSnow + (snowC.r - 0.5) * 0.25);
        diffuseColor.rgb *= mix(rockC.rgb * 0.5, snowC.rgb * coverTint * 1.35, sn);
        float lift = mix(0.35, 1.0, sn);`
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * moon * lift;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, haze, 1.0 - exp(-vDist * hazeK));')
  }
  const mesh = new T.Mesh(g, m)
  p.add(mesh)
  return mesh
}
const C3 = (c) => new T.Color(c)
// A snow-laden pine with a photographic bark trunk.
const pineMats = {}
export function pine(p, x, z, k = 1) {
  const g = group(p, x, 0, z)
  g.scale.setScalar(k)
  pineMats.bark ??= keep(new T.MeshStandardMaterial({ map: tex('dark_wooden_planks'), color: '#7a5a48', roughness: 1 }))
  pineMats.leaf ??= keep(new T.MeshStandardMaterial({ color: '#1f3b2e', roughness: 1, map: tex('dark_rock'), flatShading: true }))
  pineMats.snow ??= keep(new T.MeshStandardMaterial({ color: '#eef3ff', roughness: 1, map: tex('snow_02'), flatShading: true }))
  const trunk = new T.Mesh(new T.CylinderGeometry(0.12, 0.18, 1.2, 8), pineMats.bark)
  trunk.position.y = 0.6
  g.add(trunk)
  for (let i = 0; i < 4; i++) {
    const r = 1.3 - i * 0.28,
      y = 1.0 + i * 0.85
    const cone = new T.Mesh(new T.ConeGeometry(r, 1.5, 9), pineMats.leaf)
    cone.position.y = y
    g.add(cone)
    const cap = new T.Mesh(new T.ConeGeometry(r * 0.82, 0.5, 9), pineMats.snow)
    cap.position.y = y + 0.42
    g.add(cap)
  }
  return g
}

// A pleated stage curtain in photographic velvet, facing +z before rotation ry.
export function curtain(p, x, z, w, h, ry = 0, tint = '#b3122a') {
  const g = new T.PlaneGeometry(w, h, floor(w * 5), 1)
  const pos = g.attributes.pos ?? g.attributes.position,
    uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, 0.22 * sin(pos.getX(i) * 2.6) + 0.08 * sin(pos.getX(i) * 7.1))
    uv.setXY(i, (uv.getX(i) * w) / 1.5, (uv.getY(i) * h) / 1.5)
  }
  g.computeVertexNormals()
  const o = new T.Mesh(g, pmat('velour_velvet', { tint, rough: 0.9, side: T.DoubleSide }))
  o.position.set(x, h / 2 - 0.05, z)
  o.rotation.y = ry
  p.add(o)
  return o
}
