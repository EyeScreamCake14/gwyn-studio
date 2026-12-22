// Plan-level checks stay independent of Three.js, so check.mjs can still run
// before installing the starter dependencies.
import { validateCameraTrack } from './cameraTrack.js'
import { compileReframe } from './reframe.js'
import { checkComposition } from './composition.js'
import { layout } from './captionStyle.js'
import { captionBounds } from './proof.js'

export function checkStaging(plan) {
  checkComposition(plan)
  if (Array.isArray(plan.phrases))
    for (const q of plan.phrases) {
      const pop = q?.captionPop
      if (
        pop !== undefined &&
        (!plan.captionStyle ||
          !Array.isArray(pop) ||
          !pop.length ||
          !pop.every((x) => Number.isFinite(x) && x >= 0.1 && x <= 3))
      )
        throw Error('captionPop needs captionStyle and positive scale samples from 0.1 to 3')
    }
  for (const sc of plan.scenes) {
    if (sc.cameraTrack !== undefined) validateCameraTrack(sc.cameraTrack)
    if (sc.reframe !== undefined) compileReframe(sc.reframe)
  }
  const limits = plan.continuityLimits
  if (limits !== undefined) {
    if (!limits || typeof limits !== 'object' || Array.isArray(limits))
      throw Error('Invalid continuityLimits')
    for (const [k, v] of Object.entries(limits)) {
      if (
        k === 'required'
          ? !Array.isArray(v) || !v.every((x) => typeof x === 'string' && x.trim())
          : !['stride', 'step', 'turn', 'gaze', 'contact', 'spin', 'screen'].includes(k) ||
            !Number.isFinite(v) ||
            v < 0
      )
        throw Error('Invalid continuity limit ' + k)
    }
  }
  for (const { actors } of plan.review ?? []) {
    if (actors === undefined) continue
    if (
      !Array.isArray(actors) ||
      !actors.length ||
      new Set(actors).size !== actors.length ||
      !actors.every(
        (id) =>
          typeof id === 'string' &&
          id.trim() &&
          Array.isArray(plan.cast) &&
          plan.cast.filter((m) => m?.id === id).length === 1,
      )
    )
      throw Error('Each reviewed actor needs a unique cast id')
  }
}
export function reviewedActors(plan, frame) {
  return [
    ...new Set(
      (plan.review ?? []).flatMap((r) => (r.actors && frame >= r.start && frame < r.end ? r.actors : [])),
    ),
  ]
}
export function captionBox(c, film, sc, f) {
  if (film.captions === false) return
  const q = film.phrases.find((p) => f >= p.start && f < p.end)
  if (!q) return
  if (film.captionStyle) return layout(c, film, q, f)
  c.font = film.proof ? '900 38px "Nunito Sans"' : '900 41px "Nunito Sans"'
  const width = c.measureText(q.text).width
  return film.proof
    ? captionBounds(q, width)
    : { x: 270, y: q.y ?? sc.captionY ?? 695, half: Math.min(width, 479) / 2 + 7, height: 33 }
}
