// The worked Ricks example: The Sign That Nearly Started a War (STORYBOARD.md). Three shots, one hidden join.
import { buildCast } from './stage.js'
import { opening } from './opening.js'
import { act } from './act.js'
import { later } from './later.js'
export const shots = { sign: (film) => opening(buildCast(film)), act, later }
