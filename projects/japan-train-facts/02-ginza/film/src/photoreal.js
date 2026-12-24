import { lensPass, lensQuality } from './lens.js'
// Step 4 · World generation. A physically based Three.js world for the inked CLYDE cast.
// Everything is a function of the frame and fixed seeds, so direct seeks match sequential renders.
// External files load only from assets/world and must be declared in the plan's world.assets.
import { Sky } from 'three/addons/objects/Sky.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { CSM } from 'three/addons/csm/CSM.js'
import { CSMShader } from 'three/addons/csm/CSMShader.js'
import {
  T,
  V,
  adopt,
  cached,
  canvas,
  texture,
  rand,
  clamp,
  mix,
  PI,
  TAU,
  floor,
  sin,
  cos,
  max,
  min,
  look,
  useLook,
  toon,
  painter,
} from './world.js'
import { drawToon } from './toonpost.js'
import { paintedSet, cartoonTint, cartoonModelMaterial, cartoonize, skyDome } from './cartoon.js'
// Story 1 cartoon remake: world.cartoon swaps photographed surfaces, scanned-model textures and the photographed sky
// for clean painted ones, and lifts flat colours. Lighting, shadows and post stay physically based.
const cartoonOn = () => plan?.world?.cartoon === true
import { TOON } from './worldplan.js'

let renderer = null,
  size = [540, 960],
  plan = null,
  pipe = null
const files = new Map(),
  envs = new Map()

const tones = {
  neutral: T.NeutralToneMapping,
  agx: T.AgXToneMapping,
  aces: T.ACESFilmicToneMapping,
}

// Called once by film.js after the renderer exists. w and h already include supersampling.
// quality 'draft' skips ambient occlusion, multisampling and supersampling for fast motion checks.
// quality 'still' path traces each frame (render.mjs --still, src/pathtrace.js). Deliver films only at 'final'.
let draft = false,
  still = null,
  ss = 1
export function bindRenderer(r, w, h, quality = 'final', opt = {}) {
  renderer = r
  size = [w, h]
  ss = opt.supersample ?? 1
  draft = quality === 'draft'
  still = quality === 'still' ? { samples: opt.samples ?? 128, bounces: opt.bounces ?? 6 } : null
  r.shadowMap.type = T.PCFSoftShadowMap
}

// Render scale for photoreal films. Each output pixel averages a 2×2 block by default, which removes the
// shimmer of fine texture and specular detail that multisampling alone leaves. Stylized films stay at 1.
// Toon frames are flat colour and ink, so they stay at 1 unless world.post.supersample asks for more.
export function supersampling(film, quality = 'final') {
  const w = film?.world
  if (quality === 'draft' || !['photoreal', 'toon'].includes(w?.look)) return 1
  return w.post?.supersample ?? (w.look === 'toon' ? 1 : 2)
}

// Resolve a project path to the served file or to the data URL that pack.mjs embedded in the viewer.
function locate(path) {
  if (typeof window === 'undefined') return path
  const base = new URL('./', location.href).href,
    full = new URL(path, location.href).href,
    key = full.startsWith(base) ? decodeURIComponent(full.slice(base.length)) : path
  return window.worldFiles?.[key] ?? full
}

// Load every declared file before the first frame. Shot factories then read them synchronously.
let tracer = null
export async function preloadWorld(film) {
  plan = film
  useLook(film.world?.look)
  // A variable path keeps the path tracer out of the offline viewer bundle.
  const lib = './pathtrace.js'
  if (still) tracer = await import(lib)
  const assets = film.world?.assets ?? []
  if (!assets.length) return
  const manager = new T.LoadingManager()
  manager.setURLModifier(locate)
  const hdr = new HDRLoader(manager),
    tex = new T.TextureLoader(manager),
    gltf = new GLTFLoader(manager)
  await Promise.all(
    assets.flatMap((a) =>
      a.files
        .filter((f) =>
          ['environment', 'color', 'normal', 'arm', 'roughness', 'ao', 'height', 'model'].includes(f.role),
        )
        .map(async (f) => {
          const url = './' + f.path
          let value
          if (f.role === 'environment') {
            value = await hdr.loadAsync(url)
            value.mapping = T.EquirectangularReflectionMapping
          } else if (f.role === 'model') value = await gltf.loadAsync(url)
          else {
            value = await tex.loadAsync(url)
            value.colorSpace = f.role === 'color' ? T.SRGBColorSpace : T.NoColorSpace
            value.wrapS = value.wrapT = T.RepeatWrapping
            value.anisotropy = min(8, renderer?.capabilities.getMaxAnisotropy() ?? 1)
          }
          files.set(a.id + ':' + f.role, value)
        }),
    ),
  )
}

function file(id, role, required = true) {
  const v = files.get(id + ':' + role)
  if (!v && required)
    throw Error('World asset ' + id + ' has no loaded ' + role + ' file. Declare it in world.assets.')
  return v
}

// Azimuth is measured clockwise from true north. Scene north is −z and east is +x unless world.north turns it.
export function sunVector(elevation, azimuth, north = plan?.world?.north ?? 0) {
  const e = (elevation * PI) / 180,
    a = ((azimuth - north) * PI) / 180
  return V(cos(e) * sin(a), sin(e), -cos(e) * cos(a)).normalize()
}

function sunColor(elevation) {
  const k = clamp(elevation / 25)
  return new T.Color('#ff9a52').lerp(new T.Color('#fff3e2'), k)
}

// Build a physically lit scene and make it the active world for screen(), camera(), player() and guards.
export function realWorld(opt = {}) {
  const w = plan?.world ?? {},
    sunSpec = opt.sun ?? w.sun ?? { elevation: 35, azimuth: 200 },
    sky = { turbidity: 3, rayleigh: 1.2, mie: 0.004, g: 0.82, ...w.sky, ...opt.sky },
    shadow = { area: 30, center: [0, 0, 0], map: 2048, ...w.shadow, ...opt.shadow },
    post = opt.post === false ? false : { ao: 1, bloom: 0.12, ...w.post, ...opt.post }
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(opt.fov ?? 50, 9 / 16, opt.near ?? 0.05, opt.far ?? 6000),
    dir = sunVector(sunSpec.elevation, sunSpec.azimuth)
  // Sky and image-based light. A matching HDRI can replace both.
  const hdri = cartoonOn() ? null : (opt.hdri ?? w.hdri)
  const dome = new Sky()
  dome.name = 'sky'
  dome.scale.setScalar(5000)
  const u = dome.material.uniforms
  u.turbidity.value = sky.turbidity
  u.rayleigh.value = sky.rayleigh
  u.mieCoefficient.value = sky.mie
  u.mieDirectionalG.value = sky.g
  u.sunPosition.value.copy(dir)
  const warnings = []
  let hdriInfo = null
  if (hdri) {
    const map = file(hdri, 'environment'),
      fixed = opt.hdriRotation ?? w.hdriRotation,
      found = hdriSun(map),
      keep = (opt.hdriSun ?? w.hdriSun) === 'keep',
      lit = keep ? { map, energy: 0 } : clampSun(map, found)
    scene.background = map
    // The lighting copy has its sun disc and aureole taken out, so the shadowed key light is the only sun.
    scene.environment = environment('hdri:' + hdri + (keep ? ':keep' : ':clamp'), () => lit.map)
    hdriInfo = { map, lit: lit.map, found, energy: lit.energy, color: lit.color }
    // A clear sun puts well over a third of the light on level ground. Less means the capture clipped it.
    if (found && !keep && (lit.energy * sin((found.elevation * PI) / 180)) / found.sky < 0.35)
      warnings.push({
        name: 'world sun',
        message:
          'HDRI ' +
          hdri +
          ' has a weak or clipped sun. Set world.sunIntensity by matching shadow contrast in the reference photographs.',
      })
    // By default turn the photographed sky so its sun stands behind the planned key light.
    let turn = fixed === undefined ? 0 : (fixed * PI) / 180
    if (fixed === undefined && found) {
      turn = Math.atan2(dir.x, dir.z) - Math.atan2(found.dir.x, found.dir.z)
      if (Math.abs(found.elevation - sunSpec.elevation) > 12)
        warnings.push({
          name: 'world sun',
          message:
            'HDRI ' +
            hdri +
            ' has its sun at ' +
            found.elevation.toFixed(1) +
            '° but world.sun is ' +
            sunSpec.elevation +
            '°. Choose a matching sky or set world.hdriRotation after checking the light by eye.',
        })
    }
    scene.backgroundRotation.set(0, turn, 0)
    scene.environmentRotation.set(0, turn, 0)
    scene.backgroundIntensity = opt.backgroundIntensity ?? w.backgroundIntensity ?? 1
  } else if (cartoonOn()) {
    const painted = skyDome(w.cartoonSky)
    painted.scale.setScalar(4000)
    scene.add(painted)
    scene.environment = environment('cartoon-sky:' + JSON.stringify(w.cartoonSky ?? {}), () => {
      const s = new T.Scene(),
        d = skyDome(w.cartoonSky)
      d.scale.setScalar(100)
      s.add(d)
      return s
    })
  } else {
    scene.add(dome)
    scene.environment = environment('sky:' + [dir.toArray(), Object.values(sky)].join(), () => {
      // Light from the sky dome only. The sun disc is left out because the shadowed key light carries it.
      const s = new T.Scene(),
        d = new Sky(),
        disc = /L0 \+= \( vSunE \* 19000\.0 \* Fex \) \* sundisk;/
      if (!disc.test(d.material.fragmentShader))
        throw Error('Sky shader changed. Recheck the sun disc removal.')
      d.material.fragmentShader = d.material.fragmentShader.replace(disc, '')
      d.scale.setScalar(1000)
      Object.entries(u).forEach(
        ([k, v]) => d.material.uniforms[k].value?.copy?.(v.value) ?? (d.material.uniforms[k].value = v.value),
      )
      s.add(d)
      return s
    })
  }
  scene.environmentIntensity = opt.environment ?? w.environment ?? 0.85
  // Key light from the sun, with shadows fitted to the action area.
  // Direct sun fades near the horizon as the light path through the air lengthens.
  // With a photographed sky the default key light carries exactly the energy taken out of the HDRI, in its colour.
  const fade = clamp(1 - Math.exp(-(sunSpec.elevation + 1) / 7)),
    given = opt.sunIntensity ?? w.sunIntensity,
    matched = given === undefined && hdriInfo?.energy > 0,
    sun = new T.DirectionalLight(
      matched ? hdriInfo.color : sunColor(sunSpec.elevation),
      matched ? hdriInfo.energy * scene.environmentIntensity : (given ?? 8) * fade,
    )
  const c = V(...shadow.center)
  sun.position.copy(c).addScaledVector(dir, 300)
  sun.target.position.copy(c)
  sun.castShadow = sunSpec.elevation > 0
  sun.shadow.mapSize.setScalar(draft ? min(1024, shadow.map) : shadow.map)
  Object.assign(sun.shadow.camera, {
    left: -shadow.area / 2,
    right: shadow.area / 2,
    top: shadow.area / 2,
    bottom: -shadow.area / 2,
    near: 1,
    far: 700,
  })
  sun.shadow.bias = shadow.bias ?? -0.0002
  sun.shadow.normalBias = shadow.normalBias ?? 0.03
  sun.shadow.camera.updateProjectionMatrix()
  // Cascaded shadows for wide views: several shadow maps split along the view, sharp near the camera and
  // still present on far hills. The cascade lights replace the single key light in the scene.
  let csm = null
  if ((shadow.cascades ?? 1) > 1 && sun.castShadow) {
    // CSM swaps two lighting chunks for every material. Put the stock chunks back so only cascade materials
    // (see cascade() below) use its version and every other scene keeps its exact look.
    const stock = ['lights_fragment_begin', 'lights_pars_begin'].map((k) => [k, T.ShaderChunk[k]])
    csm = new CSM({
      camera: cam,
      parent: scene,
      cascades: shadow.cascades,
      maxFar: shadow.far ?? 250,
      mode: 'practical',
      shadowMapSize: draft ? min(1024, shadow.map) : shadow.map,
      shadowBias: shadow.bias ?? -0.0002,
      lightDirection: dir.clone().negate(),
      lightIntensity: sun.intensity,
      lightMargin: shadow.margin ?? 200,
      lightFar: (shadow.margin ?? 200) + 2 * (shadow.far ?? 250),
    })
    stock.forEach(([k, v]) => (T.ShaderChunk[k] = v))
    csm.fade = true
    for (const l of csm.lights) {
      l.color.copy(sun.color)
      l.shadow.normalBias = sun.shadow.normalBias
    }
    csm.updateFrustums()
  } else scene.add(sun, sun.target)
  // Aerial perspective. Match the colour to the horizon in the reference photographs.
  const fog = { density: 0.0011, color: sunSpec.elevation < 8 ? '#d9b9a0' : '#b9c8d6', ...w.fog, ...opt.fog }
  if (fog.density > 0) scene.fog = new T.FogExp2(fog.color, fog.density)
  // Toon materials take no image-based light, so a sky-and-ground fill stands in for it in the shade.
  const toonLook = look === 'toon'
  if (toonLook) {
    const fill = new T.HemisphereLight(
      fog.color,
      '#8a7358',
      TOON_FILL * scene.environmentIntensity * (opt.fill ?? w.toon?.fill ?? TOON.fill),
    )
    fill.name = 'toon fill'
    scene.add(fill)
  }
  scene.userData.photoreal = {
    toon: toonLook,
    exposure: opt.exposure ?? w.exposure ?? 1,
    toneMapping: opt.toneMapping ?? w.toneMapping ?? 'neutral',
    post,
    ticks: [],
    sun,
    dir,
    warnings,
    csm,
    // opt-in (shadow.steadyFov or steadyShadows()): fit the cascades to this field of view, see cascade()
    steadyFov: shadow.steadyFov,
    hdri: hdriInfo,
    sky: hdri ? null : dome,
    lit: new WeakSet(),
  }
  adopt(scene, cam)
  return { scene, cam, sun, dir, tick: (fn) => scene.userData.photoreal.ticks.push(fn) }
}

// Find the sun in an equirectangular HDRI: the brightest texel, if it clearly outshines the sky.
// sky is the irradiance the whole upper hemisphere, sun included, puts on level ground, in the HDRI's own units.
// Overcast skies return null and keep their authored rotation.
const suns = new WeakMap()
function texels(tex) {
  const { data, width: W, height: H } = tex.image,
    half = data instanceof Uint16Array,
    get = half ? (k) => T.DataUtils.fromHalfFloat(data[k]) : (k) => data[k]
  return { data, W, H, half, get, lum: (i) => 0.2126 * get(i) + 0.7152 * get(i + 1) + 0.0722 * get(i + 2) }
}
const texelDir = (r, c, W, H) => {
  const el = (0.5 - (r + 0.5) / H) * PI,
    phi = ((c + 0.5) / W - 0.5) * TAU
  return [cos(el) * cos(phi), sin(el), cos(el) * sin(phi), el]
}
export function hdriSun(tex) {
  if (suns.has(tex)) return suns.get(tex)
  const { W, H, lum } = texels(tex)
  let best = 0,
    at = 0,
    sum = 0,
    sky = 0
  for (let r = 0; r < H; r++) {
    const el = (0.5 - (r + 0.5) / H) * PI,
      w = el > 0 ? (TAU / W) * (PI / H) * cos(el) * sin(el) : 0
    for (let c = 0; c < W; c++) {
      const i = r * W + c,
        l = lum(i * 4)
      sum += l
      sky += l * w
      if (l > best) {
        best = l
        at = i
      }
    }
  }
  let out = null
  if (best > 30 * (sum / (W * H))) {
    const [x, y, z, el] = texelDir(floor(at / W), at % W, W, H)
    out = { elevation: (el * 180) / PI, dir: V(x, y, z), peak: best, sky }
  }
  suns.set(tex, out)
  return out
}

// A lighting copy of a photographed sky with the sun taken out. Inside `radius` degrees of the sun every texel
// brighter than the surrounding ring is scaled down to the ring's brightness, keeping its hue.
// energy is the removed irradiance on a surface facing the sun and color its normalised colour,
// so a DirectionalLight of that intensity and colour puts the same light back with a proper shadow.
const clamps = new WeakMap()
export function clampSun(tex, found = hdriSun(tex), radius = 3) {
  if (!found) return { map: tex, energy: 0 }
  if (clamps.has(tex)) return clamps.get(tex)
  const { data, W, H, half, get, lum } = texels(tex),
    out = data.slice(),
    put = half ? (k, v) => (out[k] = T.DataUtils.toHalfFloat(v)) : (k, v) => (out[k] = v),
    s = found.dir,
    inner = cos((radius * PI) / 180),
    outer = cos((2 * radius * PI) / 180),
    span = (2 * radius) / 180,
    rows = [
      max(0, floor((0.5 - found.elevation / 180 - span) * H)),
      min(H - 1, floor((0.5 - found.elevation / 180 + span) * H) + 1),
    ],
    each = (fn) => {
      for (let r = rows[0]; r <= rows[1]; r++)
        for (let c = 0; c < W; c++) {
          const [x, y, z, el] = texelDir(r, c, W, H)
          fn((r * W + c) * 4, x * s.x + y * s.y + z * s.z, (TAU / W) * (PI / H) * cos(el))
        }
    }
  let ring = 0,
    n = 0
  each((k, d) => {
    if (d < inner && d >= outer) {
      ring += lum(k)
      n++
    }
  })
  ring /= max(1, n)
  const rgb = [0, 0, 0]
  each((k, d, dw) => {
    const l = lum(k)
    if (d < inner || l <= ring) return
    const keep = ring / l
    for (let j = 0; j < 3; j++) {
      const v = get(k + j)
      rgb[j] += v * (1 - keep) * dw
      put(k + j, v * keep)
    }
  })
  const map = new T.DataTexture(out, W, H, T.RGBAFormat, tex.type)
  for (const k of ['mapping', 'colorSpace', 'flipY', 'minFilter', 'magFilter', 'generateMipmaps'])
    map[k] = tex[k]
  map.needsUpdate = true
  const energy = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2],
    result = {
      map,
      energy,
      color: energy > 0 ? new T.Color(...rgb.map((v) => v / energy)) : new T.Color(1, 1, 1),
    }
  clamps.set(tex, result)
  return result
}

function environment(key, make) {
  if (!envs.has(key)) {
    const pm = new T.PMREMGenerator(renderer),
      src = make()
    envs.set(key, (src.isScene ? pm.fromScene(src, 0, 0.1, 2000) : pm.fromEquirectangular(src)).texture)
    pm.dispose()
  }
  return envs.get(key)
}

// Ambient occlusion that ignores sprites, transparent effects and shadow proxies.
// GTAOPass builds its denoise noise with Math.random, so seed it to keep renders repeatable.
// Occlusion is soft, so with supersampling it is computed at the output resolution.
class WorldAO extends GTAOPass {
  setSize(w, h) {
    super.setSize(Math.round(w / ss), Math.round(h / ss))
  }
  _generateNoise(n) {
    const random = Math.random
    let k = 0x2545f491
    Math.random = () => (k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 4294967296
    try {
      return super._generateNoise(n)
    } finally {
      Math.random = random
    }
  }
  _overrideVisibility() {
    super._overrideVisibility()
    this.scene.traverse((o) => {
      if (o.visible && (o.isSprite || o.material?.transparent || o.userData.noAO)) {
        o.visible = false
        this._visibilityCache.push(o)
      }
    })
  }
}

function disposeComposition() {
  if (!pipe) return
  // Undo cutout settings if the same scene or a shared material is used without a lens.
  for (const [material, saved] of pipe.cutouts) {
    material.depthWrite = saved.depthWrite
    material.alphaTest = saved.alphaTest
    material.needsUpdate = true
  }
  pipe.composer.passes.forEach((p) => p.dispose?.())
  pipe.composer.dispose()
  pipe = null
}

// Draw one frame. Stylized scenes keep the original direct render.
export function present(scene, cam, f, dof) {
  const cfg = scene.userData.photoreal
  if (pipe?.lens && !dof) disposeComposition()
  if (look === 'toon') return presentToon(scene, cam, f, cfg)
  if (still)
    scene.traverse((o) => {
      if (o.userData.rasterEffect) throw Error(o.userData.rasterEffect + ' requires raster rendering')
    })
  if (!cfg) {
    renderer.toneMapping = T.NoToneMapping
    renderer.shadowMap.enabled = false
    if (dof) return compose(scene, cam, {}, dof, f)
    return renderer.render(scene, cam)
  }
  renderer.toneMapping = tones[cfg.toneMapping] ?? T.NeutralToneMapping
  renderer.toneMappingExposure = cfg.exposure
  renderer.shadowMap.enabled = true
  for (const fn of cfg.ticks) fn(f)
  if (still) return pathTrace(scene, cam, cfg)
  if (cartoonOn()) cartoonize(scene)
  if (cfg.csm) cascade(scene, cam, cfg)
  if (!cfg.post && !dof) return renderer.render(scene, cam)
  return compose(scene, cam, cfg.post || {}, dof, f)
}
function compose(scene, cam, post, dof, frame) {
  const quality = lensQuality(dof)
  // Key the pipe on the shot's own post settings too: a pipe kept from an earlier shot would carry that shot's
  // AO and bloom, so a frame's look would depend on where the render started.
  if (pipe?.scene !== scene || pipe.cam !== cam || pipe.quality !== quality || pipe.post !== post) {
    disposeComposition()
    const cutouts = new Map()
    const [w, h] = size,
      // Supersampling already smooths edges, so multisampling is only used at 1×.
      target = new T.WebGLRenderTarget(w, h, {
        type: T.HalfFloatType,
        samples: dof || draft || ss > 1 ? 0 : 4,
      }),
      composer = new EffectComposer(renderer, target)
    composer.setPixelRatio(1)
    composer.setSize(w, h)
    composer.addPass(new RenderPass(scene, cam))
    let lens
    // Both buffers keep their depth: the lens reads it, and the cast is depth-tested against the set (castOver).
    for (const buffer of [composer.readBuffer, composer.writeBuffer]) buffer.depthTexture = new T.DepthTexture(w, h)
    if (dof) {
      lens = lensPass(cam, w, h, dof)
      composer.addPass(lens)
    }
    if (post.ao && !draft) {
      const ao = new WorldAO(scene, cam, w, h)
      ao.blendIntensity = post.ao
      ao.updateGtaoMaterial({
        radius: post.aoRadius ?? 0.6,
        distanceFallOff: 1,
        thickness: 1,
        samples: 12,
      })
      composer.addPass(ao)
    }
    if (post.bloom) composer.addPass(new UnrealBloomPass(new T.Vector2(w, h), post.bloom, 0.4, 0.92))
    composer.addPass(new OutputPass())
    pipe = { scene, cam, composer, lens, quality, cutouts, post }
  }
  // Re-evaluate after every shot update and world tick, including fractional shutter samples.
  if (pipe.lens) {
    pipe.lens.setLens(dof, scene, frame)
    // A shot tick may swap performer material or add a new card mid-shot.
    const { cutouts } = pipe
    scene.traverse((o) => {
      if (!o.userData.inked && !o.userData.performer) return
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || cutouts.has(m)) continue
        cutouts.set(m, { depthWrite: m.depthWrite, alphaTest: m.alphaTest })
        m.depthWrite = true
        m.alphaTest = 0.5
        m.needsUpdate = true
      }
    })
  }
  // The cast is drawn last (castOver), so the set renders without it. Without a lens the cards are left out of
  // the set pass; with one they stay in, so the lens can blur them with the set.
  const set = pipe.composer.readBuffer,
    hidden = []
  if (!pipe.lens)
    scene.traverseVisible((o) => {
      if (o.isSprite && o.userData.inked) hidden.push(o)
    })
  for (const o of hidden) o.visible = false
  try {
    pipe.composer.render()
  } finally {
    for (const o of hidden) o.visible = true
  }
  if (hidden.length) castOver(scene, cam, set.depthTexture, hidden)
}

// The inked cast over the finished set. Drawn after ambient occlusion, bloom and tone mapping, so the cards keep
// the colours they were drawn in (Neutral tone mapping darkens ink and caps skin; GTAO, which hides sprites
// while it measures occlusion, would multiply the set's occlusion over them). Each card is tested against the
// set's own depth, so walls, rails and the ground still hide it; cards never write depth, so they overlap
// back to front as in the set pass.
const CAST_LAYER = 30,
  castCopies = new WeakMap(),
  castBuffer = new T.Vector2()
function castOver(scene, cam, depth, cards) {
  renderer.getDrawingBufferSize(castBuffer)
  const swaps = []
  for (const s of cards) {
    const base = s.material
    let m = castCopies.get(base)
    if (!m) {
      m = base.clone()
      m.toneMapped = false
      // Occlusion comes from the set's depth texture below. The canvas's own depth buffer is not the set's, and
      // testing against it dropped every textured card, so the hardware test is off; the cards are sorted back to
      // front as transparent sprites, so overlaps still composite in order.
      m.depthTest = false
      const uniforms = { castDepth: { value: null }, castSize: { value: new T.Vector2() } }
      m.userData.cast = uniforms
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms)
        shader.fragmentShader =
          'uniform sampler2D castDepth;\nuniform vec2 castSize;\n' +
          shader.fragmentShader.replace(
            'void main() {',
            'void main() {\n\tif (gl_FragCoord.z > texture2D(castDepth, gl_FragCoord.xy / castSize).r + 1e-6) discard;',
          )
      }
      m.customProgramCacheKey = () => 'cast-over'
      castCopies.set(base, m)
    }
    // Follow the live card: its drawing, tint (grade, shade under a deck), opacity and fog.
    m.map = base.map
    m.color.copy(base.color)
    m.opacity = base.opacity
    m.alphaTest = base.alphaTest
    m.fog = base.fog
    m.visible = base.visible
    m.rotation = base.rotation
    m.userData.cast.castDepth.value = depth
    m.userData.cast.castSize.value.copy(castBuffer)
    swaps.push([s, base])
    s.material = m
    s.layers.enable(CAST_LAYER)
  }
  const mask = cam.layers.mask,
    autoClear = renderer.autoClear,
    tone = renderer.toneMapping,
    shadows = renderer.shadowMap.autoUpdate,
    background = scene.background
  try {
    cam.layers.set(CAST_LAYER)
    renderer.autoClear = false
    renderer.toneMapping = T.NoToneMapping
    renderer.shadowMap.autoUpdate = false
    scene.background = null
    renderer.setRenderTarget(null)
    renderer.render(scene, cam)
  } finally {
    cam.layers.mask = mask
    renderer.autoClear = autoClear
    renderer.toneMapping = tone
    renderer.shadowMap.autoUpdate = shadows
    scene.background = background
    for (const [s, base] of swaps) {
      s.material = base
      s.layers.disable(CAST_LAYER)
    }
  }
}

// ---------- Toon look ----------

// Fill light in the toon shade, as a multiple of world.environment. world.toon.fill scales it.
const TOON_FILL = 2.4
// Toon frames render straight to the canvas: every lit material through its toon twin, then the ink lines,
// then the cast (src/toonpost.js). Ambient occlusion, bloom and depth of field are left out.
// The cast and the 2D ink layer are never outlined.
function presentToon(scene, cam, f, cfg) {
  if (still)
    throw Error('Path traced stills are for photoreal worlds. Render toon frames with npm run render.')
  renderer.toneMapping = cfg ? (tones[cfg.toneMapping] ?? T.NeutralToneMapping) : T.NoToneMapping
  renderer.toneMappingExposure = cfg?.exposure ?? 1
  renderer.shadowMap.enabled = !!cfg
  if (cfg) for (const fn of cfg.ticks) fn(f)
  const swapped = []
  scene.traverse((o) => {
    if (!o.isMesh) return
    const m = Array.isArray(o.material) ? o.material.map(toonTwin) : toonTwin(o.material)
    if (m === o.material) return
    swapped.push([o, o.material])
    o.material = m
  })
  try {
    if (cfg?.csm) cascade(scene, cam, cfg)
    renderer.setRenderTarget(null)
    drawToon(renderer, scene, cam, plan?.world?.toon)
  } finally {
    for (const [o, m] of swapped) o.material = m
  }
}

// The toon twin of a lit material: the same colour, maps, glow and blending in cel bands from the one shared
// ramp. A shot keeps changing its own material; the twin copies it before every frame and only for the draw.
// Normal, roughness and metal maps are dropped, so the light bands carry the form. Glass becomes see-through.
const twins = new WeakMap(),
  COPY = `map emissiveMap alphaMap alphaTest side vertexColors fog visible blending depthTest depthWrite
    colorWrite toneMapped polygonOffset polygonOffsetFactor polygonOffsetUnits`.split(/\s+/)
export function toonTwin(m) {
  if (
    !m ||
    m.isMeshToonMaterial ||
    !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)
  )
    return m
  let t = twins.get(m)
  if (!t) {
    t = toon(m.color.clone())
    if (hooks.has(m)) hooks.get(m).forEach((h) => hook(t, h.key, h.fn))
    m.addEventListener('dispose', () => t.dispose())
    twins.set(m, t)
  }
  const glass = m.transmission > 0
  t.color.copy(m.color)
  t.emissive.copy(m.emissive)
  t.emissiveIntensity = m.emissiveIntensity
  for (const k of COPY) t[k] = m[k]
  t.transparent = m.transparent || glass
  t.opacity = glass ? min(m.opacity, 0.35) : m.opacity
  t.userData.outlineParameters = m.userData.outlineParameters
  const sig = [
    t.map?.id,
    t.emissiveMap?.id,
    t.alphaMap?.id,
    t.vertexColors,
    t.transparent,
    t.alphaTest > 0,
    t.side,
    t.fog,
  ].join()
  if (t.userData.sig !== sig) {
    t.userData.sig = sig
    t.needsUpdate = true
  }
  return t
}

// Toon surfaces are painted, not measured: a seeded brush texture in the preset's palette, lifted to the
// brighter, cleaner colour of a painted set. opt.seed changes the strokes, never the palette.
export function painted(kind = 'soil', opt = {}) {
  const p = { ...presets[kind], ...opt }
  if (!p.colors) throw Error('Unknown surface ' + kind)
  return cached('toon:' + JSON.stringify([kind, opt]), () => {
    const hsl = {},
      colors = p.colors.map((c) => {
        const k = new T.Color(c)
        k.getHSL(hsl, T.SRGBColorSpace)
        return (
          '#' +
          k.setHSL(hsl.h, min(1, hsl.s + 0.12), min(0.85, hsl.l + 0.14), T.SRGBColorSpace).getHexString()
        )
      }),
      n = p.size ?? 512,
      map = texture(n, n, painter(colors, p.seed ?? 1, p.stretch ?? 1))
    map.anisotropy = min(8, renderer?.capabilities.getMaxAnisotropy() ?? 1)
    return { map, metalness: 0 }
  })
}

// The first paint of a still starts the trace (window.stillJob). Once it resolves, film.js paints the frame
// again: the traced image is still on the canvas and only the captions and overlays are drawn over it.
function pathTrace(scene, cam, cfg) {
  if (!window.stillFresh) return
  window.stillFresh = false
  renderer.setRenderTarget(null)
  window.stillJob = tracer.trace(renderer, scene, cam, cfg, still).then((r) => (window.stillStats = r))
}

// Keep the cascades on the current camera and give every lit material the cascade shader.
// A lit material without it would take the full sun from every cascade light.
function cascade(scene, cam, cfg) {
  const { csm, sun } = cfg
  scene.traverse((o) => {
    if (!o.isMesh) return
    for (const m of [o.material].flat())
      if (
        m?.isMeshStandardMaterial ||
        m?.isMeshLambertMaterial ||
        m?.isMeshPhongMaterial ||
        (cfg.toon && m?.isMeshToonMaterial)
      )
        if (!cfg.lit.has(m)) {
          cfg.lit.add(m)
          // A material can be shared by several shots (a set's material cache), each with its own CSM.
          // setupMaterial() replaces onBeforeCompile, which would drop the shader edits hooked on earlier
          // (the cascade chunks, anti-tiling); a program built from that loses the cascades and takes the
          // full sun from every cascade light. Keep the hook runner and point it at this shot's CSM instead.
          const runner = m.onBeforeCompile
          csm.setupMaterial(m)
          m.userData.csmUniforms = m.onBeforeCompile
          m.onBeforeCompile = runner
          hook(m, 'csm', (shader, r) => {
            m.userData.csmUniforms(shader, r)
            m.userData.csmShader = shader
            for (const k of ['lights_fragment_begin', 'lights_pars_begin'])
              for (const stage of ['vertexShader', 'fragmentShader'])
                shader[stage] = shader[stage].replace('#include <' + k + '>', CSMShader[k])
          })
          // A program compiled in an earlier shot keeps its uniforms: let this shot's CSM update them.
          if (m.userData.csmShader) csm.shaders.set(m, m.userData.csmShader)
        }
  })
  for (const l of csm.lights) {
    l.intensity = sun.intensity
    l.color.copy(sun.color)
  }
  cam.updateMatrixWorld()
  // Steady cascades (opt-in): three's CSM sizes each cascade's shadow box from the camera's field of view, so a
  // slow zoom resized the shadow texels every frame and an edge crawled from texel to texel (a shadow on a wall
  // flickered on a held view). Fitted to a fixed field of view (at least the camera's), the boxes keep one size
  // and three's texel snap holds the shadow still in the world. Off unless the world asks for it.
  const fov = cfg.steadyFov
  if (fov && cam.isPerspectiveCamera) {
    const own = cam.fov
    cam.fov = max(own, fov)
    cam.updateProjectionMatrix()
    csm.updateFrustums()
    cam.fov = own
    cam.updateProjectionMatrix()
  } else csm.updateFrustums()
  csm.update()
}
// Opt in to steady cascades for a world made elsewhere (a shared set builder): fov in degrees, at least the
// widest view of the shot. Worlds that never call it keep refitting their cascades to the camera every frame.
export function steadyShadows(scene, fov) {
  const cfg = scene.userData.photoreal
  if (!cfg) throw Error('Call realWorld() before steadyShadows()')
  cfg.steadyFov = fov
}

// Compose shader edits on one material. Three.js caches programs by customProgramCacheKey,
// so each edit adds its own key and materials with different edits never share a program.
const hooks = new WeakMap()
function hook(m, key, fn) {
  const list = hooks.get(m) ?? []
  if (list.some((h) => h.key === key)) return m
  list.push({ key, fn })
  hooks.set(m, list)
  m.onBeforeCompile = (shader, r) => list.forEach((h) => h.fn(shader, r))
  m.customProgramCacheKey = () => list.map((h) => h.key).join('|')
  m.needsUpdate = true
  return m
}

// ---------- Surfaces ----------

// Tileable value noise, seeded and periodic so repeated textures have no seams.
function field(n, seed, periodX, periodY = periodX, octaves = 5, ridge = false) {
  const out = new Float32Array(n * n)
  let total = 0
  for (let o = 0; o < octaves; o++) {
    const px = periodX << o,
      py = periodY << o,
      amp = 0.5 ** o,
      s = seed * 131 + o * 17
    total += amp
    const lat = (i, j) => rand((((i % px) + px) % px) * 0.6131 + (((j % py) + py) % py) * 7.7193 + s * 3.137)
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * py,
        j = floor(fy),
        v = fy - j,
        sv = v * v * (3 - 2 * v)
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * px,
          i = floor(fx),
          q = fx - i,
          sq = q * q * (3 - 2 * q)
        let h = mix(mix(lat(i, j), lat(i + 1, j), sq), mix(lat(i, j + 1), lat(i + 1, j + 1), sq), sv)
        if (ridge) h = 1 - Math.abs(h * 2 - 1)
        out[y * n + x] += h * amp
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= total
  return out
}

function ramp(colors, t) {
  const k = clamp(t) * (colors.length - 1),
    i = min(colors.length - 2, floor(k))
  return colors[i].clone().lerp(colors[i + 1], k - i)
}

const presets = {
  soil: { colors: ['#2f241c', '#4a3829', '#68513b', '#86705a'], rough: [0.82, 1], bump: 3, period: 6 },
  sand: { colors: ['#8f7556', '#b0946f', '#c9ad86', '#dcc7a2'], rough: [0.78, 0.95], bump: 1.4, period: 10 },
  rock: {
    colors: ['#34312e', '#524d48', '#736c64', '#9a9288'],
    rough: [0.68, 0.95],
    bump: 5,
    period: 4,
    ridge: true,
  },
  grass: { colors: ['#27331a', '#3c4b20', '#566428', '#78783c'], rough: [0.88, 1], bump: 1.6, period: 18 },
  wood: {
    colors: ['#3e281a', '#5c3d29', '#7b573b', '#9a7553'],
    rough: [0.5, 0.82],
    bump: 1.8,
    period: 3,
    stretch: 12,
  },
  concrete: {
    colors: ['#6f6c67', '#85827c', '#9b9891', '#b3afa7'],
    rough: [0.75, 0.95],
    bump: 1.2,
    period: 8,
  },
  metal: {
    colors: ['#5e6266', '#7b8085', '#999ea3', '#b9bdc1'],
    rough: [0.28, 0.55],
    bump: 0.6,
    period: 6,
    metal: 1,
  },
  paint: { colors: ['#8d2a1f', '#a8341f', '#bb4126', '#c95735'], rough: [0.4, 0.7], bump: 0.5, period: 6 },
  snow: { colors: ['#b8c3cf', '#d3dbe3', '#e8edf2', '#f7f9fb'], rough: [0.6, 0.85], bump: 1.2, period: 8 },
}

// Procedural physically based surface for offline work and quick drafts.
// Prefer a photographed texture set from world.assets for hero surfaces.
export function procedural(kind = 'soil', opt = {}) {
  const p = { ...presets[kind], ...opt },
    n = p.size ?? 512,
    seed = p.seed ?? 1,
    key = 'pbr:' + JSON.stringify([kind, opt])
  if (!p.colors) throw Error('Unknown surface ' + kind)
  return cached(key, () => {
    const h = field(n, seed, p.period, p.period * (p.stretch ?? 1), 6, p.ridge),
      fine = field(n, seed + 9, p.period * 8, p.period * 8 * (p.stretch ?? 1), 3),
      cols = p.colors.map((c) => new T.Color(c)),
      paint = (fn) => {
        const c = canvas(n),
          d = c.getContext('2d'),
          img = d.createImageData(n, n)
        for (let i = 0; i < n * n; i++) fn(img.data, i * 4, i)
        d.putImageData(img, 0, 0)
        return c
      }
    const albedo = paint((px, o, i) => {
      const c = ramp(cols, h[i] * 0.85 + fine[i] * 0.3 - 0.08)
      px[o] = c.r * 255
      px[o + 1] = c.g * 255
      px[o + 2] = c.b * 255
      px[o + 3] = 255
    })
    const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)] + fine[((y + n) % n) * n + ((x + n) % n)] * 0.25
    const normal = paint((px, o, i) => {
      const x = i % n,
        y = floor(i / n),
        dx = (at(x + 1, y) - at(x - 1, y)) * p.bump * (n / 64),
        dy = (at(x, y + 1) - at(x, y - 1)) * p.bump * (n / 64),
        v = V(-dx, dy, 1).normalize()
      px[o] = (v.x * 0.5 + 0.5) * 255
      px[o + 1] = (v.y * 0.5 + 0.5) * 255
      px[o + 2] = (v.z * 0.5 + 0.5) * 255
      px[o + 3] = 255
    })
    const rough = paint((px, o, i) => {
      const r = mix(p.rough[1], p.rough[0], h[i]) * 255
      px[o] = px[o + 1] = px[o + 2] = r
      px[o + 3] = 255
    })
    const tex = (c, srgb) => {
      const t = new T.CanvasTexture(c)
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
      t.anisotropy = min(8, renderer?.capabilities.getMaxAnisotropy() ?? 1)
      return t
    }
    return {
      map: tex(albedo, true),
      normalMap: tex(normal),
      roughnessMap: tex(rough),
      metalness: p.metal ?? 0,
    }
  })
}

// Material from a declared texture set (surface asset) or a procedural preset.
// repeat is in tiles across the UV range; use metres ÷ texture coverage for ground planes.
export function surface(source, opt = {}) {
  const repeat = opt.repeat ?? [1, 1],
    r = Array.isArray(repeat) ? repeat : [repeat, repeat]
  let maps
  const paintedMaps = cartoonOn() ? paintedSet(source) : null
  if (paintedMaps) maps = paintedMaps
  else if (files.has(source + ':color')) {
    const arm = file(source, 'arm', false)
    maps = {
      map: file(source, 'color'),
      normalMap: file(source, 'normal', false),
      roughnessMap: arm ?? file(source, 'roughness', false),
      aoMap: arm ?? file(source, 'ao', false),
      metalnessMap: arm,
      metalness: arm ? 1 : 0,
    }
  } else maps = look === 'toon' ? painted(source, opt.procedural) : procedural(source, opt.procedural)
  const m = new T.MeshStandardMaterial({ roughness: 1, ...opt.material })
  for (const [k, v] of Object.entries(maps)) {
    if (!v?.isTexture) {
      if (v !== undefined) m[k] = v
      continue
    }
    const t = v.clone()
    t.repeat.set(...r)
    t.needsUpdate = true
    m[k] = t
  }
  if (opt.tint) paintedMaps ? m.color.copy(cartoonTint(opt.tint)) : m.color.set(opt.tint)
  if (opt.normalScale) m.normalScale.setScalar(opt.normalScale)
  if (opt.metalness !== undefined) m.metalness = opt.metalness
  return opt.noTile ? noTile(m, opt.noTile === true ? undefined : opt.noTile) : m
}

// Anti-tiling for large repeated surfaces (Quilez, "texture repetition", technique 3).
// A low-frequency noise picks between offset copies of the texture and blends them, so a ground texture
// repeated hundreds of times shows no grid. Offsets only, never rotations, so tangent-space normals stay right.
// Every map of the material uses the same offsets and blend, so colour, relief and roughness stay together.
const NO_TILE = `
float gwynHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float gwynNoise( vec2 x ) {
  vec2 i = floor( x ), f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( gwynHash( i ), gwynHash( i + vec2( 1.0, 0.0 ) ), f.x ),
    mix( gwynHash( i + vec2( 0.0, 1.0 ) ), gwynHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
uniform float gwynTileScale;
vec4 gwynNoTile( sampler2D s, vec2 uv ) {
  float k = gwynNoise( uv * gwynTileScale ) * 8.0, i = floor( k );
  vec2 dx = dFdx( uv ), dy = dFdy( uv ),
    a = sin( vec2( 3.0, 7.0 ) * i ), b = sin( vec2( 3.0, 7.0 ) * ( i + 1.0 ) );
  return mix( textureGrad( s, uv + a, dx, dy ), textureGrad( s, uv + b, dx, dy ), smoothstep( 0.2, 0.8, fract( k ) ) );
}
`
const TILED = {
  map_fragment: ['texture2D( map, vMapUv )'],
  normal_fragment_maps: ['texture2D( normalMap, vNormalMapUv )'],
  roughnessmap_fragment: ['texture2D( roughnessMap, vRoughnessMapUv )'],
  metalnessmap_fragment: ['texture2D( metalnessMap, vMetalnessMapUv )'],
  aomap_fragment: ['texture2D( aoMap, vAoMapUv )'],
}
export function noTile(m, scale = 0.35) {
  return hook(m, 'notile', (shader) => {
    if (!shader.fragmentShader.includes('void main() {'))
      throw Error('Unexpected fragment shader. Recheck noTile.')
    shader.uniforms.gwynTileScale = { value: scale }
    let fs = shader.fragmentShader.replace('void main() {', NO_TILE + 'void main() {')
    for (const [chunk, calls] of Object.entries(TILED)) {
      let src = T.ShaderChunk[chunk]
      for (const call of calls) {
        if (!src.includes(call)) throw Error('Three.js changed ' + chunk + '. Recheck noTile.')
        src = src.replaceAll(call, call.replace('texture2D(', 'gwynNoTile('))
      }
      fs = fs.replace('#include <' + chunk + '>', src)
    }
    shader.fragmentShader = fs
  })
}

// Physically based material presets beyond MeshStandardMaterial. `from` copies the maps of a surface()
// material, so physical('wet', { from: surface('rocky_terrain_02') }) gives the same stone after rain.
// Glass and other transmission materials do not show the inked cast through them: the transmission pass
// sees only opaque meshes. Stage characters in front of glass, not behind it.
const LOOKS = {
  glass: { transmission: 1, roughness: 0.02, ior: 1.5, thickness: 0.006, metalness: 0 },
  frosted: { transmission: 1, roughness: 0.38, ior: 1.5, thickness: 0.01, metalness: 0 },
  bottle: {
    transmission: 1,
    roughness: 0.03,
    ior: 1.52,
    thickness: 0.3,
    attenuationColor: '#5f8c46',
    attenuationDistance: 0.2,
  },
  water: {
    transmission: 1,
    roughness: 0.04,
    ior: 1.333,
    thickness: 0.5,
    attenuationColor: '#4f8f86',
    attenuationDistance: 1.5,
  },
  carPaint: { color: '#8c1515', metalness: 0.5, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.035 },
  lacquer: { roughness: 0.6, clearcoat: 0.85, clearcoatRoughness: 0.08 },
  ceramic: { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 },
  fabric: { roughness: 0.95, sheen: 1, sheenRoughness: 0.75 },
  velvet: { roughness: 1, sheen: 1, sheenRoughness: 0.32 },
  brushed: { color: '#c8cbcf', metalness: 1, roughness: 0.3, anisotropy: 0.8 },
  wet: { clearcoat: 1, clearcoatRoughness: 0.05, darken: 0.6, gloss: 0.5 },
}
const COLORS = ['color', 'sheenColor', 'attenuationColor', 'specularColor', 'emissive']
export function physical(kind, opt = {}) {
  if (!LOOKS[kind]) throw Error('Unknown physical look ' + kind + '. Use ' + Object.keys(LOOKS).join(', '))
  const { from, darken, gloss, ...props } = { ...LOOKS[kind], ...opt },
    m = new T.MeshPhysicalMaterial()
  if (from) {
    T.MeshStandardMaterial.prototype.copy.call(m, from)
    m.defines = { STANDARD: '', PHYSICAL: '' }
    if (hooks.has(from)) hooks.get(from).forEach((h) => hook(m, h.key, h.fn))
  }
  for (const [k, v] of Object.entries(props))
    if (COLORS.includes(k)) m[k].set(v)
    else m[k] = v
  // Fabric sheen is a paler version of the cloth colour unless given.
  if (props.sheen && opt.sheenColor === undefined) m.sheenColor.copy(m.color).lerp(new T.Color(1, 1, 1), 0.35)
  if (darken) m.color.multiplyScalar(darken)
  if (gloss) m.roughness *= gloss
  return m
}

// ---------- Ground, water and set dressing ----------

// Heightfield terrain in metres. heightAt(x, z) follows the rendered triangles exactly,
// so feet and props sit on the surface the camera sees.
export function terrain(parent, opt = {}) {
  const sizeM = opt.size ?? 400,
    seg = opt.segments ?? 200,
    amp = opt.height ?? 12,
    scale = opt.scale ?? 120,
    seed = opt.seed ?? 3,
    flats = opt.flat ?? [],
    noise = (x, z) => {
      let s = 0,
        a = 1,
        f = 1 / scale,
        tot = 0
      for (let o = 0; o < 6; o++) {
        const nx = x * f + seed * 17.3,
          nz = z * f - seed * 9.1,
          i = floor(nx),
          j = floor(nz),
          u = nx - i,
          v = nz - j,
          su = u * u * (3 - 2 * u),
          sv = v * v * (3 - 2 * v),
          L = (p, q) => rand(p * 0.731 + q * 5.117 + o * 31.7 + seed)
        let n = mix(mix(L(i, j), L(i + 1, j), su), mix(L(i, j + 1), L(i + 1, j + 1), su), sv)
        if (opt.ridge) n = 1 - Math.abs(n * 2 - 1)
        s += n * a
        tot += a
        a *= 0.5
        f *= 2
      }
      return s / tot
    }
  // A declared heightmap (for example a licensed elevation model exported as greyscale) replaces the noise.
  // heightRange gives the metres for black and white. The world is centred on the image.
  let sample = null
  if (opt.heightmap) {
    const img = file(opt.heightmap, 'height').image,
      c = canvas(img.width, img.height),
      d = c.getContext('2d', { willReadFrequently: true })
    d.drawImage(img, 0, 0)
    const px = d.getImageData(0, 0, img.width, img.height).data,
      [lo, hi] = opt.heightRange ?? [0, amp],
      at = (i, j) =>
        px[(min(img.height - 1, max(0, j)) * img.width + min(img.width - 1, max(0, i))) * 4] / 255
    sample = (x, z) => {
      const u = clamp((x - (opt.center?.[0] ?? 0)) / sizeM + 0.5) * (img.width - 1),
        v = clamp((z - (opt.center?.[1] ?? 0)) / sizeM + 0.5) * (img.height - 1),
        i = floor(u),
        j = floor(v)
      return mix(
        lo,
        hi,
        mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j),
      )
    }
  }
  const g = new T.PlaneGeometry(sizeM, sizeM, seg, seg)
  g.rotateX(-PI / 2)
  const pos = g.attributes.position,
    heights = new Float32Array(pos.count),
    colors = new Float32Array(pos.count * 3),
    tint = new T.Color(),
    low = new T.Color(opt.lowTint ?? '#d8d2c8'),
    high = new T.Color(opt.highTint ?? '#ffffff')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + (opt.center?.[0] ?? 0),
      z = pos.getZ(i) + (opt.center?.[1] ?? 0)
    let y = sample ? sample(x, z) : (noise(x, z) - 0.5) * 2 * amp + (opt.base ?? 0)
    for (const f of flats) {
      const d = Math.hypot(x - f.x, z - f.z),
        k = 1 - clamp((d - f.r) / (f.blend ?? f.r))
      y = mix(y, f.y ?? 0, k * k * (3 - 2 * k))
    }
    if (opt.rim) y += opt.rim * clamp((Math.hypot(x, z) - sizeM * 0.25) / (sizeM * 0.25)) ** 2
    pos.setY(i, y)
    heights[i] = y
    tint.copy(low).lerp(high, clamp(noise(x * 3.1 + 40, z * 3.1 - 40) * 1.3 - 0.15))
    tint.toArray(colors, i * 3)
  }
  g.translate(opt.center?.[0] ?? 0, 0, opt.center?.[1] ?? 0)
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const m =
    opt.material ??
    surface(opt.surface ?? 'soil', { repeat: sizeM / (opt.tile ?? 4), noTile: opt.noTile ?? true })
  m.vertexColors = true
  const mesh = new T.Mesh(g, m)
  mesh.receiveShadow = true
  // Off by default: a hill's shadow is cut off at the edge of the shadow box and leaves a straight line.
  // With cascaded shadows the hills may cast: far cascades cover them, so no edge is cut.
  mesh.castShadow = opt.castShadow ?? !!worldOf(parent)?.csm
  mesh.name = opt.name ?? 'terrain'
  parent.add(mesh)
  const cell = sizeM / seg,
    ox = (opt.center?.[0] ?? 0) - sizeM / 2,
    oz = (opt.center?.[1] ?? 0) - sizeM / 2,
    H = (i, j) => heights[min(seg, max(0, j)) * (seg + 1) + min(seg, max(0, i))]
  mesh.heightAt = (x, z) => {
    const fx = (x - ox) / cell,
      fz = (z - oz) / cell,
      i = min(seg - 1, max(0, floor(fx))),
      j = min(seg - 1, max(0, floor(fz))),
      u = clamp(fx - i),
      v = clamp(fz - j)
    const a = H(i, j),
      b = H(i, j + 1),
      c = H(i + 1, j + 1),
      d = H(i + 1, j)
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v)
  }
  return mesh
}

function worldOf(o) {
  for (; o; o = o.parent) if (o.userData?.photoreal) return o.userData.photoreal
  return null
}

// Water with sky reflections and a deterministic moving normal map.
export function water(parent, world, opt = {}) {
  const s = opt.size ?? 2000,
    maps = procedural('concrete', {
      period: 8,
      bump: opt.waves ?? 0.9,
      size: 512,
      seed: opt.seed ?? 5,
      colors: ['#000', '#fff'],
    }),
    normal = maps.normalMap.clone()
  normal.repeat.set(s / (opt.tile ?? 6), s / (opt.tile ?? 6))
  normal.needsUpdate = true
  const m = new T.MeshPhysicalMaterial({
    color: cartoonOn() ? (opt.cartoonColor ?? '#2e86b8') : (opt.color ?? '#14313d'),
    roughness: opt.roughness ?? 0.08,
    metalness: 0,
    normalMap: normal,
    normalScale: new T.Vector2(0.35, 0.35),
    envMapIntensity: 1,
  })
  const o = new T.Mesh(new T.PlaneGeometry(s, s), m)
  o.rotation.x = -PI / 2
  o.position.y = opt.level ?? 0
  o.receiveShadow = true
  o.name = 'water'
  parent.add(o)
  const speed = opt.speed ?? [0.004, 0.0025]
  world.tick((f) => normal.offset.set(f * speed[0], f * speed[1]))
  return o
}

// A copy of a declared glTF model with shadows enabled. Scale is in metres.
export function model(id, opt = {}) {
  const root = file(id, 'model').scene.clone(true),
    flat = cartoonOn() ? cartoonModelMaterial(id) : null
  root.traverse((o) => {
    if (o.isMesh) {
      if (flat) o.material = flat
      o.castShadow = opt.castShadow ?? true
      o.receiveShadow = true
    }
  })
  if (opt.scale) root.scale.setScalar(opt.scale)
  return root
}

// Separate a model (or a list of meshes) into variants that sit on y = 0 at their own origin.
function variants(source) {
  const list = [],
    flat = cartoonOn() && typeof source === 'string' ? cartoonModelMaterial(source) : null
  const add = (mesh) => {
    mesh.updateWorldMatrix(true, false)
    const g = mesh.geometry.clone()
    g.applyMatrix4(
      new T.Matrix4()
        .extractRotation(mesh.matrixWorld)
        .scale(new T.Vector3().setFromMatrixScale(mesh.matrixWorld)),
    )
    g.computeBoundingBox()
    const b = g.boundingBox
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2)
    list.push({ geometry: g, material: flat ?? mesh.material })
  }
  if (typeof source === 'string') {
    const root = file(source, 'model').scene
    root.updateWorldMatrix(true, true)
    root.traverse((o) => o.isMesh && add(o))
  } else if (source.isMesh) add(source)
  else for (const m of source) list.push(m)
  return list
}

// Seeded placement of instanced rocks, plants or debris on a terrain. Keep the action area clear with avoid.
export function scatter(parent, source, opt = {}) {
  const kinds = variants(source),
    count = opt.count ?? 200,
    area = opt.area ?? [-50, -50, 50, 50],
    seed = opt.seed ?? 7,
    [s0, s1] = opt.scale ?? [0.6, 1.4],
    picks = kinds.map(() => [])
  for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) {
    const k = seed * 1000 + tries,
      x = mix(area[0], area[2], rand(k * 1.37)),
      z = mix(area[1], area[3], rand(k * 2.91 + 4))
    if ((opt.avoid ?? []).some((a) => Math.hypot(x - a.x, z - a.z) < a.r)) continue
    if (opt.density && rand(k * 5.3 + 2) > opt.density(x, z)) continue
    const y = opt.ground?.heightAt?.(x, z) ?? 0,
      sc = mix(s0, s1, rand(k * 3.7 + 1)) * (opt.base ?? 1),
      m = new T.Matrix4().compose(
        V(x, y - (opt.sink ?? 0.05) * sc, z),
        new T.Quaternion().setFromEuler(
          new T.Euler(
            (rand(k + 8) - 0.5) * (opt.tilt ?? 0.15),
            rand(k + 9) * TAU,
            (rand(k + 10) - 0.5) * (opt.tilt ?? 0.15),
          ),
        ),
        V(sc, sc * mix(0.85, 1.15, rand(k + 11)), sc),
      )
    picks[floor(rand(k + 12) * kinds.length) % kinds.length].push(m)
    i++
  }
  const out = new T.Group()
  out.name = opt.name ?? 'scatter'
  kinds.forEach((v, j) => {
    if (!picks[j].length) return
    const inst = new T.InstancedMesh(v.geometry, v.material, picks[j].length)
    picks[j].forEach((m, i) => inst.setMatrixAt(i, m))
    inst.castShadow = opt.castShadow ?? true
    inst.receiveShadow = true
    inst.computeBoundingSphere()
    out.add(inst)
  })
  parent.add(out)
  return out
}

// ---------- The inked cast in a real world ----------

// Ground an inked performer from player(): keep the soft contact shadow, drop the painted
// directional blob and let the drawing cast a real sun shadow onto the set.
export function inked(show, opt = {}) {
  const spr = show.o,
    cfg = spr.parent?.userData.photoreal,
    [contact, painted] = show.shadows ?? []
  if (!cfg) throw Error('Call realWorld() before inked()')
  if (painted) painted.visible = false
  if (contact) {
    contact.material.opacity = opt.contact ?? 0.42
    contact.userData.rasterOnly = true
  }
  spr.userData.inked = true
  if (opt.grade) spr.material.color.set(opt.grade)
  let proxy = null
  if (opt.castShadow !== false && cfg.sun.castShadow) {
    const map = spr.material.map,
      g = new T.PlaneGeometry(1, 1)
    g.translate(0, 0.5 - spr.center.y, 0)
    // The shadow pass copies map and alphaTest from this material, so the cast shadow keeps the drawn silhouette.
    // colorWrite and depthWrite are off, so the camera never sees the card itself.
    proxy = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        map,
        alphaTest: 0.5,
        colorWrite: false,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    proxy.castShadow = true
    proxy.userData.noAO = proxy.userData.shadowProxy = proxy.userData.rasterOnly = true
    proxy.rotation.y = Math.atan2(cfg.dir.x, cfg.dir.z)
    spr.parent.add(proxy)
  }
  const wrapped = (x, y, z, pose, extra) => {
    show(x, y, z, pose, extra)
    if (proxy) {
      proxy.position.set(x, y, z)
      proxy.scale.set(spr.scale.x, spr.scale.y, 1)
      proxy.visible = spr.visible
    }
  }
  return Object.assign(wrapped, show, { proxy })
}
