// The cast. Data and a few drawn pieces only; proportions live in RIG.
import { stroke, shade3 } from './characterRig.js'

const tones = (P, name) => [P[name + 'Lit'], P[name], P[name + 'Shade']], cream = (P) => ['#fffaf0', P.cream, P.creamShade]
// One painted, inked shape: fill runs from tones[0] at x0 to tones[2] at x1.
function shape(c, P, tone, [x0, x1], path, width) {
  c.beginPath()
  path()
  c.closePath()
  c.fillStyle = shade3(c, x0, x1, ...tone)
  c.fill()
  stroke(c, P.ink, width)
}
const button = (c, P, x, y, r = 0.034, tone = 'navy') => shape(c, P, tones(P, tone), [x - r, x + r], () => c.arc(x, y, r, 0, 7), 0.018)
// The same line twice, ink and then colour, so a braid has an edge on both sides.
const braid = (c, P, color, width, path) => {
  c.beginPath()
  path()
  stroke(c, P.ink, width + 0.045)
  stroke(c, color, width)
}

// Plum side: feathered bicorne worn side to side, thin waxed moustache, double-breasted coat with epaulettes and tails.
export const captain = {
  seed: 1, facing: 1,
  torso: (P) => tones(P, 'plum'),
  cloak(c, P, d) { // two coat tails, turned back in cream; the one behind him hangs further out
    for (const [s, out] of [[-d, 0.54], [d, 0.44]]) {
      shape(c, P, tones(P, 'plumCoat'), [-0.5, 0.5], () => {
        c.moveTo(s * 0.02, 1.4)
        c.lineTo(s * 0.3, 1.4)
        c.bezierCurveTo(s * 0.36, 1.18, s * (out - 0.04), 1.02, s * out, 0.76)
        c.quadraticCurveTo(s * (out - 0.18), 0.7, s * 0.13, 0.78)
        c.quadraticCurveTo(s * 0.1, 1.08, s * 0.02, 1.4)
      })
      shape(c, P, cream(P), [-0.5, 0.5], () => {
        c.moveTo(s * 0.13, 0.78)
        c.quadraticCurveTo(s * 0.12, 0.97, s * 0.08, 1.16)
        c.quadraticCurveTo(s * 0.26, 0.97, s * (out - 0.14), 0.725)
      }, 0.02)
    }
  },
  front(c, P, d) {
    const x = d * 0.03, edge = () => [[-0.22, 2.4], [-0.27, 2.0], [0, 1.76], [0.27, 2.0], [0.22, 2.4]].forEach(([u, y]) => c.lineTo(x + u, y))
    shape(c, P, [P.plumCoat, P.plumCoatShade, P.plumCoatShade], [-0.26, 0.28], edge, 0.022) // facings as dark as his sleeve, so the near arm has no visible end
    braid(c, P, P.cream, 0.026, edge)
    shape(c, P, cream(P), [-0.1, 0.1], () => [[-0.09, 2.4], [0, 2.0], [0.09, 2.4]].forEach(([u, y]) => c.lineTo(x + u, y)), 0.018)
    c.beginPath()
    c.moveTo(x, 1.76)
    c.lineTo(x, 1.2)
    stroke(c, P.ink, 0.018)
    for (const y of [1.72, 1.56, 1.4]) for (const s of [-1, 1]) button(c, P, x + s * 0.14, y, 0.036, 'gold')
  },
  skirt(c, P) {
    const cut = () => { c.moveTo(-0.44, 0.96); c.bezierCurveTo(-0.3, 1.02, -0.2, 1.22, 0, 1.22); c.bezierCurveTo(0.2, 1.22, 0.3, 1.02, 0.44, 0.96) }
    shape(c, P, tones(P, 'plum'), [-0.42, 0.42], () => { // cut away in front, over the hips
      cut()
      c.quadraticCurveTo(0.38, 1.16, 0.31, 1.33)
      c.quadraticCurveTo(0, 1.27, -0.31, 1.33)
      c.quadraticCurveTo(-0.38, 1.16, -0.44, 0.96)
    })
    braid(c, P, P.cream, 0.03, cut)
    for (const s of [-1, 1]) { // epaulettes: fringe, then pad
      c.beginPath()
      for (let i = 0; i < 5; i++) { c.moveTo(s * (0.2 + i * 0.045), 2.2); c.lineTo(s * (0.21 + i * 0.052), 2.1 + Math.abs(i - 2) * 0.012) }
      stroke(c, P.ink, 0.06)
      stroke(c, P.goldLit, 0.026)
      shape(c, P, tones(P, 'gold'), [s * 0.29 - 0.13, s * 0.29 + 0.13], () => c.ellipse(s * 0.28, 2.215, 0.135, 0.05, -s * 0.3, 0, 7), 0.024)
    }
  },
  hat(c, P) {
    shape(c, P, cream(P), [-0.5, 0.2], () => { // one feather, curling back over the crown
      c.moveTo(0.16, 0.62)
      for (const [x, y, u, v] of [[0.27, 0.84, 0.17, 0.95], [0.2, 1.1, 0.03, 1.13], [0, 1.28, -0.17, 1.24], [-0.31, 1.32, -0.39, 1.18], [-0.55, 1.12, -0.49, 0.95], [-0.45, 0.85, -0.34, 0.89], [-0.28, 0.94, -0.33, 1.01], [-0.23, 1.02, -0.2, 0.92], [-0.13, 0.92, -0.13, 0.8], [-0.06, 0.78, -0.04, 0.62]]) c.quadraticCurveTo(x, y, u, v)
    }, 0.026)
    c.beginPath()
    c.moveTo(0.07, 0.8)
    c.bezierCurveTo(0.05, 1.0, -0.1, 1.13, -0.3, 1.1)
    stroke(c, '#a98d78', 0.02)
    const top = () => { c.moveTo(-0.64, 0.25); c.bezierCurveTo(-0.45, 0.36, -0.42, 0.8, 0, 0.8); c.bezierCurveTo(0.42, 0.8, 0.47, 0.36, 0.67, 0.25) }
    shape(c, P, tones(P, 'plumCoat'), [-0.6, 0.66], () => { top(); c.quadraticCurveTo(0, 0.43, -0.64, 0.25) })
    braid(c, P, P.cream, 0.062, top)
    braid(c, P, P.gold, 0.03, () => { c.moveTo(0.03, 0.56); c.lineTo(0.03, 0.72) })
    button(c, P, 0.03, 0.54, 0.09, 'gold')
    button(c, P, 0.03, 0.54, 0.038, 'plum')
  },
  moustache(c, P, st) {
    const tip = ['wide_eyed_shock', 'nervous_grimace'].includes(st.face) ? -0.2 : -0.01 // wax droops when he is scared
    for (const s of [-1, 1]) {
      c.beginPath()
      c.moveTo(0, -0.07)
      c.bezierCurveTo(s * 0.08, -0.055, s * 0.15, -0.09, s * 0.2, -0.115)
      c.quadraticCurveTo(s * 0.26, -0.13, s * 0.285, tip)
      c.quadraticCurveTo(s * 0.29, tip < -0.1 ? -0.19 : -0.17, s * 0.19, -0.165)
      c.bezierCurveTo(s * 0.12, -0.165, s * 0.05, -0.15, 0, -0.125)
      c.fillStyle = P.limb
      c.fill()
      stroke(c, P.limb, 0.014)
    }
  },
}
// Marigold side: tall shako with a pompom, ginger mutton-chops that meet in a moustache, long buttoned coat.
export const warden = {
  seed: 4.2, facing: -1,
  torso: (P) => tones(P, 'amber'),
  cloak(c, P) { // the back of the coat hangs lower than the front
    shape(c, P, tones(P, 'amberCoat'), [-0.46, 0.46], () => {
      c.moveTo(-0.28, 1.4)
      c.lineTo(-0.46, 0.78)
      c.quadraticCurveTo(0, 0.67, 0.46, 0.78)
      c.lineTo(0.28, 1.4)
    })
  },
  front(c, P, d) {
    const x = d * 0.03
    for (const s of [-1, 1]) shape(c, P, tones(P, 'navy'), [-0.24, 0.24], () => [[0, 2.06], [0.2, 2.0], [0.27, 2.2], [0.2, 2.4], [0, 2.4]].forEach(([u, y]) => c.lineTo(x + s * u, y)), 0.022)
    c.beginPath()
    c.moveTo(x, 2.06)
    c.lineTo(x, 1.2)
    stroke(c, P.ink, 0.018)
    for (const y of [1.88, 1.72, 1.56]) button(c, P, x + d * 0.07, y)
    braid(c, P, P.navy, 0.085, () => { c.moveTo(-0.4, 1.42); c.quadraticCurveTo(0, 1.36, 0.4, 1.42) })
    shape(c, P, tones(P, 'gold'), [x - 0.07, x + 0.07], () => c.roundRect(x - 0.075, 1.33, 0.15, 0.12, 0.02), 0.02)
  },
  skirt(c, P, d) {
    const x = d * 0.03, hem = (y, w) => { c.moveTo(-w, y); c.quadraticCurveTo(-w * 0.5, y - 0.07, x - 0.05, y - 0.05); c.lineTo(x, y + 0.2); c.lineTo(x + 0.05, y - 0.05); c.quadraticCurveTo(w * 0.5, y - 0.07, w, y) }
    shape(c, P, tones(P, 'amber'), [-0.42, 0.42], () => {
      hem(0.92, 0.44)
      c.quadraticCurveTo(0.38, 1.14, 0.31, 1.34)
      c.quadraticCurveTo(0, 1.28, -0.31, 1.34)
      c.quadraticCurveTo(-0.38, 1.14, -0.44, 0.92)
    })
    braid(c, P, P.navy, 0.05, () => hem(0.94, 0.435))
    c.beginPath()
    c.moveTo(x, 1.3)
    c.lineTo(x, 1.1)
    stroke(c, P.ink, 0.018)
    for (const y of [1.24, 1.12]) button(c, P, x + d * 0.07, y)
  },
  hat(c, P) {
    c.beginPath() // pompom: eight tufts and a middle, inked together
    for (let i = 0; i < 9; i++) { const a = (i * Math.PI) / 4, r = i < 8 ? 0.115 : 0, x = Math.cos(a) * r, y = 1.23 + Math.sin(a) * r; c.moveTo(x + 0.075, y); c.arc(x, y, 0.075, 0, 7) }
    stroke(c, P.ink, 0.055)
    c.fillStyle = shade3(c, -0.2, 0.2, ...cream(P))
    c.fill()
    c.beginPath()
    for (const [x, y] of [[-0.06, 1.28], [0.05, 1.3], [-0.02, 1.19], [0.09, 1.2]]) { c.moveTo(x - 0.03, y); c.quadraticCurveTo(x, y - 0.035, x + 0.03, y) }
    stroke(c, '#b59b86', 0.014)
    shape(c, P, tones(P, 'amber'), [-0.46, 0.46], () => {
      c.moveTo(-0.41, 0.36)
      c.lineTo(-0.46, 1.02)
      c.quadraticCurveTo(0, 1.12, 0.46, 1.02)
      c.lineTo(0.41, 0.36)
      c.quadraticCurveTo(0, 0.46, -0.41, 0.36)
    })
    braid(c, P, P.navy, 0.05, () => { c.moveTo(-0.455, 0.99); c.quadraticCurveTo(0, 1.09, 0.455, 0.99) })
    braid(c, P, P.navy, 0.12, () => { c.moveTo(-0.4, 0.45); c.quadraticCurveTo(0, 0.53, 0.4, 0.45) })
    braid(c, P, P.goldLit, 0.03, () => { c.moveTo(-0.43, 0.9); c.quadraticCurveTo(-0.24, 0.62, -0.05, 0.68); c.quadraticCurveTo(0.24, 0.62, 0.43, 0.9) })
    for (const [tone, r] of [['navy', 0.17], ['gold', 0.1]]) shape(c, P, tones(P, tone), [-0.05 - r, r - 0.05], () => [[0, r * 1.25], [r, 0], [0, -r * 1.25], [-r, 0]].forEach(([u, v]) => c.lineTo(u - 0.05, v + 0.77)), 0.022)
    shape(c, P, tones(P, 'navy'), [-0.4, 0.4], () => { // peak
      c.moveTo(-0.44, 0.35)
      c.quadraticCurveTo(-0.04, 0.47, 0.42, 0.35)
      c.quadraticCurveTo(-0.06, 0.25, -0.44, 0.35)
    }, 0.026)
  },
  beard(c, P) { // whiskers only: the chin stays bare
    const half = [[0.05, -0.045, 0.14, -0.075], [0.22, -0.12, 0.31, -0.08], [0.38, -0.02, 0.42, 0.14], [0.55, 0.06, 0.49, -0.07], [0.6, -0.17, 0.47, -0.22], [0.53, -0.36, 0.37, -0.35], [0.36, -0.47, 0.25, -0.39], [0.2, -0.3, 0.2, -0.21], [0.12, -0.13, 0, -0.13]]
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      shape(c, P, ['#f2924a', '#d9692c', '#9c421b'], s < 0 ? [0.46, -0.46] : [-0.46, 0.46], () => { c.moveTo(0, -0.07); for (const q of half) c.quadraticCurveTo(...q) }, 0.026)
      c.restore()
    }
  },
}
// Neutral: cloth cap with brass goggles pushed up, short brown beard, stitched apron over a pale shirt.
export const smith = {
  seed: 2.6, facing: 1,
  torso: (P) => tones(P, 'tunic'),
  front(c, P) {
    shape(c, P, tones(P, 'apron'), [-0.2, 0.2], () => [[-0.13, 2.4], [-0.16, 1.88], [-0.2, 1.0], [0.2, 1.0], [0.16, 1.88], [0.13, 2.4]].forEach((q) => c.lineTo(...q)), 0.02)
  },
  skirt(c, P) {
    shape(c, P, tones(P, 'apron'), [-0.42, 0.42], () => {
      c.moveTo(-0.3, 1.46)
      c.quadraticCurveTo(0, 1.4, 0.3, 1.46)
      c.lineTo(0.43, 0.8)
      c.quadraticCurveTo(0, 0.72, -0.43, 0.8)
    })
    c.beginPath()
    c.moveTo(-0.37, 0.87)
    c.quadraticCurveTo(0, 0.79, 0.37, 0.87)
    c.setLineDash([0.05, 0.045])
    stroke(c, '#e0b57e', 0.014)
    c.setLineDash([])
    shape(c, P, Array(3).fill(P.apronShade), [0, 1], () => c.roundRect(-0.12, 1.02, 0.25, 0.24, 0.03), 0.016)
  },
  hat(c, P) {
    shape(c, P, tones(P, 'apron'), [-0.45, 0.45], () => {
      c.moveTo(-0.45, 0.26)
      c.bezierCurveTo(-0.42, 0.52, -0.22, 0.6, 0.02, 0.6)
      c.bezierCurveTo(0.26, 0.6, 0.44, 0.5, 0.46, 0.26)
      c.quadraticCurveTo(0, 0.4, -0.45, 0.26)
    })
    for (const x of [-0.13, 0.15]) {
      button(c, P, x, 0.47, 0.1, 'gold')
      shape(c, P, ['#d3eef2', '#a9d6de', '#7fb0bd'], [x - 0.06, x + 0.06], () => c.arc(x, 0.47, 0.063, 0, 7), 0.014)
      c.beginPath()
      c.arc(x - 0.022, 0.492, 0.018, 0, 7)
      c.fillStyle = '#ffffff'
      c.fill()
    }
  },
  beard(c, P) {
    shape(c, P, ['#a0683f', '#80502f', '#553220'], [-0.4, 0.4], () => {
      c.moveTo(-0.4, -0.02)
      c.bezierCurveTo(-0.26, -0.1, -0.2, -0.06, 0, -0.07)
      c.bezierCurveTo(0.2, -0.06, 0.26, -0.1, 0.4, -0.02)
      c.bezierCurveTo(0.42, -0.34, 0.24, -0.56, 0, -0.56)
      c.bezierCurveTo(-0.24, -0.56, -0.42, -0.34, -0.4, -0.02)
    }, 0.026)
  },
}
