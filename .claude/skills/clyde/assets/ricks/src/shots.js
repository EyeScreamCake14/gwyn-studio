// A three-second sample of the Ricks parts working together. Replace it with your own story.
// The Smith adds one to a sign, and two armed men drop out of sight. f is the film's frame.
import { camera } from './world.js'
import { captain, warden, smith } from './style/cast.js'
import { framing } from './style/cameraDirector.js'
import { SIGN } from './style/signProps.js'
import { blinking, breathe, cubic, pick } from './style/animationCurves.js'
import { ducked, flaps, hatStays, mix, rattle, signDriver, span, stretch, tremble } from './style/moves.js'
import { HIDE, buildCast, gripAt, guard } from './stage.js'

const FLAP = 32, // the flap lands with the sample sound's click
  CAPTAIN = { take: FLAP + 2, peek: [54, 64], rise: [70, 88] }, WARDEN = { take: FLAP + 4, peek: [58, 68], rise: [72, 88] },
  signAt = signDriver(flaps([[FLAP, FLAP, 7, 8]]), { first: 7 })

function sample(film) {
  const cast = buildCast(film), { tick, capt, ward, maker, board, fork, tray, wall } = cast
  return (u, d, sc, f) => {
    const p = framing({ zoom: mix(1, 1.08, cubic(span(f, 40, 70))) }) // one slow push, after the surprise
    camera(p.pos, p.at, p.fov)
    tick(f)

    const s = signAt(f)
    board.show(s.from, s.to, s.fall)
    board.turn(s.angle)
    board.group.rotation.z = f >= FLAP ? rattle(s.since) : 0
    maker.pose(f, {
      blink: blinking(f, smith.seed), face: pick('happy_squint', [FLAP, 'delighted'])(f), look: [0, -0.2], lean: -5 * s.effort, bob: breathe(f, smith.seed).bob - 0.13 * s.effort,
      front: { target: gripAt(cast, p, s.angle), bend: 1, held: true }, back: { target: [-0.33, 1.5], bend: -1 }, feet: [[-0.24, 0], [0.22, 0.02]],
    })

    // Each man stretches for two frames, drops in three, then his eyes creep back over his cover.
    const [cx, cy, cDrop] = HIDE.captain, [wx, wy, wDrop] = HIDE.warden, cd = ducked(f, CAPTAIN, 0.42), wd = ducked(f, WARDEN, 0.18),
      cLift = stretch(f, CAPTAIN) - cd * cDrop, wLift = stretch(f, WARDEN) - wd * wDrop
    capt.group.position.set(cx + tremble(f, 1) * 0.024, cy + cLift, 0)
    capt.pose(f, {
      blink: blinking(f, captain.seed), face: pick('nervous_grimace', [CAPTAIN.take, 'wide_eyed_shock'])(f), look: [1, 0.05], tilt: -3, bob: 0,
      hat: hatStays(f - CAPTAIN.take, cLift, cDrop) ?? [0, tremble(f, 4) * 2], // the hat stays up while he drops
      front: { target: [0.53, 2.8 - cLift - cd * 0.45], bend: cd > 0.5 ? 1 : -1 }, back: { target: [-0.2, 1.5], bend: -1 },
    })
    fork.position.set(-1.5, 1.62 - cd * 0.45, 0.5)
    fork.rotation.z = -0.17 + tremble(f, 3) * 0.02
    fork.translateY(-2.6)
    ward.group.position.set(wx + tremble(f, 5) * 0.024, wy + wLift, 0)
    ward.pose(f, {
      blink: blinking(f, warden.seed), face: pick('nervous_grimace', [WARDEN.take, 'wide_eyed_shock'])(f), look: [-1, 0.05], tilt: 3, bob: 0,
      front: { target: [-0.3, 1.9], bend: 1 }, back: { target: [0.27, 1.9], bend: 1 },
    })
    tray.position.set(1.87, 1.21 + wd * 0.12, 0.2)
    tray.rotation.set(-0.08, -0.2, tremble(f, 7) * 0.02)
    wall.forEach((v, i) => v.userData.pose({ turn: Math.sin(f * 0.05 + i * 2.1) > 0.3 ? 0.4 : -0.25, nod: 0, wag: 0 }))
    return [guard('number', SIGN.at[0], SIGN.y, SIGN.at[2] + 0.15, 60)]
  }
}
export const shots = { sample }
