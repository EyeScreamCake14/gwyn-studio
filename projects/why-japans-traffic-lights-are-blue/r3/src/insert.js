// Inked close-ups use the very same palette, outline and finger silhouette as
// the full actor. Pin the leading edge of the pad, not the wrist, to the cue.
import { handStyle } from './gestures.js'
import { handPose, drawHand } from './hand2d.js'
export function inkInsert({
  id,
  tip,
  angle,
  scale = 1,
  mirror = false,
  palette = {},
  z = 0,
  reach = 760,
  backView = true,
  elbowBend = 0,
  socket,
  tolerance,
}) {
  if (
    !Array.isArray(tip) ||
    tip.length !== 2 ||
    !tip.every(Number.isFinite) ||
    !(reach > 0 && Number.isFinite(reach))
  )
    throw Error('Expected a projected fingertip and visible sleeve length')
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const offset = handPose({ wrist: [0, 0], angle, scale, mirror }).tip
  const wrist = tip.map((v, i) => v - offset[i])
  const pose = handPose({ wrist, angle, scale, mirror })
  pose.back = backView
  const back = (d) => [wrist[0] - c * d, wrist[1] - s * d]
  pose.elbow = back(71 * scale)
  pose.shoulder = [
    pose.elbow[0] - Math.cos(angle + elbowBend) * reach,
    pose.elbow[1] - Math.sin(angle + elbowBend) * reach,
  ]
  const [x, y] = pose.tip
  const guard = {
    name: id,
    x,
    y,
    z,
    r: 5 * scale,
    hand: {
      insert: true,
      style: handStyle(palette),
      direction: [x + c * 10, y + s * 10],
      points: [[x, y]],
      open: 1,
    },
  }
  if (socket !== undefined) {
    if (!Array.isArray(socket) || socket.length !== 2 || !socket.every(Number.isFinite))
      throw Error('Expected projected contact point')
    guard.gap = Math.hypot(socket[0] - x, socket[1] - y)
    guard.tolerance = tolerance
  }
  return {
    pose,
    guard,
    draw(ctx) {
      drawHand(ctx, pose, palette)
    },
  }
}
