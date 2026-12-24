import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CLICKS, CUE, CUT, DARE, END, HOOK, LEAD, numberAt } from './src/timelineBeats.js'

test('beat 1 cues sit on the recorded words', () => {
  const plan = JSON.parse(readFileSync('assets/timing.json', 'utf8')),
    near = (f, text) => assert.ok(Math.abs(f - plan.phrases.find((p) => p.text === text).start) <= 5, text)
  near(LEAD + HOOK.flap[1], 'four!') // the wooden clack
  near(LEAD + HOOK.accuse + 6, "other one's") // the glare has landed
  for (const { pop, grab, take } of [DARE.captain, DARE.warden]) near(pop, 'bravest'), near(grab, 'grabbed'), near(take, 'hid')
  const { from, clink, path } = HOOK.hat, heights = path.map(([y]) => y)
  assert.equal(heights[clink - from], Math.min(...heights)) // the hat is down on the clink, and not before
  assert.ok(heights.slice(0, clink - from).every((y) => y > Math.min(...heights)))
  assert.ok(HOOK.crank[1] === HOOK.flap[1] && HOOK.watch[1] < HOOK.heave && HOOK.shadow[1] < HOOK.crank[0])
  for (const who of ['captain', 'warden']) assert.ok(DARE[who].rise[1] <= LEAD && HOOK[who].take > HOOK.flap[1])
  for (const [synth, f] of [['clack', HOOK.flap[1]], ['ping', clink]]) assert.ok(plan.mix.cues.some((c) => c.synth === synth && c.frame === LEAD + f))
  assert.equal(LEAD + HOOK.end, plan.scenes[1].cut) // the next shot starts where this one ends
  assert.equal(END, plan.durationInFrames)
})
test('the rest of the film acts on the recorded words', () => {
  const words = JSON.parse(readFileSync('assets/film-words.json', 'utf8')),
    on = (f, word, nth = 0) => { const w = words.filter((v) => v.word.replace(/[^\w']/g, '').toLowerCase() === word)[nth]; assert.ok(Math.abs(f - w.start * 30) <= 6, `${word} is at ${Math.round(w.start * 30)}, the cue is at ${f}`) }
  on(CUE.none, 'none'), on(CUE.whistle, 'he'), on(CUE.bite1, 'snacks'), on(CUE.sweat, 'are'), on(CUE.stamp, 'twenty'), on(CUE.askWarden, 'ask'), on(CUE.no, 'no')
  on(CUE.bell, 'noon'), on(CUE.toss, 'shared'), on(CUE.catch, 'bread'), on(CUE.armsUp, 'two', 2), on(CUE.charge, 'charge'), on(CUE.asks, 'it'), on(CUE.shrug, 'did', 1)
  on(CUE.pour[0], 'crumbs', 0), on(CUE.jump, 'soldiers', 3), on(CUE.tails, 'lunch', 1), on(CUE.leave[0], 'armies'), on(CUE.snail, 'something'), on(CUE.three, 'count'), on(CUE.hop, 'guess')
})
test('the number only moves the way the story says', () => {
  for (const [f, n] of [[0, 3], [359, 4], [566, 12], [900, 48], [1245, 48], [1246, 49], [1331, 211], [1719, 223], [CUT, 2], [END - 1, 3]]) assert.equal(numberAt(f), n)
  assert.ok(CLICKS.every((c, i) => !i || c.f > CLICKS[i - 1].f)) // never two flaps on one frame
  assert.ok(!CLICKS.some((c) => c.f > CUE.bell && c.f < CUE.haul[0])) // lunch is silent
})
