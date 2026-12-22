import * as T from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
export function overlay(
  parent,
  points,
  { color = '#45eaff', width = 4, depthTest = true, range = [0, 30], ribbon = 0, segments = 128 } = {},
) {
  if (
    !(
      Number.isFinite(width) &&
      Number.isFinite(ribbon) &&
      Array.isArray(range) &&
      range.length === 2 &&
      range.every(Number.isFinite) &&
      Array.isArray(points) &&
      points.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)) &&
      width > 0 &&
      range[1] > range[0] &&
      points.length >= 2 &&
      Number.isInteger(segments) &&
      segments > 0 &&
      ribbon >= 0
    )
  )
    throw Error('Invalid overlay')
  const root = new T.Group(),
    curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  root.userData.rasterEffect = 'overlay'
  parent.add(root)
  const path = curve.getSpacedPoints(segments),
    positions = path.flatMap((v) => v.toArray())
  const props = { depthTest, transparent: true, depthWrite: false, toneMapped: false }
  for (const [size, alpha] of [
    [5, 0.1],
    [2.4, 0.3],
    [1, 1],
  ]) {
    const geometry = new LineGeometry().setPositions(positions)
    const material = new LineMaterial({
      ...props,
      color,
      linewidth: width * size,
      opacity: alpha,
      blending: size === 1 ? T.NormalBlending : T.AdditiveBlending,
    })
    const line = new Line2(geometry, material)
    line.onBeforeRender = (renderer) => {
      const viewport = renderer.getCurrentViewport(new T.Vector4())
      material.resolution.set(viewport.z, viewport.w)
      material.linewidth = (width * size * viewport.z) / 720
    }
    line.userData.noAO = true
    root.add(line)
  }
  if (ribbon) {
    const xyz = [],
      arc = [],
      index = []
    const sides = curve.computeFrenetFrames(segments, false).normals
    path.forEach((v, i) => {
      for (const sign of [-1, 1]) {
        xyz.push(
          ...v
            .clone()
            .addScaledVector(sides[i], (sign * ribbon) / 2)
            .toArray(),
        )
        arc.push(i / segments)
      }
      const j = i * 2
      if (i) index.push(j - 2, j - 1, j, j, j - 1, j + 1)
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('arc', new T.Float32BufferAttribute(arc, 1))
    g.setIndex(index)
    const strip = new T.Mesh(
      g,
      new T.ShaderMaterial({
        ...props,
        side: T.DoubleSide,
        uniforms: { tint: { value: new T.Color(color) } },
        vertexShader:
          'attribute float arc; varying float v; void main(){v=arc;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform vec3 tint; varying float v; void main(){gl_FragColor=vec4(tint*(.35+1.4*v),.65);
   #include <colorspace_fragment>
   }`,
      }),
    )
    strip.userData.noAO = true
    root.add(strip)
  }
  function update(f) {
    const n = Math.floor(segments * T.MathUtils.clamp((f - range[0]) / (range[1] - range[0]), 0, 1))
    for (const line of root.children) {
      if (line.isLine2) line.geometry.instanceCount = n
      else line.geometry.setDrawRange(0, n * 6)
    }
  }
  update(range[0])
  return { root, update }
}
