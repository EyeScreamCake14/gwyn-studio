// Small canvas helpers and seeded noise shared by every painted surface.
export const TAU = Math.PI * 2
export const rnd = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const line = (c, color, width, pts) => {
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p))
  c.stroke()
}
export const disc = (c, x, y, r, fill, edge, width = 0.012) => {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = fill
  c.fill()
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke() }
}
export const wash = (c, x0, y0, x1, y1, ...stops) => {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((s, i) => g.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, s))
  return g
}
