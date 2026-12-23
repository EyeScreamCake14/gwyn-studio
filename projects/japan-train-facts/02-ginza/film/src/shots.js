// The Subway on the Third Floor · shot factories (placeholder plates until the sets are integrated).
import { T, F, scene, camera, box, mat } from './world.js'
import { realWorld } from './photoreal.js'
import { COL } from './common.js'
function plate(color) {
  realWorld({ shadow: { area: 60, center: [0, 0, 0] } })
  box(scene, mat('#9fb87a'), 0, -0.5, 0, 400, 1, 400)
  box(scene, mat(color), 0, 6, 0, 12, 12, 12)
  return () => (camera([30, 18, 40], [0, 6, 0], 40), [])
}
const IDS = ['hook-portal', 'hook-locator', 'stairs-hint', 'map', 'section-wide', 'section-run', 'section-portal',
  'viaduct-cross', 'third-floor', 'building', 'platform-years', 'west-building', 'platform-last', 'station-map',
  'station-now', 'platform-air', 'moved', 'valley-end']
export const shots = Object.fromEntries(IDS.map((id, i) => [id, () => plate(i % 2 ? COL.cream : COL.green)]))
