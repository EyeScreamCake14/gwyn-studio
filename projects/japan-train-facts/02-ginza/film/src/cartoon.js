// Cartoon look for the story 1 remake: clean, saturated surfaces painted by code in place of the photographed
// texture sets, and a gentle colour lift on flat materials. Lighting, shadows and post stay physically based,
// as in the reference style: a bright stylized 3D world with no ink lines on it, and inked 2D characters.
// Turned on by world.cartoon in timing.json. Every texture is seeded, so frames stay deterministic.
import * as T from 'three'
import { canvas, cached } from './world.js'

const { floor, min, max, round, PI } = Math

function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}
const hex = (c) => '#' + c.getHexString()
// Shift a colour's lightness by d (−1..1) in sRGB HSL.
function shade(color, d, ds = 0) {
  const c = new T.Color(color),
    h = {}
  c.getHSL(h, T.SRGBColorSpace)
  c.setHSL(h.h, min(1, max(0, h.s + ds)), min(1, max(0, h.l + d)), T.SRGBColorSpace)
  return hex(c)
}
function tex(c, repeat = true) {
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  return t
}
function paint(n, m, draw) {
  const c = canvas(n, m),
    q = c.getContext('2d')
  q.lineJoin = q.lineCap = 'round'
  draw(q, n, m)
  return c
}
function roundRect(q, x, y, w, h, r) {
  r = min(r, w / 2, h / 2)
  q.beginPath()
  q.moveTo(x + r, y)
  q.arcTo(x + w, y, x + w, y + h, r)
  q.arcTo(x + w, y + h, x, y + h, r)
  q.arcTo(x, y + h, x, y, r)
  q.arcTo(x, y, x + w, y, r)
  q.closePath()
}
// Speckle: small round marks in two tones, for floors that are never plain.
function speckle(q, n, m, r, count, colors, size = [1, 3]) {
  for (let i = 0; i < count; i++) {
    q.fillStyle = colors[floor(r() * colors.length)]
    q.beginPath()
    q.arc(r() * n, r() * m, size[0] + r() * (size[1] - size[0]), 0, 2 * PI)
    q.fill()
  }
}
// Wrap-safe drawing: repeat a drawing function at the eight neighbours so marks cross the tile edges cleanly.
function wrapped(q, n, m, fn) {
  for (const dx of [-n, 0, n]) for (const dy of [-m, 0, m]) {
    q.save()
    q.translate(dx, dy)
    fn()
    q.restore()
  }
}

// Dressed stone in level courses: rounded blocks, a light top edge and a darker lower edge, warm mortar.
function stone({ base = '#b9a98d', mortar = '#6f6252', courses = 4, seed = 3, moss = 0 } = {}) {
  return paint(512, 512, (q, n) => {
    const r = rng(seed)
    q.fillStyle = mortar
    q.fillRect(0, 0, n, n)
    const ch = n / courses
    for (let k = 0; k < courses; k++) {
      let x = -r() * ch
      while (x < n) {
        const w = ch * (1.2 + r() * 1.1),
          y = k * ch,
          tone = shade(base, (r() - 0.5) * 0.1, (r() - 0.5) * 0.05),
          blk = () => {
            roundRect(q, x + 3, y + 3, w - 6, ch - 6, 10)
            q.fillStyle = tone
            q.fill()
            q.fillStyle = shade(tone, 0.08)
            roundRect(q, x + 6, y + 5, w - 12, 7, 4)
            q.fill()
            q.fillStyle = shade(tone, -0.1)
            roundRect(q, x + 6, y + ch - 13, w - 12, 7, 4)
            q.fill()
          }
        if (x + w > n) {
          q.save()
          q.translate(-n, 0)
          blk()
          q.restore()
        }
        blk()
        x += w
      }
    }
    if (moss) speckle(q, n, n, r, 60 * moss, ['#6f9a3c', '#86ad49'], [4, 14])
    speckle(q, n, n, r, 300, [shade(base, -0.12), shade(base, 0.1)], [0.8, 2])
  })
}
// Planks: long boards with joints and a few grain strokes. vertical turns them for walls.
function planks({ base = '#b07a4a', boards = 8, seed = 5, vertical = false, battens = false } = {}) {
  const c = paint(512, 512, (q, n) => {
    const r = rng(seed),
      bh = n / boards
    for (let k = 0; k < boards; k++) {
      const tone = shade(base, (r() - 0.5) * 0.1, (r() - 0.5) * 0.06)
      q.fillStyle = tone
      q.fillRect(0, k * bh, n, bh)
      q.strokeStyle = shade(tone, -0.08)
      q.lineWidth = 1.5
      for (let g = 0; g < 3; g++) {
        const y = k * bh + bh * (0.25 + r() * 0.5)
        q.beginPath()
        q.moveTo(0, y)
        q.bezierCurveTo(n * 0.3, y + (r() - 0.5) * 6, n * 0.7, y + (r() - 0.5) * 6, n, y)
        q.stroke()
      }
      q.fillStyle = shade(base, -0.22)
      q.fillRect(0, k * bh, n, 3)
      const butt = r() * n
      q.fillRect(butt, k * bh, 3, bh)
    }
    if (battens) {
      q.fillStyle = shade(base, -0.18)
      for (let x = 0; x < n; x += n / 4) q.fillRect(x, 0, 14, n)
      q.fillStyle = shade(base, -0.05)
      for (let x = 0; x < n; x += n / 4) q.fillRect(x + 2, 0, 4, n)
    }
  })
  if (!vertical) return c
  return paint(512, 512, (q, n) => {
    q.translate(n / 2, n / 2)
    q.rotate(PI / 2)
    q.drawImage(c, -n / 2, -n / 2)
  })
}
// Japanese roof tiles: rows of round-topped tiles with a shadow under each row.
function tiles({ base = '#6d7c8f', rows = 8, seed = 7 } = {}) {
  return paint(512, 512, (q, n) => {
    const r = rng(seed),
      rh = n / rows,
      cw = n / 8
    q.fillStyle = shade(base, -0.18)
    q.fillRect(0, 0, n, n)
    for (let k = 0; k < rows; k++)
      for (let i = 0; i < 9; i++) {
        const x = i * cw - (k % 2) * cw * 0.5,
          y = k * rh,
          tone = shade(base, (r() - 0.5) * 0.06)
        roundRect(q, x + 2, y, cw - 4, rh - 4, cw / 2.4)
        q.fillStyle = tone
        q.fill()
        q.fillStyle = shade(tone, 0.1)
        roundRect(q, x + cw * 0.3, y + 3, cw * 0.18, rh - 12, 4)
        q.fill()
      }
  })
}
// Grass: saturated green with tufts and lighter flecks.
function grass({ base = '#7fb348', seed = 9 } = {}) {
  return paint(512, 512, (q, n) => {
    const r = rng(seed)
    q.fillStyle = base
    q.fillRect(0, 0, n, n)
    for (let i = 0; i < 520; i++) {
      const x = r() * n,
        y = r() * n,
        h = 6 + r() * 9
      q.strokeStyle = r() < 0.5 ? shade(base, -0.12, 0.05) : shade(base, 0.09)
      q.lineWidth = 2
      wrapped(q, n, n, () => {
        q.beginPath()
        q.moveTo(x, y)
        q.lineTo(x - 3, y - h)
        q.moveTo(x, y)
        q.lineTo(x + 3, y - h * 0.8)
        q.stroke()
      })
    }
  })
}
// Ground with pebbles: road, gravel, sand, soil and mud differ in colour and pebble count.
function ground({ base = '#d8b98a', pebbles = 260, size = [2, 6], seed = 11, strata = 0, mottle = 0 } = {}) {
  return paint(512, 512, (q, n) => {
    const r = rng(seed)
    q.fillStyle = base
    q.fillRect(0, 0, n, n)
    // Soft irregular patches (no regular bands, which read as corrugated sheet from a distance).
    if (mottle) blots(q, n, r, mottle, base)
    for (let s = 0; s < strata; s++) {
      q.fillStyle = shade(base, s % 2 ? 0.06 : -0.07)
      const y = (s + 0.3 * r()) * (n / strata)
      q.fillRect(0, y, n, n / strata / 2.5)
    }
    for (let i = 0; i < pebbles; i++) {
      const x = r() * n,
        y = r() * n,
        rad = size[0] + r() * (size[1] - size[0]),
        tone = shade(base, (r() - 0.45) * 0.3)
      wrapped(q, n, n, () => {
        q.fillStyle = shade(tone, -0.12)
        q.beginPath()
        q.ellipse(x + 1, y + 1.5, rad, rad * 0.8, 0, 0, 2 * PI)
        q.fill()
        q.fillStyle = tone
        q.beginPath()
        q.ellipse(x, y, rad, rad * 0.8, 0, 0, 2 * PI)
        q.fill()
      })
    }
  })
}
// Large soft blots a little lighter or darker than the base, wrap-safe, in random directions.
function blots(q, n, r, count, base) {
  for (let i = 0; i < count; i++) {
    const x = r() * n,
      y = r() * n,
      a = 18 + r() * 46,
      b = a * (0.45 + r() * 0.4),
      rot = r() * PI,
      tone = shade(base, (r() - 0.5) * 0.09)
    q.fillStyle = tone
    wrapped(q, n, n, () => {
      q.beginPath()
      q.ellipse(x, y, a, b, rot, 0, 2 * PI)
      q.fill()
    })
  }
}
// Earth-and-rubble fill seen in plan: a neutral grey-brown hard clay (土丹, the embankment's core) packed with irregular
// paler rubble stones, each with a dark lower edge and a lighter top. No bands or ribs. The clay is warm and low in chroma
// (lit about L* 66, C* 8): a blue-slate clay took the blue sky fill and read as dark water with foam in shade, and the
// warm fill now turns its shade the plum grey of the shaded paving. (The cut facing stones stay the brightest masonry.)
function rubble({ base = '#77716d', stones = ['#918d88', '#9a9690', '#898581', '#948f89', '#a29e98'], count = 95, size = [10, 26], seed = 23 } = {}) {
  return paint(512, 512, (q, n) => {
    const r = rng(seed)
    q.fillStyle = base
    q.fillRect(0, 0, n, n)
    blots(q, n, r, 26, base)
    speckle(q, n, n, r, 260, [shade(base, -0.08), shade(base, 0.06)], [1, 3])
    for (let i = 0; i < count; i++) {
      const x = r() * n,
        y = r() * n,
        rad = size[0] + r() * (size[1] - size[0]),
        k = 6 + floor(r() * 4),
        rot = r() * 2 * PI,
        tone = stones[floor(r() * stones.length)],
        pts = []
      for (let j = 0; j < k; j++) {
        const a = rot + (j / k) * 2 * PI,
          rr = rad * (0.7 + r() * 0.35)
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.8])
      }
      const poly = (dx, dy, s = 1) => {
        q.beginPath()
        pts.forEach(([px, py], j) => (j ? q.lineTo(x + dx + px * s, y + dy + py * s) : q.moveTo(x + dx + px * s, y + dy + py * s)))
        q.closePath()
        q.fill()
      }
      wrapped(q, n, n, () => {
        q.fillStyle = shade(base, -0.08)
        poly(1.5, 2.5)
        q.fillStyle = tone
        poly(0, 0)
        q.fillStyle = shade(tone, 0.035)
        poly(-rad * 0.15, -rad * 0.18, 0.55)
      })
    }
  })
}
// Smooth plaster or concrete, with optional panel joints and tie holes.
function slab({ base = '#efe6d6', joints = 0, holes = false, seed = 13 } = {}) {
  return paint(512, 512, (q, n) => {
    const r = rng(seed)
    q.fillStyle = base
    q.fillRect(0, 0, n, n)
    speckle(q, n, n, r, 180, [shade(base, -0.04), shade(base, 0.03)], [3, 10])
    if (joints) {
      q.fillStyle = shade(base, -0.15)
      for (let k = 0; k < joints; k++) {
        q.fillRect(0, (k * n) / joints, n, 3)
        q.fillRect((k * n) / joints, 0, 3, n)
      }
    }
    if (holes)
      for (let x = n / 8; x < n; x += n / 4)
        for (let y = n / 8; y < n; y += n / 4) {
          q.fillStyle = shade(base, -0.2)
          q.beginPath()
          q.arc(x, y, 4, 0, 2 * PI)
          q.fill()
        }
  })
}
// Corrugated sheet: vertical ribs.
function ribs({ base = '#eef0ee', count = 24 } = {}) {
  return paint(256, 256, (q, n) => {
    for (let i = 0; i < count; i++) {
      const g = q.createLinearGradient((i * n) / count, 0, ((i + 1) * n) / count, 0)
      g.addColorStop(0, shade(base, -0.12))
      g.addColorStop(0.5, shade(base, 0.04))
      g.addColorStop(1, shade(base, -0.12))
      q.fillStyle = g
      q.fillRect((i * n) / count, 0, n / count + 1, n)
    }
  })
}
// Tower facades: a clean window grid. cols and floors are per texture tile.
function facade({ wall = '#dfe6ee', glass = '#5f9fd6', cols = 14, floors = 8, band = 0.22, seed = 17, ribbon = false } = {}) {
  return paint(1024, 1024, (q, n) => {
    const r = rng(seed),
      cw = n / cols,
      fh = n / floors
    q.fillStyle = wall
    q.fillRect(0, 0, n, n)
    for (let f = 0; f < floors; f++)
      for (let c = 0; c < (ribbon ? 1 : cols); c++) {
        const x = ribbon ? 0 : c * cw + cw * 0.12,
          w = ribbon ? n : cw * 0.76,
          y = f * fh + fh * band,
          h = fh * (1 - band - 0.1),
          g = q.createLinearGradient(x, y, x + w * 0.6, y + h)
        const lit = r() < 0.08
        g.addColorStop(0, lit ? '#fff3c4' : shade(glass, 0.16))
        g.addColorStop(1, lit ? '#f2d48a' : shade(glass, -0.08))
        q.fillStyle = g
        q.fillRect(x, y, w, h)
        q.fillStyle = 'rgba(255,255,255,0.35)'
        q.fillRect(x + w * 0.08, y + h * 0.1, w * 0.12, h * 0.8)
        if (ribbon) {
          q.fillStyle = shade(wall, -0.1)
          for (let k = 0; k < cols; k++) q.fillRect((k * n) / cols, y, 5, h)
        }
      }
    q.fillStyle = shade(wall, -0.12)
    for (let f = 0; f < floors; f++) q.fillRect(0, f * fh, n, 4)
  })
}

// Photographed texture sets mapped to their painted replacements.
const PAINT = {
  paving: () => slab({ base: '#b9b1a5', joints: 4, seed: 21 }),
  japanese_stone_wall: () => stone(),
  mossy_stone_wall: () => stone({ base: '#b9b4a0', moss: 1, seed: 4 }),
  grass_ground: () => grass(),
  gravel_stones: () => ground({ base: '#b9b0a4', pebbles: 900, size: [3, 7], seed: 12 }),
  dirt: () => ground({ base: '#d2a96d', pebbles: 160, size: [2, 5] }),
  damp_beach_sand: () => ground({ base: '#e2c891', pebbles: 60, size: [1.5, 3], seed: 14 }),
  wood_planks_grey: () => planks({ base: '#b9875a' }),
  japanese_wooden_wall: () => planks({ base: '#8a5a3a', vertical: true, battens: true, boards: 10, seed: 6 }),
  clay_plaster: () => slab({ base: '#f4ecdc' }),
  grey_roof_tiles: () => tiles(),
  excavated_soil_wall: () => ground({ base: '#c98f55', pebbles: 140, size: [2, 6], mottle: 34, seed: 15 }),
  // Present-day only: the excavated embankment's clay-and-rubble core (no photographed source; painted in cartoon mode).
  embankment_core: () => rubble(),
  // Present-day pit floor: grey-brown silt of the old seabed, so the ochre pit walls are the only orange in the dig.
  brown_mud_02: () => ground({ base: '#9d958c', pebbles: 90, size: [2, 6], mottle: 20, seed: 16 }),
  concrete_wall_009: () => slab({ base: '#a39d93', joints: 2, holes: true }),
  corrugated_iron_03: () => ribs({ base: '#dfe4e8' }),
  asphalt_02: () => ground({ base: '#5d6570', pebbles: 400, size: [0.8, 2], seed: 18 }),
  exterior_wall_cladding_03: () => planks({ base: '#d9dde2', boards: 6, seed: 19 }),
  facade001: () => facade({ wall: '#b9c6d4', glass: '#4f95d4', cols: 14, floors: 8, band: 0.12 }),
  facade006: () => facade({ wall: '#dcd6c8', glass: '#5a98d0', cols: 28, floors: 7, ribbon: true, band: 0.3 }),
  facade021a: () => facade({ wall: '#e2c79c', glass: '#5d8fc0', cols: 18, floors: 10, band: 0.3 }),
  facade005: () => facade({ wall: '#3b4f66', glass: '#3f7fbf', cols: 12, floors: 7, band: 0.1 }),
}
export const cartoonIds = Object.keys(PAINT)
export function paintedSet(id) {
  if (!PAINT[id]) return null
  return cached('cartoon:' + id, () => ({ map: tex(PAINT[id]()) }))
}
// A caller's tint darkens the painted colours at half strength, so variants (wet stone, dark wood) still read.
export function cartoonTint(tint) {
  return new T.Color('#ffffff').lerp(new T.Color(tint), 0.35)
}

// Scanned models keep their shape but take a clean flat colour per model.
const MODEL = {
  modular_wooden_pier: '#9a6a42',
  coast_rocks_05: '#a39e93',
  rock_moss_set_01: '#8f9a6a',
  grass_medium_01: '#74b046',
  shrub_02: '#4f9a42',
  concrete_road_barrier_02: '#eceae4',
  modular_chainlink_fence: '#a7b0b6',
}
export function cartoonModelMaterial(id) {
  const color = MODEL[id]
  return color ? cached('cartoon-model:' + id, () => new T.MeshStandardMaterial({ color, roughness: 0.85 })) : null
}

// Lift flat material colours toward the reference's clean saturated palette, once per material.
const lifted = new WeakSet()
export function cartoonize(scene) {
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.inked || o.name === 'sky') return
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || lifted.has(m) || !m.color || m.isShaderMaterial || m.transparent) continue
      lifted.add(m)
      if (m.map) continue
      const h = {}
      m.color.getHSL(h, T.SRGBColorSpace)
      m.color.setHSL(h.h, min(1, h.s * 1.25 + 0.06), min(0.82, h.l), T.SRGBColorSpace)
      if (m.metalness > 0.5) m.metalness = 0.5
    }
  })
}

// Painted sky: a clean vertical gradient from a periwinkle zenith to a pale horizon, measured from the reference
// (open sky about RGB 126,140,197 high up and 165,175,215 near the horizon). Drawn without tone mapping so the
// colours land as painted; the same dome lights the scene, which gives cool, coloured shade.
// opt.soft (off by default; the map's sky passes it): the pow(h, power) ramp has an infinite slope at the horizon,
// which draws a crisp line along it wherever the ground below meets the sky without cover (a tipped map's far land
// ending short of the horizon). Below elevation sine h = soft the ramp is replaced by the quadratic that starts at
// the horizon colour with a finite slope and meets the pow curve with the same value and slope at h = soft.
export function skyDome(opt = {}) {
  const zenith = new T.Color(opt.zenith ?? '#5872c6'),
    horizon = new T.Color(opt.horizon ?? '#abbce7'),
    ground = new T.Color(opt.ground ?? '#8c7f98'),
    // Thin wisps: [azimuth°, elevation°, length°, width°, opacity]. Seeded positions, a few only, as in the reference.
    wisps = (opt.wisps ?? [
      [205, 24, 26, 1.6, 0.7],
      [150, 33, 18, 1.2, 0.6],
      [262, 16, 30, 1.4, 0.65],
      [95, 21, 22, 1.3, 0.6],
    ]).slice(0, 6)
  while (wisps.length < 6) wisps.push([0, -90, 1, 1, 0])
  const soft = opt.soft
      ? `
      uniform float soft;
      float skyRamp(float h){ h = clamp(h,0.0,1.0); if (h >= soft) return pow(h, power);
        float t = h / soft; return pow(soft, power) * ((2.0 - power) * t - (1.0 - power) * t * t); }`
      : '',
    ramp = opt.soft ? 'skyRamp(h)' : 'pow(clamp(h,0.0,1.0), power)'
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      zenith: { value: zenith },
      horizon: { value: horizon },
      ground: { value: ground },
      power: { value: opt.power ?? 0.35 },
      ...(opt.soft ? { soft: { value: opt.soft } } : {}),
      wisp: { value: wisps.map(([a, e, l, w, o]) => new T.Vector4((a * PI) / 180, (e * PI) / 180, (l * PI) / 180 / 2, o)) },
      wispW: { value: wisps.map(([, , , w]) => (w * PI) / 180 / 2) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform float power;
      uniform vec4 wisp[6]; uniform float wispW[6]; varying vec3 vDir;${soft}
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = h > 0.0 ? mix(horizon, zenith, ${ramp}) : mix(horizon, ground, clamp(-h*4.0,0.0,1.0));
        float az = atan(d.x, -d.z); float el = asin(clamp(h,-1.0,1.0));
        for (int i = 0; i < 6; i++) {
          float da = az - wisp[i].x; da = atan(sin(da), cos(da));
          float u = da * cos(el) / wisp[i].z; float v = (el - wisp[i].y) / wispW[i];
          float k = exp(-u*u*2.0) * exp(-v*v*3.0) * (0.75 + 0.25*sin(da*40.0 + float(i)));
          c = mix(c, vec3(1.0), clamp(k * wisp[i].w, 0.0, 1.0));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const o = new T.Mesh(new T.SphereGeometry(1, 64, 32), m)
  o.name = 'sky'
  o.frustumCulled = false
  o.renderOrder = -1
  return o
}
