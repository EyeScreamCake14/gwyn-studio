// Offline numeric calibration. Never reads footage or changes a timing file.
import { readFileSync } from 'node:fs'
import { fitReframe, boxMark } from './src/reframe.js'
const input = JSON.parse(readFileSync(process.argv[2] ?? 0, 'utf8'))
function fit({ boxes = [], marks = [], ...options }) {
  const points = boxes.map((b) =>
    boxMark(b.frame, b.actual, b.goal, b.center, options.radius, b.weight, b.sizeWeight),
  )
  return fitReframe({ ...options, marks: [...marks, ...points] })
}
console.log(JSON.stringify(Array.isArray(input) ? input.map(fit) : fit(input)))
