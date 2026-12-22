// r3: photographic surfaces, real sky panoramas, and a world with no visible edge.
// Every texture is CC0 (Poly Haven, ambientCG); sources are listed in references.json.
// UVs are in metres, so one material per texture tiles at its real-world size on any box.
import { T, scene, cam, world, group, cached, rand, PI, TAU } from './world.js'

const DIR = './assets/tex/'
// Real-world size of one texture tile, in metres.
export const TILE = {
  asphalt_02: 4, concrete_pavement: 3, brushed_concrete: 3, coast_sand_01: 3, leafy_grass: 2.5,
  aerial_grass_rock: 60, bark_brown_02: 1.2, plywood: 1.6, fine_grained_wood: 1.2, old_wood_floor: 2.5,
  concrete_floor_02: 3, beige_wall_001: 3, dark_paneled_wood: 2.4, brick_pavement_02: 2.5, metal_plate: 1.5,
  Facade001: 24, Facade006: 26, Facade007: 34, Facade009: 34, Facade017: 21, Facade018A: 14,
  Facade019A: 16, Facade020A: 16, Facade021A: 34, Facade022A: 26, Facade024A: 28, Facade025A: 28,
}
const NAMES = Object.keys(TILE)
const img = {}
let fogCol = {}
// Load every image once, before the first frame is built.
export async function preload() {
  const load = (n) =>
    new Promise((ok, no) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => no(Error('Missing texture ' + n))
      i.src = DIR + n + '.jpg'
    })
  const all = [...NAMES, ...NAMES.map((n) => n + '_n'), 'sky_day', 'sky_dusk']
  await Promise.all(all.map(async (n) => (img[n] = await load(n))))
  fogCol = await (await fetch(DIR + 'fog.json')).json()
}
function tex(n, color = true, repeat = 1) {
  return cached('photo:' + n + ':' + repeat, () => {
    if (!img[n]) throw Error('Texture not loaded: ' + n)
    const t = new T.Texture(img[n])
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(repeat, repeat)
    t.anisotropy = 8
    if (color) t.colorSpace = T.SRGBColorSpace
    t.needsUpdate = true
    return t
  })
}
// A photographic material. tint multiplies the photo; glow lights a night facade's own windows.
export function photo(n, opt = {}) {
  const { tint = '#ffffff', normal = 0.8, glow = 0, side = T.FrontSide } = opt
  return cached('pmat:' + n + tint + normal + glow + side, () => {
    const r = 1 / TILE[n]
    const m = new T.MeshLambertMaterial({
      color: tint,
      map: tex(n, true, r),
      normalMap: normal ? tex(n + '_n', false, r) : null,
      normalScale: new T.Vector2(normal, normal),
      side,
    })
    if (glow) {
      m.emissive = new T.Color('#ffe2b0')
      m.emissiveMap = m.map
      m.emissiveIntensity = glow
    }
    return m
  })
}
// Box with UVs in metres on every face (u along the face, v up the face).
function boxGeo(w, h, l) {
  return cached('pbox:' + [w, h, l].map((v) => v.toFixed(3)).join('x'), () => {
    const g = new T.BoxGeometry(w, h, l),
      uv = g.attributes.uv
    const size = [[l, h], [l, h], [w, l], [w, l], [w, h], [w, h]]
    for (let f = 0; f < 6; f++)
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k
        uv.setXY(i, uv.getX(i) * size[f][0], uv.getY(i) * size[f][1])
      }
    return g
  })
}
export function pbox(p, n, x, y, z, w, h, l, opt) {
  const o = new T.Mesh(boxGeo(w, h, l), typeof n === 'string' ? photo(n, opt) : n)
  o.position.set(x, y, z)
  p.add(o)
  return o
}
// Ground that runs far past the fog, so no edge ever reaches the frame.
export function ground(p, n, y = 0, opt = {}, size = 2400) {
  const g = cached('pground' + size, () => {
    const q = new T.PlaneGeometry(size, size)
    q.attributes.uv.array.forEach((v, i, a) => (a[i] = v * size))
    q.rotateX(-PI / 2)
    return q
  })
  const o = new T.Mesh(g, photo(n, opt))
  o.position.set(opt.x ?? 0, y, opt.z ?? 0)
  p.add(o)
  return o
}

// ---------- Sky: a real panorama on the dome, fog matched to its horizon ----------
export function realWorld(dusk = false, fog = 0.007) {
  world(dusk, fog)
  const key = dusk ? 'sky_dusk' : 'sky_day'
  const dome = scene.getObjectByName('sky')
  dome.geometry = cached('pdome', () => new T.SphereGeometry(780, 96, 40, 0, TAU, 0, PI * 0.6))
  dome.material = cached('pskymat' + key, () => {
    const t = new T.Texture(img[key])
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = T.RepeatWrapping
    // Day: sun behind the camera, where the key light comes from. Dusk: the afterglow ahead of the camera.
    t.offset.x = dusk ? -0.029 : 0.48
    t.needsUpdate = true
    return new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })
  })
  const horizon = new T.Color(fogCol[key])
  scene.fog.color.copy(horizon)
  scene.background = horizon.clone()
}

// ---------- City: merged blocks out to the fog ----------
// Each building is four walls and a roof; walls are grouped by facade so a whole city is a few draw calls.
function quad(out, a, b, c, d, uw, vh) {
  const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(d, a)).normalize()
  for (const [p, u, v] of [[a, 0, 0], [b, uw, 0], [c, uw, vh], [a, 0, 0], [c, uw, vh], [d, 0, vh]]) {
    out.pos.push(p.x, p.y, p.z)
    out.nor.push(n.x, n.y, n.z)
    out.uv.push(u, v)
  }
}
function geo(o) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2))
  g.computeBoundingSphere()
  return g
}
// blocks: [{x, z, w, l, h, f}] with f a facade name. The u offset keeps windows from all starting at a corner.
export function city(key, blocks, opt = {}) {
  const g = group(scene)
  g.name = 'city'
  const built = cached('city:' + key, () => {
    const walls = {},
      roof = { pos: [], nor: [], uv: [] },
      V = (x, y, z) => new T.Vector3(x, y, z)
    for (const b of blocks) {
      const o = (walls[b.f] ??= { pos: [], nor: [], uv: [] })
      const x0 = b.x - b.w / 2,
        x1 = b.x + b.w / 2,
        z0 = b.z - b.l / 2,
        z1 = b.z + b.l / 2,
        h = b.h,
        y0 = b.y ?? -0.2
      // Front (+z), right (+x), back (-z), left (-x), counter-clockwise from outside.
      quad(o, V(x0, y0, z1), V(x1, y0, z1), V(x1, h, z1), V(x0, h, z1), b.w, h - y0)
      quad(o, V(x1, y0, z1), V(x1, y0, z0), V(x1, h, z0), V(x1, h, z1), b.l, h - y0)
      quad(o, V(x1, y0, z0), V(x0, y0, z0), V(x0, h, z0), V(x1, h, z0), b.w, h - y0)
      quad(o, V(x0, y0, z0), V(x0, y0, z1), V(x0, h, z1), V(x0, h, z0), b.l, h - y0)
      quad(roof, V(x0, h, z1), V(x1, h, z1), V(x1, h, z0), V(x0, h, z0), b.w, b.l)
    }
    return { walls: Object.entries(walls).map(([f, o]) => [f, geo(o)]), roof: geo(roof) }
  })
  for (const [f0, q] of built.walls) {
    const f = opt.swap?.[f0] ?? f0,
      glow = opt.glow?.[f] ?? 0
    const m = new T.Mesh(q, photo(f, { normal: 0.5, tint: glow ? '#ffffff' : opt.tint ?? '#ffffff', glow }))
    m.name = 'city ' + f
    g.add(m)
  }
  const r = new T.Mesh(built.roof, photo('concrete_floor_02', { normal: 0.3, tint: opt.roofTint ?? '#bdb8b0' }))
  r.name = 'city roofs'
  g.add(r)
  return g
}
// Fill a rectangle with blocks on a street grid, skipping a keep-out zone around the set.
// h(x, z) gives a height; facades are chosen per block from the list.
export function grid({ x0, x1, z0, z1, step = 22, street = 8, keep = () => false, facades, h, seed = 1, min = 0.6 }) {
  const out = []
  for (let x = x0; x < x1; x += step)
    for (let z = z0; z < z1; z += step) {
      const q = rand(x * 0.37 + z * 1.91 + seed)
      // Two or three buildings per block, side by side along x.
      const n = 1 + floor3(q)
      const bw = (step - street) / n
      for (let i = 0; i < n; i++) {
        const cx = x + street / 2 + bw * (i + 0.5),
          cz = z + step / 2
        const r = rand(cx * 3.1 + cz * 0.7 + seed)
        const w = bw * (0.86 + 0.14 * r),
          l = (step - street) * (min + (1 - min) * rand(cx + cz * 5.3 + seed))
        if (keep(cx, cz, w, l)) continue
        out.push({ x: cx, z: cz, w, l, h: h(cx, cz, r), f: facades[Math.floor(rand(cx * 9.7 + cz * 2.3 + seed) * facades.length)] })
      }
    }
  return out
}
const floor3 = (q) => (q < 0.35 ? 0 : q < 0.8 ? 1 : 2)

// ---------- Nature: hills and mountains on a height field ----------
// ridge(x, z) returns a height in metres; the mesh spans [x0,x1] x [z0,z1].
export function terrain(p, key, { x0, x1, z0, z1, n = 160, height, tex = 'aerial_grass_rock', tint = '#ffffff', normal = 0.6 }) {
  const g = cached('terrain:' + key, () => {
    const q = new T.PlaneGeometry(x1 - x0, z1 - z0, n, n)
    q.rotateX(-PI / 2)
    q.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
    const pos = q.attributes.position,
      uv = q.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i)
      pos.setY(i, height(x, z))
      uv.setXY(i, x, -z)
    }
    q.computeVertexNormals()
    return q
  })
  const o = new T.Mesh(g, photo(tex, { tint, normal }))
  o.name = 'terrain ' + key
  p.add(o)
  return o
}
// Smooth value noise for ridgelines.
export function noise(x, z) {
  const xi = Math.floor(x),
    zi = Math.floor(z),
    fx = x - xi,
    fz = z - zi,
    e = (t) => t * t * (3 - 2 * t),
    h = (a, b) => rand(a * 57.31 + b * 131.7)
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1)
  return a + (b - a) * e(fx) + (c - a) * e(fz) + (a - b - c + d) * e(fx) * e(fz)
}
export const fbm = (x, z, o = 5) => {
  let v = 0, a = 0.5, f = 1
  for (let i = 0; i < o; i++) (v += a * noise(x * f, z * f)), (a *= 0.5), (f *= 2.03)
  return v
}

// ---------- Water: sky-reflecting sea with rolling ripples ----------
export function water() {
  return cached('pwater', () => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const d = c.getContext('2d'),
      im = d.createImageData(512, 512)
    // Tileable ripple height from a sum of integer-period sines; normals from its slope.
    const H = (x, y) => {
      let v = 0
      for (let k = 0; k < 14; k++) {
        const a = rand(k) * TAU,
          f = 2 + Math.floor(rand(k * 7) * 9),
          fx = Math.round(Math.cos(a) * f),
          fy = Math.round(Math.sin(a) * f)
        v += Math.sin(((fx * x + fy * y) / 512) * TAU + rand(k * 3) * TAU) / (1 + Math.hypot(fx, fy) * 0.3)
      }
      return v
    }
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const dx = H(x + 1, y) - H(x - 1, y),
          dy = H(x, y + 1) - H(x, y - 1),
          l = Math.hypot(dx, dy, 2.2),
          i = (y * 512 + x) * 4
        im.data[i] = (-dx / l) * 127 + 128
        im.data[i + 1] = (-dy / l) * 127 + 128
        im.data[i + 2] = (2.2 / l) * 127 + 128
        im.data[i + 3] = 255
      }
    d.putImageData(im, 0, 0)
    const n = new T.CanvasTexture(c)
    n.wrapS = n.wrapT = T.RepeatWrapping
    n.repeat.set(220, 80)
    n.anisotropy = 8
    // Sky reflection: the day panorama on a full equirectangular canvas, haze below the horizon.
    const e = document.createElement('canvas')
    e.width = 2048
    e.height = 1024
    const q = e.getContext('2d')
    q.fillStyle = fogCol.sky_day
    q.fillRect(0, 0, 2048, 1024)
    q.drawImage(img.sky_day, 0, 0, 2048, 614)
    const env = new T.CanvasTexture(e)
    env.mapping = T.EquirectangularReflectionMapping
    env.colorSpace = T.SRGBColorSpace
    return new T.MeshPhongMaterial({
      color: '#1d5a86',
      specular: '#d8eaff',
      shininess: 90,
      normalMap: n,
      normalScale: new T.Vector2(0.35, 0.35),
      envMap: env,
      reflectivity: 0.42,
      combine: T.MixOperation,
    })
  })
}
