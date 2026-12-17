// Path-traced hero stills for photoreal worlds (npm run still). The rasteriser stays the film renderer.
// Real bounced light, soft contact occlusion and glass refraction, at minutes per frame instead of seconds.
// The inked cast is traced as flat cut-outs facing the camera. Each casts its own shadow, so the shape of
// that shadow follows the camera rather than the sun. Fog and the post effects are not traced.
import { WebGLPathTracer } from 'three-gpu-pathtracer'
import { T, max, floor } from './world.js'

// An equirectangular copy of a Three.js sky, for the path tracer, which cannot read the Sky shader.
function skyEquirect(renderer, sky, size = 256) {
  const scene = new T.Scene(),
    dome = sky.clone()
  dome.material = sky.material.clone()
  dome.position.set(0, 0, 0)
  dome.scale.setScalar(1000)
  scene.add(dome)
  const cube = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType }),
    camera = new T.CubeCamera(0.1, 5000, cube)
  camera.update(renderer, scene)
  const target = new T.WebGLRenderTarget(size * 4, size * 2, { type: T.FloatType }),
    quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { cube: { value: cube.texture } },
        vertexShader:
          'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        // Same layout as the HDRI convention in photoreal.js: u = 0.5 looks down +x, the top row is the zenith.
        fragmentShader: `uniform samplerCube cube; varying vec2 vUv;
          void main() {
            float phi = (vUv.x - 0.5) * 6.28318530718, el = (vUv.y - 0.5) * 3.14159265359;
            vec3 d = vec3(cos(el) * cos(phi), sin(el), cos(el) * sin(phi));
            gl_FragColor = vec4(textureCube(cube, d).rgb, 1.0);
          }`,
        depthTest: false,
      }),
    ),
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const before = renderer.getRenderTarget(),
    tone = renderer.toneMapping
  renderer.toneMapping = T.NoToneMapping
  renderer.setRenderTarget(target)
  renderer.render(quad, flat)
  const px = new Float32Array(size * 4 * size * 2 * 4)
  renderer.readRenderTargetPixels(target, 0, 0, size * 4, size * 2, px)
  renderer.setRenderTarget(before)
  renderer.toneMapping = tone
  cube.dispose()
  target.dispose()
  const map = new T.DataTexture(px, size * 4, size * 2, T.RGBAFormat, T.FloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.colorSpace = T.LinearSRGBColorSpace
  map.magFilter = map.minFilter = T.LinearFilter
  map.flipY = false
  map.needsUpdate = true
  return map
}

// Trace the scene to the renderer canvas, then put every raster-only change back.
export async function trace(renderer, scene, cam, cfg, opt) {
  const undo = [],
    hide = (o) => {
      if (!o.visible) return
      o.visible = false
      undo.push(() => (o.visible = true))
    },
    set = (o, k, v) => {
      const was = o[k]
      o[k] = v
      undo.push(() => (o[k] = was))
    }
  const cards = new T.Group()
  scene.updateMatrixWorld(true)
  cam.updateMatrixWorld()
  const copies = new T.Group()
  scene.traverseVisible((o) => {
    // Raster stand-ins: painted contact shadows and the sun-facing shadow cards of the inked cast.
    if (o.userData.rasterOnly || o.isSprite) hide(o)
    // The tracer ignores instance matrices, so scatter becomes one placed mesh per instance.
    if (o.isInstancedMesh) {
      hide(o)
      const at = new T.Matrix4()
      for (let i = 0; i < o.count; i++) {
        const copy = new T.Mesh(o.geometry, o.material)
        o.getMatrixAt(i, at)
        copy.matrixAutoUpdate = false
        copy.matrix.multiplyMatrices(o.matrixWorld, at)
        copies.add(copy)
      }
    }
    // The tracer misreads three-component vertex colours, so give it an opaque four-component copy.
    const colors = o.isMesh && o.material?.vertexColors && o.geometry.attributes.color
    if (colors?.itemSize === 3) {
      const rgba = new Float32Array(colors.count * 4)
      for (let i = 0; i < colors.count; i++) {
        rgba.set([colors.getX(i), colors.getY(i), colors.getZ(i), 1], i * 4)
      }
      o.geometry.setAttribute('color', new T.BufferAttribute(rgba, 4))
      undo.push(() => o.geometry.setAttribute('color', colors))
    }
    if (o.isSprite && o.material.map) {
      const m = new T.MeshStandardMaterial({
          color: 0x000000,
          roughness: 1,
          emissive: o.material.color,
          emissiveMap: o.material.map,
          map: o.material.map,
          alphaTest: 0.5,
          side: T.DoubleSide,
        }),
        g = new T.PlaneGeometry(1, 1)
      m.castShadow = !!o.userData.inked
      g.translate(0.5 - o.center.x, 0.5 - o.center.y, 0)
      const card = new T.Mesh(g, m)
      o.getWorldPosition(card.position)
      card.quaternion.copy(cam.quaternion)
      card.scale.set(o.scale.x, o.scale.y, 1).multiply(o.parent.getWorldScale(new T.Vector3()))
      cards.add(card)
    }
  })
  scene.add(cards, copies)
  undo.push(() => {
    scene.remove(cards, copies)
    cards.traverse((o) => o.isMesh && (o.geometry.dispose(), o.material.dispose()))
  })
  // One sun. The cascade lights each carry the full sun in the rasteriser.
  if (cfg.csm) {
    cfg.csm.lights.forEach(hide)
    scene.add(cfg.sun, cfg.sun.target)
    undo.push(() => scene.remove(cfg.sun, cfg.sun.target))
  }
  // Equirectangular light for the tracer: the HDRI's sun-clamped copy, or the procedural sky rendered out.
  if (cfg.hdri) set(scene, 'environment', cfg.hdri.lit)
  else if (cfg.sky) {
    const disc = cfg.sky.material.uniforms
    cfg.skyMaps ??= {
      background: skyEquirect(renderer, cfg.sky, opt.skySize),
      environment: (() => {
        // The traced key light is the sun, so the lighting sky has no disc (as in photoreal.js).
        const s = cfg.sky.clone()
        s.material = cfg.sky.material.clone()
        s.material.fragmentShader = s.material.fragmentShader.replace(
          /L0 \+= \( vSunE \* 19000\.0 \* Fex \) \* sundisk;/,
          '',
        )
        Object.keys(disc).forEach((k) => (s.material.uniforms[k] = disc[k]))
        return skyEquirect(renderer, s, opt.skySize)
      })(),
    }
    hide(cfg.sky)
    set(scene, 'background', cfg.skyMaps.background)
    set(scene, 'environment', cfg.skyMaps.environment)
  }
  set(scene, 'fog', null)
  const pt = new WebGLPathTracer(renderer)
  pt.tiles.set(opt.tiles ?? 2, opt.tiles ?? 2)
  pt.bounces = opt.bounces ?? 6
  pt.minSamples = 1
  pt.fadeDuration = 0
  pt.renderDelay = 0
  pt.rasterizeScene = false
  pt.filterGlossyFactor = 0.5
  const start = performance.now()
  pt.setScene(scene, cam)
  console.log('still: scene prepared in ' + ((performance.now() - start) / 1000).toFixed(1) + ' s')
  // Reading one pixel waits for the GPU, so the progress times are real rather than queued work.
  const gl = renderer.getContext(),
    pixel = new Uint8Array(4),
    sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  let shown = 0
  // The tracer compiles its shader asynchronously, so give the page a turn until it is ready.
  while (pt.samples < opt.samples) {
    if (pt.isCompiling) {
      await new Promise((r) => setTimeout(r, 50))
      continue
    }
    pt.renderSample()
    if (pt.samples >= shown + max(1, opt.samples / 8)) {
      shown = floor(pt.samples)
      sync()
      console.log('still: ' + shown + ' samples, ' + ((performance.now() - start) / 1000).toFixed(0) + ' s')
    }
  }
  sync()
  const seconds = (performance.now() - start) / 1000
  pt.dispose()
  undo.reverse().forEach((f) => f())
  return { samples: pt.samples, seconds }
}
