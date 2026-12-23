import { checkFocus } from './focus.js'
export function checkShake(o, start = 0, end = Infinity) {
  const [a, b] = Array.isArray(o?.range) ? o.range : []
  if (
    !Array.isArray(o?.range) ||
    o.range.length !== 2 ||
    ![a, b].every(Number.isInteger) ||
    a < start ||
    b > end ||
    a >= b ||
    !Number.isFinite(o.amp) ||
    o.amp < 0 ||
    !Number.isFinite(o.hz) ||
    o.hz <= 0 ||
    !Number.isSafeInteger(o.seed) ||
    !Number.isFinite(o.roll ?? 0)
  )
    throw Error('Invalid shake range, amp, hz, seed or roll')
}
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b
const rgb = (v) => typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v)
function need(ok, key) {
  if (!ok) throw Error('Invalid ' + key)
}
function record(o, allowed) {
  need(
    o &&
      typeof o === 'object' &&
      !Array.isArray(o) &&
      Object.keys(o).every((k) => allowed.split(' ').includes(k)),
    allowed,
  )
}
export function checkRail(r) {
  record(r, 'gauge wheelRadius taper flange')
  need(
    num(r.gauge, 0.01, 100) &&
      num(r.wheelRadius, 0.001, 100) &&
      num(r.taper, 0, 0.5) &&
      num(r.flange, 0, r.wheelRadius),
    'rail dimensions',
  )
}
export function checkOptions(p) {
  const v = p.vignette,
    c = p.captionStyle
  if (v !== undefined && v !== false) {
    record(v, 'inner outer color')
    need(
      num(v.inner, 0, 2000) &&
        num(v.outer, v.inner + 0.001, 3000) &&
        /^#[\da-f]{6}([\da-f]{2})?$/i.test(v.color),
      'vignette',
    )
  }
  if (c !== undefined) {
    record(c, 'font size stroke strokeWidth fill halo x y pop maxWidth shadowX shadowY')
    need(
      ['Nunito Sans', 'Montserrat 800'].includes(c.font ?? 'Nunito Sans') &&
        num(c.size ?? 38, 6, 140) &&
        num(c.halo ?? 0, 0, 32) &&
        num(c.strokeWidth ?? 8, 0, 32) &&
        [c.fill, c.stroke].every((x) => x === undefined || rgb(x)) &&
        num(c.x ?? 239, 0, 540) &&
        num(c.y ?? 636, 60, 868) &&
        num(c.maxWidth ?? 370, 32, 540) &&
        num(c.shadowX ?? 0, -8, 8) &&
        num(c.shadowY ?? 0, -8, 8),
      'captionStyle',
    )
    if (c.pop !== undefined)
      need(Array.isArray(c.pop) && c.pop.length > 0 && c.pop.every((x) => num(x, 0.1, 3)), 'pop')
  }
  if (p.world?.rail !== undefined) checkRail(p.world.rail)
  for (const m of Array.isArray(p.cast) ? p.cast : []) {
    if (m.type !== 'toon3d') continue
    need(
      typeof m.id === 'string' && m.id.trim() && p.cast.filter((x) => x.id === m.id).length === 1,
      'toon3d id',
    )
    need(
      num(m.height ?? 1.8, 0.01, 100) &&
        num(m.outline ?? 0.012, 0, 1) &&
        [m.ink, m.coat, m.skin].every((x) => x === undefined || rgb(x)),
      'toon3d appearance',
    )
    for (const { gesture: g } of p.review ?? [])
      if (
        (g && [g.id, g.actor, g.cast].includes(m.id)) ||
        ['.', '-', ':'].some((sep) => g?.id?.startsWith?.(m.id + sep))
      )
        need(g.kind === 'pose', 'toon3d hand contact')
  }
  function lens(d, start = 0, end = p.durationInFrames) {
    if (d === undefined || d === false) return
    record(d, 'focus blur max draft quality')
    checkFocus(d.focus, start, end)
    need(d.quality === undefined || ['legacy', 'cinematic'].includes(d.quality), 'dof quality')
    need(d.draft === undefined || typeof d.draft === 'boolean', 'dof draft')
    need(
      ['photoreal', 'stylized'].includes(p.world?.look) && num(d.blur, 0, 500) && num(d.max, 0, 64),
      'dof requires photoreal or stylized and valid focus, blur, max',
    )
  }
  lens(p.world?.post?.dof)
  for (const [i, s] of [p, ...p.scenes].entries()) {
    if (i) {
      if (s.shake !== undefined) checkShake(s.shake, s.cut, p.scenes[i]?.cut ?? p.durationInFrames)
      for (const [key, values] of [
        ['transitionMotion', ['continue', 'hold']],
        ['transitionCurve', ['linear', 'smoothstep']],
      ])
        if (s[key] !== undefined) need(s.transitionIn === 'dissolve' && values.includes(s[key]), key)
      lens(s.dof, s.cut, p.scenes[i]?.cut ?? p.durationInFrames)
    }
    const b = s.motionBlur,
      g = s.grade
    if (b !== undefined && b !== false) {
      record(b, 'samples shutter draft')
      need(b.draft === undefined || typeof b.draft === 'boolean', 'motionBlur draft')
      need(Number.isInteger(b.samples) && num(b.samples, 2, 64) && num(b.shutter, 0, 1), 'motionBlur')
    }
    if (g !== undefined && g !== false) {
      record(g, 'lift gamma gain saturation shadows highlights')
      need(
        num(g.lift ?? 0, -1, 1) &&
          num(g.gamma ?? 1, 0.01, 8) &&
          num(g.gain ?? 1, 0, 8) &&
          num(g.saturation ?? 1, 0, 5),
        'grade',
      )
      for (const t of [g.shadows, g.highlights])
        if (t !== undefined) need(Array.isArray(t) && t.length === 3 && t.every((x) => num(x, -1, 1)), 'tint')
    }
  }
}
