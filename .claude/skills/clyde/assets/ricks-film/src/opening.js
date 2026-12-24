// Beat 1 (STORYBOARD.md). Two armed men hide from a number. A duck passes, the Smith cranks, and the number goes up by one.
// f is the film's frame and h counts from LEAD, where the sign's action starts. The last beat returns to this acting.
import { camera } from './world.js'
import { captain, warden, smith } from './style/cast.js'
import { framing } from './style/cameraDirector.js'
import { SIGN } from './style/signProps.js'
import { blinking, breathe, clamp01, cubic, snapPose } from './style/animationCurves.js'
import { ducked, mix, proud, rattle, span, stretch, tremble } from './style/moves.js'
import { RIG } from './style/styleTokens.js'
import { HIDE, gripAt, guard } from './stage.js'
import { DARE, HOOK, LEAD } from './timelineBeats.js'

const PROUD = { captain: 0.92, warden: 0.8 } // how far each rises when he plays the hero
export function opening({ tick, capt, ward, maker, board, fork, tray, wall, flyby }) {
  // Trembling stops dead for the heroics and the take, comes back stronger, and eases for the glare.
  const fear = (h) => (h + LEAD > DARE.captain.pop && h + LEAD < DARE.captain.take + 5 ? 0 : h < HOOK.flap[1] ? 1 : h <= HOOK.hat.clink ? 0 : h < HOOK.accuse ? 1.25 : 0.3),
    shiver = (f, seed) => fear(f - LEAD) * tremble(f, seed)
  return (u, d, sc, f) => {
    const h = f - LEAD, blink = (who) => blinking(h < 0 ? f : h, who.seed), near = mix(1, DARE.push[2], cubic(span(f, DARE.push[0], DARE.push[1]))),
      p = framing({ zoom: mix(near, HOOK.push[2], cubic(span(h, HOOK.push[0], HOOK.push[1]))) })
    camera(p.pos, p.at, p.fov)
    tick(f)

    // The number.
    const flipped = h >= HOOK.flap[1], fall = span(h, ...HOOK.flap) ** 1.7, bounce = h === HOOK.flap[1] + 1 ? 0.9 : h === HOOK.flap[1] + 2 ? 0.96 : 1
    board.show(3, h < HOOK.flap[0] ? 3 : 4, flipped ? bounce : fall)
    board.group.rotation.z = flipped ? rattle(h - HOOK.flap[1]) : 0

    // The Smith: admires both heroes, watches a duck go over, winds up, throws his weight on the crank, and is delighted.
    const wind = cubic(span(h, ...HOOK.wind)), back = Math.PI * 0.28, angle = Math.PI / 2 + back * wind - (2 * Math.PI + back) * cubic(span(h, ...HOOK.crank)),
      heave = h < HOOK.heave ? -0.8 * wind : mix(-0.8, 1, snapPose(h - HOOK.heave)) * (1 - cubic(span(h, 43, 54))),
      dip = 0.07 * wind * (h < HOOK.crank[0] ? 1 : 0) + 0.18 * Math.sin(Math.PI * span(h, ...HOOK.crank)),
      watching = h >= HOOK.watch[0] && h < HOOK.watch[1], w = span(h, ...HOOK.watch), admires = f >= DARE.captain.pop + 8 && f < DARE.captain.take + 8,
      grip = gripAt({ maker, board }, p, angle)
    board.turn(angle)
    maker.pose(f, {
      blink: blink(smith), face: admires || (h >= HOOK.watch[0] && !flipped) ? 'delighted' : 'happy_squint', look: admires ? [f < DARE.captain.grab ? -1 : 1, 0.1] : watching ? [mix(-1, -0.5, w), mix(-0.4, -1.2, w)] : flipped || h < HOOK.watch[0] ? [-0.15, -0.2] : [0.9, -0.7],
      lean: heave * 8, tilt: heave * 3 + (h > 62 ? Math.sin(((h - 62) / 46) * Math.PI * 2) * 3 : 0), bob: breathe(f, smith.seed).bob - dip,
      front: { target: grip, bend: 1, held: true }, back: { target: [-0.33, 1.5], bend: -1 }, feet: [[-0.24, 0], [0.22, 0.02]],
    })

    // The passing duck: only ever a shadow. It is quickest at the back and slower on the sunlit front, where it reads.
    const t = span(h, ...HOOK.shadow), s = 1.45 * t - 0.45 * t * t
    flyby.group.visible = t > 0 && t < 1
    flyby.cast(mix(-1.0, -0.68, s), mix(-2.0, 4.05, s), 0.05, 0.5 + 0.5 * Math.cos(h * 1.35), 0.88)

    // The two rivals.
    const cd = ducked(h, HOOK.captain, 0.42) + ducked(f, DARE.captain, 0.42), wd = ducked(h, HOOK.warden, 0.18) + ducked(f, DARE.warden, 0.18), [cx, cy, cDrop] = HIDE.captain, [wx, wy, wDrop] = HIDE.warden,
      cUp = proud(f, DARE.captain), wUp = proud(f, DARE.warden), glare = snapPose(Math.max(0, h - HOOK.accuse)),
      cGrab = snapPose(Math.max(0, f - DARE.captain.grab)) * Math.min(1, cUp), wGrab = snapPose(Math.max(0, f - DARE.warden.grab)) * Math.min(1, wUp),
      cLift = stretch(h, HOOK.captain) + stretch(f, DARE.captain) - cd * cDrop + cUp * PROUD.captain + glare * 0.1,
      wLift = stretch(h, HOOK.warden) + stretch(f, DARE.warden) - wd * wDrop + wUp * PROUD.warden + glare * 0.1,
      hero = (up, { take }) => up > 0.3 && f <= take,
      onHip = (up, { grab }) => clamp01(up) * (1 - clamp01(snapPose(Math.max(0, f - grab)))), hip = onHip(cUp, DARE.captain), rest = mix(1.9, 1.4, onHip(wUp, DARE.warden)), // hands on hips until each man grabs his weapon
      loose = HOOK.hat.path[h - HOOK.hat.from], hat = loose ? [(loose[0] - cLift) / RIG.head.skin, loose[1]] : [0, shiver(f, 4) * 2.2]
    capt.group.position.set(cx + shiver(f, 1) * 0.026 - cd * 0.08, cy + cLift, 0)
    capt.pose(f, {
      blink: blink(captain), face: hero(cUp, DARE.captain) ? 'smug_grin' : h >= HOOK.accuse + 3 ? 'angry_scowl' : h > HOOK.captain.take ? 'nervous_grimace' : 'wide_eyed_shock',
      look: [1, 0.05], tilt: -3 + shiver(f, 8) * 1.2 - cUp * 4 - glare * 4, hat, bob: 0,
      front: { target: [mix(0.53 + cd * 0.08, 0.36, hip), mix(2.8 - cLift - cd * 0.45 + cGrab * 0.5, 1.36, hip)], bend: cd > 0.5 || hip > 0.5 ? 1 : -1 }, back: { target: [-0.2, 1.5], bend: -1 },
    })
    fork.position.set(-1.5 + shiver(f, 2) * 0.016, 1.62 - cd * 0.45 + cGrab * 0.5, 0.5)
    fork.rotation.z = -0.17 + shiver(f, 3) * 0.022
    fork.translateY(-2.6)
    ward.group.position.set(wx + shiver(f, 5) * 0.026, wy + wLift, 0)
    ward.pose(f, {
      blink: blink(warden), face: hero(wUp, DARE.warden) ? 'smug_grin' : h >= HOOK.accuse + 3 ? 'angry_scowl' : 'wide_eyed_shock', look: [-1, 0.05], tilt: 3 + shiver(f, 9) * 1.4 + wUp * 4 + glare * 4, bob: 0,
      front: { target: [-0.3, rest], bend: rest < 1.65 ? -1 : 1 }, back: { target: [0.27, rest], bend: 1 },
    })
    tray.position.set(1.87 + shiver(f, 6) * 0.02, 1.21 + wd * 0.12 + wGrab * 0.55, 0.2)
    tray.rotation.set(-0.08, -0.2, shiver(f, 7) * 0.025)

    wall.forEach((v, i) => v.userData.pose({ turn: Math.sin(f * 0.05 + i * 2.1) > 0.3 ? 0.4 : -0.25, nod: Math.max(0, Math.sin(f * 0.09 + i * 1.7) - 0.7), wag: Math.sin(f * 0.9 + i) * (Math.sin(f * 0.07 + i * 3) > 0.75 ? 0.4 : 0) }))
    return [guard('captain face', cx, 2.75 + cy + cLift, 0, 40), guard('smith face', 0.66 + heave * 0.36, 2.7, -0.35, 44), guard('warden eyes', wx, 2.8 + wy + wLift, 0, 36), guard('number', SIGN.at[0], SIGN.y, SIGN.at[2] + 0.15, 60)]
  }
}
