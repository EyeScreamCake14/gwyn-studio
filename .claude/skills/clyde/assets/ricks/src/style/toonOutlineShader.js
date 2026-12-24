// Materials and passes for the storybook look: painted forms, tinted cast shadows, fine prop ink, figure edges, far blur.
import * as T from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { outline } from '../toonpost.js'
import { LIGHT, LINE, LENS } from './styleTokens.js'

const C = (x) => new T.Color(x)
const paintDir = new T.Vector3(...LIGHT.paint).normalize()
const shadowRatio = (() => {
  const [lit, dark] = LIGHT.shadowTint.map(C)
  return new T.Vector3(dark.r / lit.r, dark.g / lit.g, dark.b / lit.b)
})()

const VERT = /* glsl */ `varying vec3 vN; varying vec2 vUv;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vUv = uv;
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vN = normalize( mat3( modelMatrix ) * normal );
}`
const FRAG = /* glsl */ `varying vec3 vN; varying vec2 vUv;
uniform vec3 uLit, uMid, uShade, uTop, uDir, uTint; uniform float uTopOn, uFlat; uniform sampler2D map;
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
  vec3 n = normalize( vN );
  float d = dot( n, uDir ) * 0.5 + 0.5;
  // Three soft-edged steps: shade, mid, lit. Wider than cel bands, tighter than Lambert.
  vec3 c = mix( uShade, uMid, smoothstep( 0.22, 0.52, d ) );
  c = mix( c, uLit, smoothstep( 0.66, 0.9, d ) );
  c = mix( c, uTop, uTopOn * smoothstep( 0.6, 0.8, n.y ) );
  c = mix( c, uMid, uFlat );
  #ifdef PAINTED
    c *= texture2D( map, vUv ).rgb;
  #endif
  c *= mix( uTint, vec3( 1.0 ), getShadowMask() );
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
}`
// A painted form. lit/mid/shade are display colours (or multipliers when map is given). top recolours upward faces.
// flat skips form shading for surfaces whose painting already holds the light.
export function paint({ lit, mid = '#ffffff', shade, top, map, flat = false, side = T.FrontSide }) {
  return new T.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, lights: true, side, toneMapped: false,
    defines: map ? { PAINTED: 1 } : {},
    // The fill sits a hair behind its own crease lines.
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      uLit: { value: C(lit ?? mid) }, uMid: { value: C(mid) }, uShade: { value: C(shade ?? mid) },
      uTop: { value: C(top ?? mid) }, uTopOn: { value: top ? 1 : 0 }, uFlat: { value: flat ? 1 : 0 },
      uDir: { value: paintDir }, uTint: { value: shadowRatio }, map: { value: map ?? null },
    },
  })
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = Math.round(w)
  c.height = Math.round(h)
  draw(c.getContext('2d'), c.width, c.height)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// Prop ink: Clyde's hull gives the silhouette, these lines give the inner edges sharper than `angle` degrees.
export function ink(mesh, color, { crease = true, angle = 32 } = {}) {
  mesh.userData.outline = true
  if (crease) {
    const edges = new T.EdgesGeometry(mesh.geometry, angle)
    if (edges.attributes.position.count) {
      const lines = new LineSegments2(
        new LineSegmentsGeometry().fromEdgesGeometry(edges),
        new LineMaterial({ color, linewidth: LINE.crease, toneMapped: false }),
      )
      lines.userData = { outline: false, inkLine: true }
      mesh.add(lines)
    }
    edges.dispose()
  }
  return mesh
}

// Figure edge, done on the drawing itself. The silhouette is stamped right and down in ink for weight, then the
// sun side of the silhouette is repainted white. It is what makes a flat card read as a lit, solid cutout.
const pads = new Map()
const pad = (key, w, h) => {
  let c = pads.get(key)
  if (!c) pads.set(key, (c = document.createElement('canvas')))
  c.width = w // also clears it
  c.height = h
  return c.getContext('2d')
}
export function figureEdge(source, target, unit, P) {
  const { width: w, height: h } = source,
    out = target.getContext('2d'),
    tint = (ctx, color) => {
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = color
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'source-over'
    }
  const dark = pad('dark', w, h)
  dark.drawImage(source, 0, 0)
  tint(dark, P.ink)
  const rim = pad('rim', w, h)
  rim.drawImage(source, 0, 0)
  rim.globalCompositeOperation = 'destination-out'
  rim.drawImage(source, LINE.rim[0] * unit, LINE.rim[1] * unit)
  tint(rim, P.rim)
  out.clearRect(0, 0, w, h)
  const steps = Math.ceil(LINE.heavy[0] * unit / 2) // 2 px apart, so thin limbs thicken instead of doubling
  for (let i = steps; i > 0; i--)
    out.drawImage(dark.canvas, (LINE.heavy[0] * unit * i) / steps, (LINE.heavy[1] * unit * i) / steps)
  out.drawImage(source, 0, 0)
  out.drawImage(rim.canvas, 0, 0)
}

export function sunLight() {
  const { shadowAzimuth, elevation } = LIGHT.sun,
    a = T.MathUtils.degToRad(shadowAzimuth), e = T.MathUtils.degToRad(elevation),
    sun = new T.DirectionalLight('#ffffff', 1)
  sun.position.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(26)
  sun.castShadow = true
  sun.shadow.mapSize.set(LIGHT.shadowMap, LIGHT.shadowMap)
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 4, far: 48 })
  sun.shadow.radius = LIGHT.shadowRadius
  sun.shadow.bias = -0.0015
  return sun
}

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }'
const quad = (fragmentShader, uniforms) =>
  new FullScreenQuad(new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false }))
const blurPass = quad(
  `varying vec2 vUv; uniform sampler2D t; uniform vec2 stepUv; uniform float sigma;
  void main() {
    vec4 sum = vec4( 0.0 ); float total = 0.0;
    for ( int i = -12; i <= 12; i ++ ) {
      float x = float( i ) * sigma / 4.0, w = exp( -0.5 * x * x / max( sigma * sigma, 1e-4 ) );
      sum += texture2D( t, vUv + stepUv * x ) * w; total += w;
    }
    gl_FragColor = sum / total;
  }`,
  { t: { value: null }, stepUv: { value: new T.Vector2() }, sigma: { value: 0 } },
)
const copyPass = quad(
  `varying vec2 vUv; uniform sampler2D t;
  void main() { gl_FragColor = vec4( texture2D( t, vUv ).rgb, 1.0 ); }`,
  { t: { value: null } },
)
const outPass = quad(
  `varying vec2 vUv; uniform sampler2D t;
  void main() { gl_FragColor = vec4( texture2D( t, vUv ).rgb, 1.0 );
    #include <colorspace_fragment>
  }`,
  { t: { value: null } },
)
let targets
function sized(w, h) {
  if (targets?.w === w && targets.h === h) return targets
  if (targets) for (const t of [targets.far, targets.a, targets.stage]) t.dispose()
  const make = (samples, depth) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples, depthBuffer: depth })
  return (targets = { w, h, far: make(4, true), a: make(0, false), stage: make(4, true) })
}
// Far world, blurred as one plate, then the sharp stage, then prop ink.
// Two focal layers, not per-pixel depth of field. Enough while focus stays on the bridge; use Clyde's
// lens pass if a shot has to rack focus between two things that are both on the stage.
export function presentDiorama(renderer, scene, cam) {
  const { far, palette: P, farSigma = LENS.farSigma } = scene.userData,
    { x: w, y: h } = renderer.getDrawingBufferSize(new T.Vector2()),
    rt = sized(w, h),
    shadowType = renderer.shadowMap.type
  renderer.toneMapping = T.NoToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap // honours shadow.radius, so the edge softness is a token
  renderer.setRenderTarget(rt.far)
  renderer.render(far, cam)
  const u = blurPass.material.uniforms
  u.sigma.value = farSigma * w
  for (const [from, to, x, y] of [[rt.far, rt.a, 1 / w, 0], [rt.a, rt.far, 0, 1 / h]]) {
    u.t.value = from.texture
    u.stepUv.value.set(x, y)
    renderer.setRenderTarget(to)
    blurPass.render(renderer)
  }
  renderer.setRenderTarget(rt.stage)
  renderer.clear()
  copyPass.material.uniforms.t.value = rt.far.texture
  copyPass.render(renderer)
  renderer.autoClear = false
  scene.traverse((o) => o.userData.inkLine && (o.material.linewidth = (LINE.crease * w) / 720))
  renderer.render(scene, cam)
  outline(renderer, scene, cam, { outline: LINE.prop, ink: P.ink })
  renderer.autoClear = true
  renderer.setRenderTarget(null)
  outPass.material.uniforms.t.value = rt.stage.texture
  outPass.render(renderer)
  renderer.shadowMap.type = shadowType // a photoreal shot after this one keeps its own shadow edges
}
