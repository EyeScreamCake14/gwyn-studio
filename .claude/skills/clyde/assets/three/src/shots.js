// Short original demo. Register a fresh factory for each shot in the new story.
import { sightline } from './continuity.js'
import {
  cam,
  T,
  F,
  t,
  PI,
  world,
  scene,
  camera,
  screen,
  player,
  group,
  box,
  cyl,
  ball,
  halo,
  shadow,
  mat,
  timber,
  steel,
  batch,
  clamp,
  s,
  sin,
  cos,
  rand,
  lerp,
  abs,
} from './world.js'
import { realWorld, terrain, water, surface, inked } from './photoreal.js'
const guard = (name, x, y, z, r) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
}
function harbor(close) {
  // Step 4 world: a photoreal late-afternoon harbour. Sun, scale and look come from world in timing.json.
  const set = realWorld({ shadow: { area: 16, center: [0, 0, 0] } })
  water(scene, set, { level: -1.6 })
  const hills = terrain(scene, {
    size: 1800,
    segments: 180,
    height: 30,
    scale: 160,
    base: -22,
    rim: 150,
    surface: 'grass',
    tile: 9,
    name: 'shore',
  })
  const pier = group(),
    plank = surface('wood', { repeat: [3, 0.4] }),
    post = surface('wood', { repeat: [1, 2], tint: '#9a8a7c' }),
    iron = surface('metal', { tint: '#56606b' }),
    red = surface('paint', { repeat: [1, 1] })
  for (let i = 0; i < 36; i++) {
    const b = box(pier, plank, (rand(i * 3) - 0.5) * 0.04, -0.11 + rand(i * 7) * 0.012, 5 - i * 0.46, 4.5, 0.22, 0.43)
    b.rotation.y = (rand(i * 11) - 0.5) * 0.012
  }
  for (let i = 0; i < 7; i++)
    for (let a of [-1, 1]) {
      cyl(pier, post, 2.12 * a, -0.8, 4 - 2 * i, 0.13, 2.4)
      cyl(pier, iron, 2.12 * a, 0.42, 4 - 2 * i, 0.15, 0.08)
    }
  for (let i = 0; i < 14; i++) {
    const x = -160 + i * 23 + rand(i) * 9,
      z = -230 - rand(i * 5) * 40,
      y = hills.heightAt(x, z)
    if (y > -1.4) box(pier, i % 3 ? surface('concrete', { tint: '#c9c2b8' }) : red, x, y + 3, z, 9 + rand(i) * 8, 6 + rand(i * 2) * 8, 8)
  }
  pier.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true
  })
  batch(pier)
  pier.traverse((o) => {
    if (o.isInstancedMesh) o.castShadow = o.receiveShadow = true
  })
  const keeper = inked(player('kid', 0.96)),
    x = 0.647,
    z = 0.56
  cyl(scene, iron, x, 0.15, z, 0.354, 0.3)
  cyl(scene, red, x, 0.362, z, 0.304, 0.146)
  const amber = new T.MeshStandardMaterial({ color: '#ffd27a', emissive: 0xff8a1c, roughness: 0.25 })
  cyl(scene, amber, x, 0.729, z, 0.25, 0.629)
  cyl(scene, red, x, 1.066, z, 0.323, 0.097)
  cyl(scene, iron, x, 1.167, z, 0.236, 0.096)
  const lamp = new T.PointLight('#ffb35c', 0, 6, 2)
  lamp.position.set(x, 0.75, z + 0.4)
  scene.add(lamp)
  const bead = ball(scene, new T.MeshStandardMaterial({ color: '#e2501a', roughness: 0.42 }), x, 2.43, z, 0.195, 0.195, 0.195, 32)
  scene.traverse((o) => {
    if (o.isMesh && o.name !== 'water' && !o.material.transparent) o.castShadow = o.receiveShadow = true
  })
  return (u) => {
    const hit = s(32, 37),
      r =
        F < 32
          ? 1.8 * (1 - (F / 32) ** 2)
          : F < 55
            ? 0.56 * abs(sin(((F - 32) * PI) / 11.5)) * (1 - (F - 32) / 23)
            : 0
    bead.position.y = 1.41 + r
    amber.emissiveIntensity = 0.05 + hit * 5
    lamp.intensity = hit * 3
    const a = close ? s(0, 1, u) : s(0, 25, F)
    camera(
      close ? lerp([0.51, 1.75, 5.17], [0.02, 1.56, 4.96], a) : lerp([-1.21, 1.68, 7.4], [-0.44, 1.54, 6.41], a),
      [0.01, close ? 1.317 : 1.58, 0],
      54,
    )
    keeper(-0.599, 0.004, 0.097, {
      pose: close ? 'cheer' : 'hips',
      em: close ? 'joy' : 'worry',
      look: 1,
      down: 0.82 - r * 0.86,
      tilt: 4 * sin(t * 5),
    })
    return [
      guard('face', -0.599, 1.69, 0.097, close ? 111 : 89),
      sightline(cam, 'ball', bead.position, 46, [pier]),
    ]
  }
}
export const shots = { drop: () => harbor(false), light: () => harbor(true) }
