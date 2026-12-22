import { actorSample } from './continuity.js'
import { reviewedActors } from './staging.js'
// Only a reference to a live rig is queued. Sample after all animation has
// finished, and let the renderer compare the resulting records in time order.
const actors = []
export const beginActorFrame = () => {
  actors.length = 0
}
export function watchActor(actor, options = {}) {
  actors.push({ actor, options })
}
export function collectActors(film, camera, frame, shot) {
  const issues = [],
    samples = []
  for (const id of reviewedActors(film, frame)) {
    const found = actors.filter((q) => q.actor.id === id)
    if (found.length !== 1) {
      issues.push({ name: id, reason: found.length ? 'Duplicate watched actor' : 'Missing watched actor' })
      continue
    }
    const [{ actor, options }] = found
    samples.push(actorSample(actor, camera, frame, { ...options, shot }))
  }
  return { issues, samples }
}
