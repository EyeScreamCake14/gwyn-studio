import * as T from 'three'
import { checkRail } from './options.js'
// +Z forward, Y up, running surface at Y=0. Distances in metres.
export function rail({ gauge = 1.435, wheelRadius: r = 0.46, taper = 0.05, flange = 0.035 } = {}) {
  checkRail({ gauge, wheelRadius: r, taper, flange })
  const iron = 0x38414b,
    brass = 0xda993d,
    red = 0x942729
  function part(parent, geometry, color, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, metalness: 0.48, roughness: 0.52 }))
    m.castShadow = m.receiveShadow = true
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(p, color, x, y, z, w, h, d) {
    return part(p, new T.BoxGeometry(w, h, d), color, x, y, z)
  }
  function wheel(side = 1) {
    const w = r * 0.17
    const profile = [
      [0, -w],
      [r + flange, -w],
      [r + flange, -0.74 * w],
      [r + w * taper, -0.55 * w],
      [r - w * taper, w],
      [0.84 * r, w],
      [0.76 * r, 0.55 * w],
      [0.22 * r, 0.55 * w],
      [0.2 * r, w],
      [0, w],
    ]
    const geo = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      80,
    )
    geo.rotateZ((-side * Math.PI) / 2)
    return geo
  }
  function wheelset() {
    const root = new T.Group()
    part(root, new T.CylinderGeometry(r * 0.16, r * 0.16, gauge + r * 0.6, 24), iron).rotation.z = Math.PI / 2
    for (const side of [-1, 1]) {
      part(root, wheel(side), iron, (side * gauge) / 2)
      part(
        root,
        new T.CylinderGeometry(0.16 * r, 0.16 * r, 0.09 * r, 18),
        brass,
        side * (gauge / 2 + 0.18 * r),
        0.54 * r,
      ).rotation.z = Math.PI / 2
    }
    root.userData.axleHeight = r
    root.position.y = r
    root.roll = (s) => {
      root.rotation.x = -s / r
    }
    return root
  }
  function bogie() {
    const root = new T.Group(),
      axles = [wheelset(), wheelset()]
    axles.forEach((ax, i) => {
      root.add(ax)
      ax.position.z = (i ? 1 : -1) * r * 1.5
    })
    for (const side of [-1, 1]) box(root, iron, side * gauge * 0.32, r * 1.2, 0, 0.14, r * 0.6, 4 * r)
    root.roll = (s) => axles.forEach((a) => a.roll(s))
    return root
  }
  function coupler(root, z) {
    return box(root, iron, 0, 2.15 * r, z, 0.22, 0.19, 0.74)
  }
  function vehicle(engine) {
    const root = new T.Group(),
      units = [bogie(), bogie()],
      L = r * 16,
      W = gauge * 1.65
    units.forEach((b, i) => {
      root.add(b)
      b.position.z = (i ? 1 : -1) * L * 0.3
      coupler(root, ((i ? 1 : -1) * L) / 2)
    })
    box(root, red, 0, 2.3 * r, 0, W, 0.45 * r, L)
    const deck = 2.525 * r
    if (engine) {
      const R = W * 0.36
      part(root, new T.CylinderGeometry(R, R, L * 0.66, 48), iron, 0, deck + R, L * 0.13).rotation.x =
        Math.PI / 2
      for (const z of [0.01, 0.21, 0.39])
        part(root, new T.TorusGeometry(R, 0.04, 10, 48), brass, 0, deck + R, z * L)
      part(root, new T.CylinderGeometry(0.32 * R, 0.2 * R, 1.5 * R, 24), iron, 0, deck + 2.45 * R, L * 0.36)
      box(root, 0x24614a, 0, deck + 1.5 * R, -0.34 * L, W, 3 * R, 0.28 * L)
      for (const side of [-1, 1])
        box(root, 0x8cb6bc, side * W * 0.5, deck + 2.2 * R, -0.34 * L, 0.03, R, 0.17 * L)
      box(root, iron, 0, deck + 3 * R, -0.34 * L, 1.1 * W, 0.14, 0.32 * L)
      part(
        root,
        new T.CylinderGeometry(0.2 * R, 0.2 * R, 0.22, 24),
        0xffdf7a,
        0,
        deck + R,
        0.465 * L,
      ).rotation.x = Math.PI / 2
    } else {
      box(root, 0x855237, 0, deck + W * 0.42, 0, W, W * 0.84, L * 0.95)
      for (let j = -4; j <= 4; j++)
        box(root, iron, 0, deck + W * 0.42, j * L * 0.11, W * 1.03, W * 0.87, 0.07)
    }
    root.roll = (s) => units.forEach((b) => b.roll(s))
    return root
  }
  function track(parent, points, spacing = 0.62) {
    if (
      !Array.isArray(points) ||
      !points.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))
    )
      throw Error('Invalid track points')
    if (!(Number.isFinite(spacing) && spacing > 0 && points.length >= 2)) throw Error('Invalid track')
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const length = path.getLength()
    if (!(length > 0)) throw Error('Empty track')
    function place(obj, s) {
      const axleHeight = obj.userData.axleHeight ?? 0
      const u = T.MathUtils.clamp(s / length, 0, 1)
      obj.position.copy(path.getPointAt(u))
      obj.quaternion.setFromRotationMatrix(
        new T.Matrix4().lookAt(path.getTangentAt(u), new T.Vector3(), obj.up),
      )
      obj.translateY(axleHeight)
      obj.roll?.(u * length)
      return obj
    }
    const n = Math.ceil(length / spacing),
      dummy = new T.Object3D()
    const sleepers = new T.InstancedMesh(
      new T.BoxGeometry(1.8 * gauge, 0.14, 0.23),
      new T.MeshStandardMaterial({ color: 0x74533c }),
      n,
    )
    parent.add(sleepers)
    for (let i = 0; i < n; i++) {
      place(dummy, i * spacing)
      dummy.translateY(-0.19)
      dummy.updateMatrix()
      sleepers.setMatrixAt(i, dummy.matrix)
    }
    for (const side of [-1, 1]) {
      const line = Array.from({ length: n + 1 }, (_, i) =>
        place(dummy, (length * i) / n)
          .translateX((side * gauge) / 2)
          .translateY(-0.06)
          .position.clone(),
      )
      part(parent, new T.TubeGeometry(new T.CatmullRomCurve3(line), n * 3, 0.06, 12), iron)
    }
    return { path, length, place, sleepers }
  }
  return {
    wheel,
    wheelset,
    bogie,
    coupler,
    wagon: () => vehicle(false),
    locomotive: () => vehicle(true),
    track,
  }
}
