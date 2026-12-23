// The Subway on the Third Floor · shot factories, one file per group of shots that share a set:
// the 1938 street hook, the two real maps, the cross-section, 1938 Shibuya, and today's station.
import { shots as hook } from './shots-hook.js'
import { shots as map } from './shots-map.js'
import { shots as section } from './shots-section.js'
import { shots as y1938 } from './shots-y1938.js'
import { shots as now } from './shots-now.js'
export const shots = { ...hook, ...map, ...section, ...y1938, ...now }
