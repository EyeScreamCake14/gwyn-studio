import * as T from 'three'
// Curved face decal over a solid head. The hull is expanded in model units.
export function toon3d(
  parent,
  { height = 1.8, outline = 0.012, ink = '#191724', coat = '#147779', skin = '#e7ac79' } = {},
) {
  if (!(height > 0 && outline >= 0)) throw Error('Invalid figure')
  const root = new T.Group()
  root.userData.rasterEffect = 'toon3d'
  parent.add(root)
  root.scale.setScalar(height / 1.8)
  function oval(color, x, y, z, a, b, d) {
    const g = new T.SphereGeometry(1, 32, 24).scale(a, b, d)
    const mesh = new T.Mesh(g, new T.MeshToonMaterial({ color }))
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.userData.outline = false
    root.add(mesh)
    if (outline) {
      const hull = g.clone(),
        p = hull.attributes.position,
        n = hull.attributes.normal
      for (let i = 0; i < p.count; i++) {
        const v = new T.Vector3()
          .fromBufferAttribute(p, i)
          .addScaledVector(new T.Vector3().fromBufferAttribute(n, i), outline)
        p.setXYZ(i, v.x, v.y, v.z)
      }
      mesh.add(new T.Mesh(hull, new T.MeshBasicMaterial({ color: ink, side: T.BackSide })))
    }
    return mesh
  }
  oval(coat, 0, 0.97, 0, 0.31, 0.4, 0.2)
  const arms = []
  for (const side of [-1, 1]) {
    oval(ink, side * 0.14, 0.39, 0, 0.115, 0.36, 0.115)
    oval(ink, side * 0.14, 0.095, 0.055, 0.135, 0.095, 0.2)
    const pivot = new T.Group()
    root.add(pivot)
    pivot.position.set(0.29 * side, 1.19, 0)
    pivot.add(oval(coat, 0, -0.22, 0, 0.095, 0.29, 0.1), oval(skin, 0, -0.52, 0, 0.1, 0.115, 0.1))
    arms.push(pivot)
  }
  const head = oval(skin, 0, 1.51, 0, 0.285, 0.29, 0.27)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d'),
    map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const face = new T.Mesh(
    new T.SphereGeometry(1, 40, 24, Math.PI * 0.18, Math.PI * 0.64, 0.55, 2).scale(0.288, 0.293, 0.273),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  head.add(face)
  function update({ mouth = 'rest', blink = false, tilt = 0, yaw = 0, left = 0, right = 0 } = {}) {
    head.rotation.set(0, yaw, tilt)
    arms[0].rotation.z = -left
    arms[1].rotation.z = right
    c.clearRect(0, 0, 256, 256)
    c.fillStyle = c.strokeStyle = ink
    c.lineWidth = 6
    c.lineCap = 'round'
    for (const x of [82, 174]) {
      c.beginPath()
      c.ellipse(x, 105, 10, blink ? 2 : 17, 0, 0, 2 * Math.PI)
      c.fill()
    }
    c.beginPath()
    if (mouth === 'open') {
      c.ellipse(128, 171, 17, 23, 0, 0, 2 * Math.PI)
      c.fill()
    } else {
      c.moveTo(100, 164)
      c.quadraticCurveTo(128, mouth === 'smile' ? 202 : mouth === 'frown' ? 138 : 164, 156, 164)
      c.stroke()
    }
    map.needsUpdate = true
  }
  update()
  // Expose the actual live hand meshes. No extra pivots or renderer changes.
  const [leftHand, rightHand] = arms.map((joint) => joint.children[1])
  const landmarks = { head, leftHand, rightHand }
  return { root, head, leftHand, rightHand, landmarks, update }
}
