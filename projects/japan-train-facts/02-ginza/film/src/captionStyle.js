export const typeface = (s) =>
  s.font === 'Montserrat 800'
    ? '800 ' + (s.size ?? 38) + 'px Montserrat'
    : '900 ' + (s.size ?? 38) + 'px "Nunito Sans"'
// The shot a caption docks to at frame f. Across a dissolve the outgoing shot keeps the dock until the dissolve's
// centre frame, cut + floor(n / 2), and the incoming shot has it from then on (n as in rules.js dissolveLength).
export function dockScene(film, f) {
  const i = film.scenes?.findLastIndex((sc) => sc.cut <= f) ?? -1,
    sc = film.scenes?.[i],
    n = sc?.transitionIn === 'dissolve' ? (sc.transitionFrames ?? 6) : 0
  return i > 0 && f < sc.cut + Math.floor(n / 2) ? film.scenes[i - 1] : sc
}
export function layout(ctx, film, q, f) {
  const s = film.captionStyle
  ctx.font = typeface(s)
  const max = s.maxWidth ?? (film.proof ? 370 : 479),
    lines = []
  for (const word of q.text.split(/\s+/)) {
    const next = lines.at(-1) + ' ' + word
    if (lines.length && ctx.measureText(next).width <= max) lines[lines.length - 1] = next
    else lines.push(word)
  }
  const pop = q.captionPop ?? s.pop
  const scale = pop?.[Math.min(pop.length - 1, Math.floor(f - q.start))] ?? 1
  const step = (s.size ?? 38) * 1.14,
    pad = (s.strokeWidth ?? 8) / 2 + (s.halo ?? 0) + 2
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
  return {
    lines,
    step,
    max,
    scale,
    width,
    x: s.x ?? (film.proof ? 239 : 270),
    // A phrase's own dock wins, then the dock of the shot under the frame (map shots dock captions over open
    // sea), then the film-wide style. The shot is picked per frame, so a card that straddles a cut moves with it.
    y: q.y ?? dockScene(film, f)?.captionY ?? s.y ?? (film.proof ? 636 : 695),
    half: (Math.min(max, width) / 2 + pad) * scale,
    height: ((lines.length * step) / 2 + pad) * scale,
  }
}
export function styledCaption(c, film, q, f) {
  const s = film.captionStyle
  c.save()
  const { x, y, lines, step, max, scale } = layout(c, film, q, f)
  c.translate(x, y)
  c.scale(scale, scale)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = s.stroke ?? '#20192a'
  c.fillStyle = s.fill ?? '#fffef5'
  c.lineWidth = s.strokeWidth ?? 8
  c.shadowColor = c.strokeStyle
  c.shadowBlur = s.halo ?? 0
  // A hard drop shadow (no blur) under the outlined text, when shadowX or shadowY is set.
  if (s.shadowX || s.shadowY) {
    c.save()
    c.shadowBlur = 0
    c.fillStyle = c.strokeStyle
    lines.forEach((line, i) => {
      const y = (i - (lines.length - 1) / 2) * step + (s.shadowY ?? 0),
        x = s.shadowX ?? 0
      if (s.strokeWidth !== 0) c.strokeText(line, x, y, max)
      c.fillText(line, x, y, max)
    })
    c.restore()
  }
  lines.forEach((line, i) => {
    const y = (i - (lines.length - 1) / 2) * step
    if (s.strokeWidth !== 0) c.strokeText(line, 0, y, max)
    c.fillText(line, 0, y, max)
  })
  c.restore()
}
