// The end of beat 12 and beat 13: a later day, and the way back to the first frame.
import { cam, camera } from './world.js'
import { captain, warden, smith } from './style/cast.js'
import { framing } from './style/cameraDirector.js'
import { SIGN } from './style/signProps.js'
import { blinking, breathe, cubic, pick } from './style/animationCurves.js'
import { arc, mix, rattle, span } from './style/moves.js'
import { roll } from './style/crowd.js'
import { snail } from './style/props.js'
import { wingWipe } from './style/flock.js'
import { signAt } from './act.js'
import { opening } from './opening.js'
import { DUCKS, HIDE, buildCast, gripAt, guard } from './stage.js'
import { CUE, CUT, END } from './timelineBeats.js'

const LANDED = CUE.hop + 17 // from here the opening's own acting takes over
const SHELLS = [{ lit: '#ffb3c1', mid: '#f07c98', shade: '#b94a6c' }, { lit: '#fffdf2', mid: '#f6eee0', shade: '#c4b2b4' }, { lit: '#ffe48a', mid: '#f6bd3c', shade: '#c17c1f' }]
export function later(film) {
  const cast = buildCast(film), open = opening(cast), { scene, P, tick, capt, ward, maker, board, fork, tray, wall, flyby } = cast,
    snails = DUCKS.map(([x], i) => { const h = snail(P, SHELLS[i]); h.position.set(x, 1.85, -3.5); h.scale.setScalar(1.12); h.rotation.y = i * 0.3 - 0.4; return h }),
    halves = [roll(P, true), roll(P, true)], wipe = wingWipe(P)
  for (const v of wall) scene.remove(v) // the ducks' places are taken
  scene.add(...snails, ...halves, wipe.group)
  const SEAT = { c: [-1.8, 0.33, 1.25], w: [1.98, -0.2, 1.27] } // the Warden sits clear of the third snail
  return (u, d, sc, f) => {
    const F = f - END // counts up to the first frame of the film, so nothing jumps when it loops
    snails.forEach((h, i) => { const t = i === 2 ? (f - CUE.snail) / 9 : 9; h.userData.pose({ grow: t < 0 ? 0 : t < 1 ? 1.45 * t * (2 - t) : 1 + 0.45 * Math.cos((t - 1) * 5) * Math.exp(-(t - 1) * 2.2), sway: Math.sin(F * 0.06 + i * 2) * 0.09 }) })
    wipe.group.visible = f < CUE.wipe[1]
    if (f >= LANDED) {
      halves.forEach((h) => (h.visible = false))
      return open(u, d, sc, F)
    }
    const p = framing()
    camera(p.pos, p.at, p.fov)
    if (wipe.group.visible) wipe.place(span(f, ...CUE.wipe), cam)
    tick(F)
    flyby.group.visible = false

    const s = signAt(f), grip = gripAt(cast, p, s.angle)
    board.show(s.from, s.to, s.fall)
    board.turn(s.angle)
    board.group.rotation.z = f >= CUE.three ? rattle(f - CUE.three) : 0
    maker.pose(F, {
      blink: blinking(f, smith.seed), face: pick('happy_squint', [CUE.snail + 3, 'delighted'], [CUE.three + 3, 'happy_squint'])(f), look: pick([-0.15, -0.2], [CUE.snail, [1, 0.5]], [CUE.three - 9, [0.9, -0.5]], [CUE.three + 3, [-0.15, -0.2]])(f),
      lean: -5 * s.effort, tilt: 4 * s.effort, bob: breathe(F, smith.seed).bob - 0.13 * s.effort, front: { target: grip, bend: 1, held: true }, back: { target: [-0.33, 1.5], bend: -1 }, feet: [[-0.24, 0], [0.22, 0.02]],
    })

    // Lunch for two, until the number moves. Then straight back behind their cover.
    const hop = cubic(span(f, CUE.hop, LANDED)), up = 1.7 * arc(span(f, CUE.hop, LANDED)), over = cubic(span(f, CUE.hop + 5, CUE.hop + 12)), still = 1 - cubic(span(f, CUE.chewStop, CUE.chewStop + 7)), chew = (k) => still * Math.max(0, Math.sin((Math.min(f, CUE.chewStop) - CUT) * 0.2 + k)),
      stare = (toEach, toSign) => pick([toEach * 0.7, 0], [CUE.chewStop, [toEach, -0.1]], [CUE.bounce + 12, [toEach, 0.25]], [CUE.hop - 14, [toEach, 0.05]])(f), swing = (k) => Math.sin(f * 0.11 + k) * 0.05,
      face = pick('happy_squint', [CUE.chewStop, 'neutral'], [CUE.bounce + 12, 'nervous_grimace'], [CUE.hop - 10, 'wide_eyed_shock'])(f),
      put = (who, seat, hide, sideways) => who.group.position.set(mix(seat[0], hide[0], hop), mix(seat[1], hide[1], hop) + up, mix(seat[2], 0, over)) // over the top of his cover, never through it
    put(capt, SEAT.c, HIDE.captain)
    put(ward, SEAT.w, HIDE.warden)
    const mc = chew(0), mw = chew(2.4), open1 = f >= CUE.hop ? cubic(span(f, CUE.hop, CUE.hop + 6)) : 0,
      cHand = [mix(mix(0.44, 0.14, mc), 0.53, open1), mix(mix(1.95, 2.42, mc), 2.8, open1)], wHand = [mix(mix(-0.44, -0.14, mw), -0.3, open1), mix(mix(1.95, 2.42, mw), 1.9, open1)]
    capt.pose(F, { blink: blinking(f, captain.seed), face, look: stare(1), tilt: mix(2, -3, hop), bob: 0, mouth: mc > 0.7 ? 'o' : undefined, front: { target: cHand, bend: -1 }, back: { target: [-0.24, 1.48], bend: -1 }, ...(hop < 0.3 ? { feet: [[-0.2, 0.5 + swing(0)], [0.18, 0.46 + swing(1.6)]] } : {}) })
    ward.pose(F, { blink: blinking(f + 31, warden.seed), face, look: stare(-1), tilt: mix(-2, 3, hop), bob: 0, mouth: mw > 0.7 ? 'o' : undefined, front: { target: wHand, bend: 1 }, back: { target: [0.27, mix(1.5, 1.9, hop)], bend: 1 }, ...(hop < 0.3 ? { feet: [[-0.2, 0.66 + swing(3)], [0.2, 0.62 + swing(4.4)]] } : {}) })
    halves.forEach((h, i) => { // the bread leaves both hands, bounces twice and rolls off toward us
      const side = i ? 1 : -1, who = i ? ward : capt, t = f - CUE.bounce - i * 5, at = i ? wHand : cHand, x = who.group.position.x + at[0], y = who.group.position.y + at[1] + 0.08, z = who.group.position.z + (i ? 0.2 : 0.62)
      h.visible = t < 62
      const y0 = y - 0.12, fall = 11, k = t < fall ? 1 - (t / fall) ** 2 : 0
      t < 0 ? h.position.set(x, y, z) : h.position.set(x - side * t * 0.024, 0.12 + (t < fall ? y0 * k : 0.35 * Math.abs(Math.sin(((t - fall) / 11) * Math.PI)) * Math.exp(-(t - fall) / 13)), z + t * 0.07)
      h.rotation.set(0, i ? Math.PI : 0, t < 0 ? 0.2 : -side * t * 0.2)
    })
    fork.position.set(-1.5, mix(2.2, 1.62, hop), mix(0.36, 0.5, hop))
    fork.rotation.z = mix(0.12, -0.17, hop)
    fork.translateY(-mix(2.2, 2.6, hop))
    tray.position.set(mix(2.5, 1.87, hop), mix(0.6, 1.21, hop), mix(0.42, 0.2, hop))
    tray.rotation.set(mix(-0.25, -0.08, hop), -0.2, 0)
    return [guard('number', SIGN.at[0], SIGN.y, SIGN.at[2] + 0.15, 60)]
  }
}
