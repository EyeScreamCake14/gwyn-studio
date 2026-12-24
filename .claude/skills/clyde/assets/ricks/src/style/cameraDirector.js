// The measured hero framing, plus one conversion: "zoom Z, centred on x" as a pose.
// Moves between poses: travel() in moves.js, or go() from animationCurves.js on x and zoom.
import { CAMERA } from './styleTokens.js'
const rad = Math.PI / 180
// zoom is relative size on the figures' plane (z = 0). It dollies, so parallax is real and the lens never changes.
export function framing({ x = 0, zoom = 1, pitch = CAMERA.pitch, height } = {}) {
  const [, y, z] = CAMERA.pos, dolly = z / zoom, h = height ?? 1.9 + (y - 1.9) / zoom // keeps the figures' middle in place
  return { pos: [x, h, dolly], at: [x, h - Math.sin(pitch * rad), dolly - Math.cos(pitch * rad)], fov: CAMERA.fov, roll: 0 }
}
