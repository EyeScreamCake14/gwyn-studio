import * as T from 'three'
// size, vertical velocity, acceleration, spread, colour, aspect ratio
const styles = {
  steam: [0.2, 1, 0.2, 0.4, 0xeefaff, 1],
  smoke: [0.4, 0.7, 0.1, 0.45, 0x656269, 1],
  dust: [0.05, 0.12, 0, 0.8, 0xc4a577, 1],
  hay: [0.035, 2, -6, 2, 0xd9b34f, 3],
  sparks: [0.024, 3, -5, 2, 0xffbb50, 0.16],
}
// style overrides the preset's { size, vy, g, spread } and the peak opacity; for round particles, edge (0-0.45) is
// where the soft fall-off starts (0, the default, is soft from the centre; higher is a flatter cartoon disc) and
// rim (0-1) shades the edge a cool grey-blue so a white puff still reads against pale stone. A moving source (a chimney on a train)
// passes from(birthFrame), its position (relative to origin) when the particle left it, so the puff stays in the air
// behind the source instead of riding along with it.
const TUNABLE = ['size', 'vy', 'g', 'spread', 'peak', 'edge', 'rim']
export function particles(
  parent,
  { kind = 'steam', count = 100, seed = 1, range = [0, 60], life = 42, origin = [0, 0, 0], style = {}, from = null } = {},
) {
  if (
    !Object.hasOwn(styles, kind) ||
    !Number.isSafeInteger(seed) ||
    !Number.isInteger(count) ||
    count < 1 ||
    !Array.isArray(range) ||
    range.length !== 2 ||
    !range.every(Number.isFinite) ||
    !Array.isArray(origin) ||
    origin.length !== 3 ||
    !origin.every(Number.isFinite) ||
    !Number.isFinite(life) ||
    !(life > 0 && range[1] > range[0]) ||
    !style ||
    typeof style !== 'object' ||
    Object.entries(style).some(([k, v]) => !TUNABLE.includes(k) || !Number.isFinite(v)) ||
    (from !== null && typeof from !== 'function')
  )
    throw Error('Invalid particles')
  const preset = styles[kind],
    [size, vy, g, spread] = TUNABLE.slice(0, 4).map((k, i) => style[k] ?? preset[i]),
    [color, aspect] = preset.slice(4),
    peak = style.peak ?? 0.85
  const hash = (i) => T.MathUtils.euclideanModulo(Math.sin(i * 31.7 + seed * 91.11) * 45721, 1)
  const geo = new T.PlaneGeometry(),
    opacity = new T.InstancedBufferAttribute(new Float32Array(count), 1)
  geo.setAttribute('opacityAt', opacity)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      colorAt: { value: new T.Color(color) },
      rimAt: { value: new T.Color(0x9fbbd6) },
      soft: { value: aspect === 1 },
      edge: { value: T.MathUtils.clamp(style.edge ?? 0, 0, 0.45) },
      rim: { value: T.MathUtils.clamp(style.rim ?? 0, 0, 1) },
    },
    vertexShader: `attribute float opacityAt;varying float strength;varying vec2 coord;
 void main(){strength=opacityAt;coord=uv-.5;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 p.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform vec3 colorAt; uniform vec3 rimAt; uniform bool soft; uniform float edge; uniform float rim;
 varying vec2 coord; varying float strength;
 void main(){float r=length(coord);
 gl_FragColor=vec4(mix(colorAt,rimAt,rim*smoothstep(edge*.5,.5,r)),strength*(soft?1.-smoothstep(edge,.5,r):1.));
 #include <colorspace_fragment>
 }`,
  })
  const mesh = new T.InstancedMesh(geo, mat, count),
    matrix = new T.Matrix4()
  mesh.position.set(...origin)
  mesh.frustumCulled = false
  mesh.userData.noAO = true
  mesh.userData.rasterEffect = 'particles'
  parent.add(mesh)
  const births = Array.from({ length: count }, (_, i) => range[0] + hash(4 * i) * (range[1] - range[0])),
    starts = births.map((b) => {
      const p = from ? from(b) : [0, 0, 0]
      if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) throw Error('Invalid particles')
      return p
    })
  function update(f) {
    births.forEach((birth, i) => {
      const age = T.MathUtils.clamp((f - birth) / life, 0, 1),
        t = (age * life) / 30
      const d = size * (aspect === 1 ? 0.4 + age : 1)
      matrix
        .makeScale(d * aspect, d, 1)
        .setPosition(
          starts[i][0] + (2 * hash(4 * i + 1) - 1) * spread * t,
          starts[i][1] + (vy * (0.6 + hash(4 * i + 2)) + 0.5 * g * t) * t,
          starts[i][2] + (2 * hash(4 * i + 3) - 1) * spread * t,
        )
      mesh.setMatrixAt(i, matrix)
      opacity.setX(i, age === 1 ? 0 : Math.sin(Math.PI * age) * peak)
    })
    opacity.needsUpdate = mesh.instanceMatrix.needsUpdate = true
  }
  update(range[0])
  return { mesh, births, update }
}
