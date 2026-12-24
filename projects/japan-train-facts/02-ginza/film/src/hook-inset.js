// Overlay pieces for the hook group: the stamped place-and-date card and the north-up locator inset drawn from the
// OpenStreetMap polylines in map-data.js (JR lines and major roads around Shibuya, one dot for the station).
import { I, fx, F } from './world.js'
import { COL } from './common.js'
import MAP from './map-data.js'

const clamp01 = (k) => Math.min(1, Math.max(0, k))
// The card of common.js (white text, ink outline, upper third), stamped: it drops from 1.3x to rest over three
// frames, landing on frame `land` with a small settle. Keyed, so the same card carries through a dissolve unbroken.
export function stampCard(text, land, alpha = 1, y = 170) {
  const t = F - (land - 3)
  if (t < 0 || alpha <= 0) return
  const s = t < 3 ? 1.3 - 0.3 * (t / 3) ** 2 : t < 4 ? 0.97 : 1
  const draw = (c) => {
    c.save()
    c.translate(270, y)
    c.scale(s, s)
    c.translate(-270, -y)
    I.fade(alpha * clamp01((t + 1) / 2))
    I.label(text, 270, y, Math.min(470, text.length * 11.5 + 34), 20, '#ffffff', 6, COL.ink)
    I.end()
    c.restore()
  }
  draw.key = 'card ' + text
  fx.push(draw)
}

// Map polylines in the inset window, prepared once (OpenStreetMap ways from map-data.js, frame metres).
const WIN = { cx: 60, cz: 20, half: 760 }
function clipLines(list) {
  const out = []
  for (const line of list) {
    let cur = []
    for (const [x, z] of line) {
      const inside = Math.abs(x - WIN.cx) < WIN.half * 1.15 && Math.abs(z - WIN.cz) < WIN.half * 1.15
      if (inside) cur.push([x, z])
      else if (cur.length) {
        cur.push([x, z])
        out.push(cur)
        cur = []
      }
    }
    if (cur.length > 1) out.push(cur)
  }
  return out
}
const R = MAP.wide.roads
const ROADS = {
  big: clipLines([...(R.trunk ?? []), ...(R.primary ?? []), ...Object.values(R.major ?? {}).flat()]),
  mid: clipLines([...(R.secondary ?? [])]),
  small: clipLines([...(R.tertiary ?? [])]),
}
const RAIL = clipLines(MAP.wide.rail)
// The one dot: Shibuya station, centred between the JR tracks (frame x about -109) and the east face of the Tamaden
// Building (x -135), whose 3rd floor held the 1938 subway terminal. (It sat on the Toyoko store block at x -50.)
const DOT = [-122, 28]

// The inset: a rounded cream panel (x, y top-left, size px), north up, scale bar free. k 0..1 pops it in.
export function locatorInset(x, y, size, k, alpha = 1) {
  if (k <= 0 || alpha <= 0) return
  const pop = k < 1 ? 1 - (1 - k) ** 3 * (1 - 2.2 * k) : 1
  fx.push((c) => {
    c.save()
    c.globalAlpha *= alpha
    const cx = x + size / 2,
      cy = y + size / 2
    c.translate(cx, cy)
    c.scale(pop, pop)
    c.translate(-cx, -cy)
    const r = 12
    const panel = () => {
      c.beginPath()
      c.roundRect(x, y, size, size, r)
    }
    // Panel with an ink border and a soft drop shadow.
    c.fillStyle = 'rgba(0,0,0,0.25)'
    c.beginPath()
    c.roundRect(x + 3, y + 4, size, size, r)
    c.fill()
    c.fillStyle = '#fbf3dc'
    panel()
    c.fill()
    c.save()
    panel()
    c.clip()
    const mapH = size - 16,
      s = mapH / (2 * WIN.half),
      mx = (wx) => cx + (wx - WIN.cx) * s,
      my = (wz) => y + mapH / 2 + (wz - WIN.cz) * s
    const stroke = (lines, col, wpx, dash) => {
      c.strokeStyle = col
      c.lineWidth = wpx
      c.setLineDash(dash ?? [])
      c.lineJoin = c.lineCap = 'round'
      for (const line of lines) {
        c.beginPath()
        line.forEach(([wx, wz], i) => (i ? c.lineTo(mx(wx), my(wz)) : c.moveTo(mx(wx), my(wz))))
        c.stroke()
      }
      c.setLineDash([])
    }
    stroke(ROADS.small, '#e6dabb', 0.8)
    stroke(ROADS.mid, '#d6c49a', 1.3)
    stroke(ROADS.big, '#c09a5c', 2.2)
    stroke(RAIL, '#4a4a4a', 2.4)
    stroke(RAIL, '#fbf3dc', 1, [3, 3])
    // The one dot.
    const [dx, dz] = DOT
    c.fillStyle = COL.orange
    c.strokeStyle = COL.ink
    c.lineWidth = 2.2
    c.beginPath()
    c.arc(mx(dx), my(dz), 5.5, 0, 2 * Math.PI)
    c.fill()
    c.stroke()
    // Credit strip.
    c.fillStyle = 'rgba(251,243,220,0.92)'
    c.fillRect(x, y + size - 15, size, 15)
    c.fillStyle = COL.ink
    c.font = '600 7.4px Montserrat, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('© OpenStreetMap contributors', cx, y + size - 7.5)
    c.restore()
    // North arrow, top right inside the panel.
    const nx = x + size - 15,
      ny = y + 19
    c.fillStyle = COL.ink
    c.beginPath()
    c.moveTo(nx, ny - 11)
    c.lineTo(nx + 5.5, ny + 2)
    c.lineTo(nx, ny - 1)
    c.lineTo(nx - 5.5, ny + 2)
    c.closePath()
    c.fill()
    c.font = '800 8.5px Montserrat, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'top'
    c.fillText('N', nx, ny + 3)
    // Border last.
    c.strokeStyle = COL.ink
    c.lineWidth = 3
    panel()
    c.stroke()
    c.restore()
  })
}
