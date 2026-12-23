// The Subway on the Third Floor · shots for group 'section' (placeholder plates; replaced by the real shots).
import { scene, camera, box, mat } from './world.js'
import { realWorld } from './photoreal.js'
import { COL } from './common.js'
function plate(color) {
  realWorld({ shadow: { area: 60, center: [0, 0, 0] } })
  box(scene, mat('#9fb87a'), 0, -0.5, 0, 400, 1, 400)
  box(scene, mat(color), 0, 6, 0, 12, 12, 12)
  return () => (camera([30, 18, 40], [0, 6, 0], 40), [])
}
export const shots = {
  'section-wide': () => plate(COL.green),
  'section-run': () => plate(COL.cream),
  'section-portal': () => plate(COL.green),
}
