export function shutterTimes(f, start, end, { samples, shutter }) {
  return Array.from({ length: samples }, (_, i) =>
    Math.max(start, Math.min(end - 1e-6, f + shutter * ((i + 0.5) / samples - 0.5))),
  )
}
export function gradePixels(
  data,
  { lift = 0, gain = 1, gamma = 1, saturation = 1, shadows = [0, 0, 0], highlights = [0, 0, 0] },
) {
  const lut = Array.from({ length: 256 }, (_, i) => gain * Math.max(0, i / 255 + lift) ** (1 / gamma))
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * lut[data[i]] + 0.7152 * lut[data[i + 1]] + 0.0722 * lut[data[i + 2]]
    for (let j = 0; j < 3; j++)
      data[i + j] = 255 * (y + saturation * (lut[data[i + j]] - y) + shadows[j] * (1 - y) + highlights[j] * y)
  }
  return data
}
export function vignette(c, v) {
  if (v === false) return
  const edge = c.createRadialGradient(270, 466, v?.inner ?? 177, 270, 467, v?.outer ?? 599)
  edge.addColorStop(0, v ? v.color.slice(0, 7) + '00' : '#3e104400')
  edge.addColorStop(1, v?.color ?? '#250d433d')
  c.fillStyle = edge
  c.fillRect(0, 0, 540, 960)
}
