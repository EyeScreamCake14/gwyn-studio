// Frames at 30 fps, set from the word times of the recording (assets/film-words.json). The picture reads these numbers, and a test holds the
// clack and the hat clink in assets/timing.json to them.
import { HANG, flaps } from './style/moves.js'

// Before the sign moves, the two men act out the first sentence. They pop up on "bravest" and dive on "hid".
export const DARE = {
  captain: { pop: 28, grab: 78, take: 130, peek: [142, 154], rise: [156, 176] },
  warden: { pop: 30, grab: 81, take: 131, peek: [145, 157], rise: [159, 178] },
  push: [142, 178, 1.05], // from, to, zoom, on "the number three"
}
// Everything in HOOK counts from this frame, which puts the clack (39) on the word "four".
export const LEAD = 181
export const HOOK = {
  shadow: [3, 31], // a duck passes overhead; wing flutter on 18, as it reaches the sunlit front
  watch: [9, 28], // the Smith's eyes follow it out of frame
  wind: [27, 31], // he leans away and pulls the crank back
  heave: 30, // then throws his weight on it
  crank: [33, 39],
  flap: [35, 39], // wooden clack on 39: 003 becomes 004
  // A two-frame stretch, out of sight, eyes creep back over the cover from .. to, then a slow rise from .. to.
  captain: { take: 40, peek: [52, 62], rise: [68, 99] },
  warden: { take: 41, peek: [57, 67], rise: [73, 101] },
  // The hat's own height and tilt from frame 39: carried up, hangs, falls, clinks on 45, rebounds.
  hat: { from: 39, clink: 45, path: HANG },
  push: [42, 69, 1.08], // from, to, zoom
  accuse: 124, // each glares at the other on "the other one's"
  end: 179,
}

// ---- the whole film ----
// The recording is untouched. Silence is added inside two of its own quiet gaps, for the two wordless gags.
export const PAUSES = [[40.25, 1.5], [45.7, 2]] // seconds into the recording, seconds added
export const filmTime = (t) => t + PAUSES.reduce((sum, [at, add]) => sum + (t > at ? add : 0), 0)
export const END = 2448
export const CUT = 2260 // the only join: a wing covers the lens, and behind it is a later day
export const BEAT = { 1: 0, 2: 360, 3: 550, 4: 784, 5: 1014, 6: 1200, 7: 1261, 8: 1409, 9: 1483, 10: 1591, 11: 1810, 12: 2157, 13: 2354 }

// Everything the number does: first landing, last landing, from, to, pace (below 1 speeds up as it goes).
const RUNS = [[LEAD + HOOK.flap[1], LEAD + HOOK.flap[1], 3, 4], [538, 566, 4, 12], [798, 886, 12, 48, 0.6], [1246, 1246, 48, 49], [1268, 1331, 49, 211],
  [1463, 1463, 211, 212], [1482, 1482, 212, 213], [1692, 1719, 213, 223], [2206, 2254, 223, 31], [2329, 2329, 2, 3]]
export const CLICKS = flaps(RUNS)
export const numberAt = (f) => CLICKS.findLast((c) => c.f <= f && (c.f < CUT) === (f < CUT))?.n ?? (f < CUT ? 3 : 2)

// Cues that picture and sound share, by beat. Words they sit on are in comments.
export const CUE = {
  // 2. "looked for enemy soldiers" · "None!" · "called ten guards" · "snacks"
  chalkMen: [388, 395, 402, 409], none: 434, whistle: 463, ten: [472, 503], slip: 476, bite1: 521, stream1: [526, 560],
  // 3. "counted ten helmets" · "said twelve" · "invisible!" · "called twenty guards"
  swing: [552, 594], chalkHelmets: [568, 571, 574, 577, 580, 583, 586, 589, 592, 595, 643, 656], sweat: 681, stamp: 748, twenty: [750, 782], bite2: 786,
  // 4. "The more guards they called" · "Did anyone ask" · "No."
  more: [798, 880], askWarden: 912, askCaptain: 946, wave: 940, no: 987,
  // 5. "At noon" · "lunch" · "went quiet" · "even shared his bread"
  bell: 1015, down: 1022, helmetsOff: 1050, toss: 1166, catch: 1184, bite3: 1194,
  // 6. No words: helmets tipped out, nothing, one flap.
  tip: 1205, crumbs: [1207, 1226], sees: 1230, haul: [1236, 1246], freeze: 1248,
  // 7. "went crazy!" · "Two hundred!" · "Charge!"
  swarm: [1262, 1345], slam: 1331, armsUp: 1344, rollLands: 1372, glint: 1379, charge: 1384,
  // 8. No words: the duck lands and the war stops.
  surge: 1409, land: 1424, forkGone: 1425, gong: 1446, dominoes: [1451, 1470], potStop: 1482,
  // 9. "It counts ducks?" · "What did you think it counted?"
  second: 1476, asks: 1484, getUp: [1508, 1536], shrug: 1538, points: 1558, crane: [1562, 1612],
  // 10. "More soldiers" · "crumbs" · "more ducks" · "more soldiers!"
  squeeze: [1596, 1640], pour: [1634, 1690], arrive: [1680, 1719], jump: 1776,
  // 11. "built two real ones" · "Scholars call that" · "lunch."
  sink: [1830, 2070], raise: 1908, lower: [1998, 2080], tails: 2129,
  // 12. "went home embarrassed" · "went home full" · "something new to count."
  leave: [2158, 2214], lift: [2196, 2244], home: [2200, 2252], wipe: [2250, 2270], snail: 2302, three: 2329, chewStop: 2334,
  // 13. "He told nobody." · "Guess who panicked?"
  bounce: 2358, hop: 2408, set: 2432,
}
