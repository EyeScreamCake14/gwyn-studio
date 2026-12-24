// The bridge set with the Ricks cast and props. Every shot starts from buildCast().
import { PerspectiveCamera } from 'three'
import { adopt, camera, screen } from './world.js'
import { buildDiorama, contact } from './style/environmentLayers.js'
import { makeFork, makeTray } from './style/props.js'
import { createCharacter } from './style/characterRig.js'
import { captain, warden, smith } from './style/cast.js'
import { framing } from './style/cameraDirector.js'
import { presentDiorama } from './style/toonOutlineShader.js'
import { SIGN, flapSign, duck, duckShadow } from './style/signProps.js'

// Return one of these for everything that must stay in frame. render.mjs warns when it leaves.
export const guard = (name, x, y, z, r) => { const [a, b, c] = screen(x, y, z); return { name, x: a, y: b, z: c, r } }

export const HIDE = { captain: [-1.97, -1.0, 0.62], warden: [2.03, -0.84, 0.5] }, // x, how far he has sunk behind his cover, how much further he can drop
  REACH = 0.6, // the Smith's crank hand is drawn this far in front of him, just clear of the handle
  DUCKS = [[-1.33, 0.15], [-0.38, Math.PI * 0.94], [2.2, 0.15]] // x on the back wall, heading
// Leave out what a story does not need, with the shadows it stands on: buildCast(film, ['sign', 'smith', 'crates']).
// Names: captain, fork, warden, tray, smith, sign, crates, jar, ducks.
// Everything is still returned, so code that poses a missing piece does no harm.
export function buildCast(film, without = []) {
  const has = (name) => !without.includes(name)
  const { scene, P, tick } = buildDiorama({
    crates: has('crates') && [-1.87, 0.8], jar: has('jar') && [1.88, 0.8, 0.88],
  })
  scene.userData.present = presentDiorama
  adopt(scene, new PerspectiveCamera(50, 9 / 16, 0.1, 400))
  const capt = createCharacter(captain, P, { armPlane: 0.56 }), ward = createCharacter(warden, P, { armPlane: 0.1 }), maker = createCharacter(smith, P, { at: [0.66, 0, -0.35], armPlane: REACH }),
    board = flapSign(P), fork = makeFork(P), tray = makeTray(P), wall = DUCKS.map(([x, heading]) => {
      const d = duck(P)
      d.position.set(x, 1.85, -3.5)
      d.rotation.y = heading
      if (has('ducks')) scene.add(d)
      return d
    }),
    toSun = scene.children.find((o) => o.isDirectionalLight).position.clone().normalize(), flyby = duckShadow(toSun)
  board.group.position.set(...SIGN.at)
  fork.traverse((o) => { o.castShadow = false }) // its shadow would fall where only a shadow that tells the story should move
  for (const [name, o] of Object.entries({ captain: capt.group, warden: ward.group, smith: maker.group, sign: board.group, fork, tray })) if (has(name)) scene.add(o)
  flyby.group.visible = false // until a shot casts it
  scene.add(flyby.group)
  if (has('sign')) for (const x of [-0.66, 0.66]) contact(scene, SIGN.at[0] + x, SIGN.at[2], 0.42, 1.15)
  if (has('captain') && has('crates')) contact(scene, HIDE.captain[0], 0.05, 1.5, 0.5)
  if (has('warden') && has('jar')) contact(scene, HIDE.warden[0], 0.05, 1.5, 0.5)
  if (has('smith')) contact(scene, 0.66, -0.33, 0.85, 0.3)

  return { scene, P, tick, capt, ward, maker, board, fork, tray, wall, flyby, toSun }
}

// Where the Smith's hand must be drawn so that it covers the crank handle, for the camera pose p.
export function gripAt({ maker, board }, p, angle) {
  const [x, y, z] = board.handle(angle), plane = maker.group.position.z + REACH, k = (plane - p.pos[2]) / (z - p.pos[2])
  return [p.pos[0] + (x - p.pos[0]) * k - maker.group.position.x, p.pos[1] + (y - p.pos[1]) * k]
}
