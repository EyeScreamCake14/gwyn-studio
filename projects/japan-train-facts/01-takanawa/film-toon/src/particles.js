import * as T from 'three'
// size, vertical velocity, acceleration, spread, colour, aspect ratio
const styles = {
  steam: [0.2, 1, 0.2, 0.4, 0xeefaff, 1],
  smoke: [0.4, 0.7, 0.1, 0.45, 0x656269, 1],
  dust: [0.05, 0.12, 0, 0.8, 0xc4a577, 1],
  hay: [0.035, 2, -6, 2, 0xd9b34f, 3],
  sparks: [0.024, 3, -5, 2, 0xffbb50, 0.16],
}
export function particles(
  parent,
  { kind = 'steam', count = 100, seed = 1, range = [0, 60], life = 42, origin = [0, 0, 0] } = {},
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
    !(life > 0 && range[1] > range[0])
  )
    throw Error('Invalid particles')
  const [size, vy, g, spread, color, aspect] = styles[kind]
  const hash = (i) => T.MathUtils.euclideanModulo(Math.sin(i * 31.7 + seed * 91.11) * 45721, 1)
  const geo = new T.PlaneGeometry(),
    opacity = new T.InstancedBufferAttribute(new Float32Array(count), 1)
  geo.setAttribute('opacityAt', opacity)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { colorAt: { value: new T.Color(color) }, soft: { value: aspect === 1 } },
    vertexShader: `attribute float opacityAt;varying float strength;varying vec2 coord;
 void main(){strength=opacityAt;coord=uv-.5;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 p.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform vec3 colorAt; uniform bool soft; varying vec2 coord; varying float strength;
 void main(){gl_FragColor=vec4(colorAt,strength*(soft?1.-smoothstep(.0,.5,length(coord)):1.));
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
  const births = Array.from({ length: count }, (_, i) => range[0] + hash(4 * i) * (range[1] - range[0]))
  function update(f) {
    births.forEach((birth, i) => {
      const age = T.MathUtils.clamp((f - birth) / life, 0, 1),
        t = (age * life) / 30
      const d = size * (aspect === 1 ? 0.4 + age : 1)
      matrix
        .makeScale(d * aspect, d, 1)
        .setPosition(
          (2 * hash(4 * i + 1) - 1) * spread * t,
          (vy * (0.6 + hash(4 * i + 2)) + 0.5 * g * t) * t,
          (2 * hash(4 * i + 3) - 1) * spread * t,
        )
      mesh.setMatrixAt(i, matrix)
      opacity.setX(i, age === 1 ? 0 : Math.sin(Math.PI * age) * 0.85)
    })
    opacity.needsUpdate = mesh.instanceMatrix.needsUpdate = true
  }
  update(range[0])
  return { mesh, births, update }
}
