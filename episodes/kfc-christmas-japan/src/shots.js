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
const guard = (name, x, y, z, r) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
}
function harbor(close) {
  world(false, 0.021)
  const pier = group(),
    wood = timber('#f7d7b8'),
    iron = steel('#35445b'),
    red = steel('#dd3824')
  box(pier, '#278aaf', 0, -1.68, -7, 1000, 0.2, 710)
  for (let i = 0; i < 36; i++) box(pier, wood, 0, -0.11, 5 - i * 0.46, 4.5, 0.22, 0.443)
  for (let i = 0; i < 7; i++)
    for (let a of [-1, 1]) {
      cyl(pier, wood, 2.12 * a, -0.39, 4 - 2 * i, 0.11, 3.52)
      cyl(pier, iron, 2.12 * a, 1.35, 4 - 2 * i, 0.13, 0.083)
    }
  for (let i = 0; i < 42; i++) {
    let h = rand(71 * i) * 6.2,
      x = -47 + rand(i) * 94
    cyl(pier, i % 2 ? '#6d536a' : '#9d7373', x, -3 + h, -27 - rand(67 * i) * 22, 2.25, 5.12, 'y', 7, 1.9)
  }
  for (let i = 0; i < 84; i++)
    box(pier, '#95dbe1', (rand(41 * i) - 0.5) * 35, -1.565, -9 - rand(33 * i) * 14, rand(i) * 2, 0.03, 0.07)
  batch(pier)
  const keeper = player('kid', 0.96),
    x = 0.647,
    z = 0.56
  cyl(scene, iron, x, 0.15, z, 0.354, 0.3)
  cyl(scene, red, x, 0.362, z, 0.304, 0.146)
  const amber = mat('#ffc546', { emissive: 0xff8115 })
  cyl(scene, amber, x, 0.729, z, 0.25, 0.629)
  cyl(scene, red, x, 1.066, z, 0.323, 0.097)
  cyl(scene, iron, x, 1.167, z, 0.236, 0.096)
  const light = halo(scene, x, 0.752, z + 0.28, 2.21, '#ffcf45', 0.77, true)
  const bead = ball(scene, steel('#ed5515'), x, 2.43, z, 0.195, 0.195, 0.195, 26)
  const sh = shadow(scene, x, 0.007, z, 1.18, 0.92)
  return (u) => {
    const hit = s(32, 37),
      r =
        F < 32
          ? 1.8 * (1 - (F / 32) ** 2)
          : F < 55
            ? 0.56 * abs(sin(((F - 32) * PI) / 11.5)) * (1 - (F - 32) / 23)
            : 0
    bead.position.y = 1.41 + r
    amber.emissiveIntensity = hit * 1.7
    light.material.opacity = hit * 0.92
    sh.material.opacity = 0.51 + 0.18 * hit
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
