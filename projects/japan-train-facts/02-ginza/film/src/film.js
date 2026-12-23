import { compileCameraTrack } from './cameraTrack.js'
import { compileReframe } from './reframe.js'
import { compositionWarnings } from './composition.js'
import { captionBox } from './staging.js'
import { beginActorFrame, collectActors } from './actorReview.js'
import { focusAt } from './focus.js'
import { layout, typeface, dockScene } from './captionStyle.js'
import { vignette, gradePixels, shutterTimes } from './finish.js'
import { proofWarnings } from './proof.js'
import { viewer } from './viewer.js'
import { gestureSamples } from './gestures.js'
import { T, I, camera, posedHands, canvas, scene, cam, fx, top, frame, release, clamp } from './world.js'
import { shots } from './shots.js'
import { frameWarnings, dissolveLength, dissolveAlpha } from './rules.js'
import { bindRenderer, preloadWorld, present, supersampling } from './photoreal.js'
const query = new URLSearchParams(location.search),
  preflight = query.has('offline') && query.has('preflight'),
  w = +(query.get('w') || 540),
  h = (w * 16) / 9,
  film = window.filmFile || (await (await fetch('./assets/timing.json')).json()),
  quality = query.get('quality') || 'final',
  // The interactive viewer stays at 1× so playback is light on a tablet. Exported frames are supersampled.
  ss = preflight || !query.has('offline') ? 1 : supersampling(film, quality)
const renderer = new T.WebGLRenderer({
  antialias: query.get('aa') !== '0',
  preserveDrawingBuffer: true,
  alpha: false,
})
renderer.setSize(w * ss, h * ss, false)
renderer.setClearColor(0x6fb3ef)
bindRenderer(renderer, w * ss, h * ss, quality, {
  samples: +(query.get('samples') || 128),
  bounces: +(query.get('bounces') || 6),
  supersample: ss,
})
await preloadWorld(film)
const movie = document.querySelector('canvas'),
  c = movie.getContext('2d', { alpha: false }),
  prev = canvas(w, h),
  past = prev.getContext('2d'),
  // A dissolve mixes pictures, not overlays: the outgoing shot's 2D overlays (cards, tags, map labels) are kept
  // apart from its picture and fade out before the dissolve's centre frame; the incoming ones fade in from it.
  prevFx = canvas(w, h),
  pastFx = prevFx.getContext('2d'),
  nextFx = canvas(w, h),
  nowFx = nextFx.getContext('2d'),
  prevKeyed = new Map()
movie.width = w
movie.height = h
await document.fonts.load('900 40px "Nunito Sans"')
if (film.captionStyle) await document.fonts.load(typeface(film.captionStyle))
const enabled = (o) => (quality !== 'draft' || o?.draft ? o : false)
const settings = film.scenes.map((sc) => ({
  track: sc.cameraTrack && compileCameraTrack(sc.cameraTrack),
  optics: sc.reframe && compileReframe(sc.reframe),
  grade: sc.grade ?? film.grade,
  blur: query.has('offline') && enabled(sc.motionBlur ?? film.motionBlur),
  dof: enabled(sc.dof ?? film.world?.post?.dof),
}))
let prevScene = null,
  update,
  u,
  fadeFrame = -1,
  holdFx = false
// Each shot's guards at the last whole frame evaluated, by scene index.
const lastGuards = []
// Draw a list of overlays alone into a transparent layer.
function overlayLayer(ctx, list, f) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.scale(w / 540, w / 540)
  I.ink(ctx, f, film)
  list.forEach((a) => a(ctx))
  ctx.restore()
}
// Keep the outgoing shot's overlays, drawn at frame f. An overlay with a key (the corner tag) gets its own layer,
// so an identical one in the incoming shot can carry on unbroken.
function keepOverlays(f) {
  overlayLayer(
    pastFx,
    fx.filter((a) => !a.key),
    f,
  )
  prevKeyed.clear()
  for (const a of fx.filter((a) => a.key)) {
    const layer = canvas(w, h)
    overlayLayer(layer.getContext('2d'), [a], f)
    prevKeyed.set(a.key, layer)
  }
}
// Overlay opacities d frames into an n-frame dissolve. The outgoing set fades out over the frames just before the
// centre frame, cut + floor(n / 2) (where the caption dock also switches), and the incoming set comes in at half
// strength on the centre frame and full on the next, so a card that snaps on its word still lands on its cue.
function overlayFade(d, n) {
  const m = Math.floor(n / 2)
  return d < m ? { out: Math.min(1, (m - d) / 3), in: 0 } : { out: 0, in: Math.min(1, (d - m + 1) / 2) }
}

function build(id) {
  if (!Object.hasOwn(shots, id)) throw Error('Missing shot ' + id)
  return film.review?.some((r) => r.actors) ||
    film.world?.rail ||
    film.cast?.some?.((m) => m.type === 'toon3d')
    ? shots[id](film)
    : shots[id]()
}
function draw(
  f,
  blend = true,
  i = film.scenes.findLastIndex((v) => v.cut <= f),
  guardsOnly = false,
  sampling = false,
) {
  const sc = film.scenes[i],
    delta = f - sc.cut,
    fade = dissolveLength(sc)
  const pose = settings[i].track?.(f),
    optics = settings[i].optics?.(f)
  const needBlend = !guardsOnly && !preflight && quality !== 'still' && blend && delta < fade
  const moving = needBlend && sc.transitionMotion === 'continue'
  // Before a dissolve's centre the caption keeps the outgoing shot's dock, so it is checked against the guards of
  // the outgoing shot's last frame (the frame the dissolve holds), evaluated here if this pass has not seen it.
  const card = !sampling && film.proof && film.captionStyle && film.phrases.find((v) => f >= v.start && f < v.end),
    heldFrame = sc.transitionMotion === 'continue' ? f : sc.cut - 1,
    dockedOut = card && !card.y && i > 0 && delta < fade && dockScene(film, f) === film.scenes[i - 1]
  if (dockedOut && lastGuards[i - 1]?.f !== heldFrame) draw(heldFrame, false, i - 1, true, true)
  if (prevScene !== i || (needBlend && (moving || fadeFrame !== sc.cut))) {
    if (needBlend) {
      holdFx = true
      if (moving) draw(f, false, i - 1, false, true)
      else renderSamples(sc.cut - 1, i - 1, false)
      holdFx = false
      past.drawImage(movie, 0, 0)
      keepOverlays(moving ? f : sc.cut - 1)
      fadeFrame = sc.cut
    } else fadeFrame = -50
    release()
    frame(f, sc.shake, pose, optics)
    update = build(sc.shot)
    prevScene = i
  }
  frame(f, sc.shake, pose, optics)
  if (pose) camera()
  beginActorFrame()
  u = delta / ((film.scenes[i + 1]?.cut ?? film.durationInFrames) - sc.cut - 1)
  if (blend || f < (film.scenes[i + 1]?.cut ?? Infinity)) u = clamp(u)
  const guards = [...(update(u, delta, sc, f) || []), ...posedHands]
  if (Number.isInteger(f)) lastGuards[i] = { f, guards }
  if (!sampling) {
    window.handSamples = gestureSamples(guards, film, f)
    window.warnings = frameWarnings(guards, film, f)
    window.warnings.push(...(scene.userData.photoreal?.warnings ?? []))
    if (film.review?.some((r) => r.composition && f >= r.start && f < r.end)) {
      const bounds = captionBox(c, film, sc, f)
      window.warnings.push(...compositionWarnings(guards, film, f, bounds))
    }
    if (Number.isInteger(f) && film.review?.some((r) => r.actors)) {
      const { samples, issues } = collectActors(film, cam, f, sc.shot)
      window.actorSamples = samples
      window.warnings.push(...issues)
    }
    const focus = (sc.dof ?? film.world?.post?.dof)?.focus
    if (preflight && focus && typeof focus === 'object') focusAt(focus, scene, cam, f)
    if (film.proof) {
      const q = film.phrases.find((v) => f >= v.start && f < v.end)
      c.font = '900 38px "Nunito Sans"'
      const bounds = q && film.captionStyle ? layout(c, film, q, f) : undefined
      window.warnings.push(
        ...proofWarnings(
          film,
          f,
          dockedOut ? lastGuards[i - 1].guards : guards,
          bounds?.width ?? (q ? c.measureText(q.text).width : 0),
          bounds,
        ),
      )
    }
  }
  if (preflight || guardsOnly) return
  present(scene, cam, f, settings[i].dof)
  // A supersampled frame is filtered down here: at 2× each output pixel averages a 2×2 block.
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.drawImage(renderer.domElement, 0, 0, w, h)
  c.save()
  c.scale(w / 540, w / 540)
  I.ink(c, f, film)
  const mixing = needBlend && f - fadeFrame < fade
  if (!holdFx && !mixing) fx.forEach((a) => a(c))
  vignette(c, film.vignette)
  if (settings[i].grade) {
    const image = c.getImageData(0, 0, w, h)
    gradePixels(image.data, settings[i].grade)
    c.putImageData(image, 0, 0)
  }
  if (mixing) {
    c.globalAlpha = sc.transitionCurve
      ? dissolveAlpha(f - fadeFrame, fade, sc.transitionCurve)
      : dissolveAlpha(f - fadeFrame, fade)
    c.drawImage(prev, 0, 0, 540, 960)
    // Overlays after the picture mix. One with the same key in both shots is drawn once, at full strength.
    const k = overlayFade(f - fadeFrame, fade),
      carried = fx.filter((a) => a.key && prevKeyed.has(a.key))
    c.globalAlpha = k.out
    if (k.out > 0) {
      c.drawImage(prevFx, 0, 0, 540, 960)
      for (const [key, layer] of prevKeyed)
        if (!carried.some((a) => a.key === key)) c.drawImage(layer, 0, 0, 540, 960)
    }
    if (k.in > 0) {
      overlayLayer(
        nowFx,
        fx.filter((a) => !carried.includes(a)),
        f,
      )
      I.ink(c, f, film)
      c.globalAlpha = k.in
      c.drawImage(nextFx, 0, 0, 540, 960)
    }
    c.globalAlpha = 1
    carried.forEach((a) => a(c))
  }
  c.restore()
}
function renderSamples(f, i, blend) {
  const b = settings[i].blur
  if (quality === 'still' && (b || settings[i].dof))
    throw Error('Disable motionBlur and dof for traced stills')
  if (!b || preflight) return draw(f, blend, i, false, !blend)
  const times = shutterTimes(f, film.scenes[i].cut, film.scenes[i + 1]?.cut ?? film.durationInFrames, b)
  const sum = new Float32Array(w * h * 4)
  let image
  for (const t of times) {
    draw(t, blend, i, false, true)
    image = c.getImageData(0, 0, w, h)
    for (let j = 0; j < sum.length; j++) sum[j] += image.data[j]
  }
  for (let j = 0; j < sum.length; j++) image.data[j] = sum[j] / times.length
  c.putImageData(image, 0, 0)
  if (blend) draw(f, true, i, true)
}
function paint(f) {
  renderSamples(
    f,
    film.scenes.findLastIndex((sc) => sc.cut <= f),
    true,
  )
  if (preflight) return
  if (query.get('sub') !== '0' && film.captions !== false) {
    c.save()
    c.scale(w / 540, w / 540)
    I.ink(c, f, film)
    I.subtitle(f)
    c.restore()
  }
  // Marks that must stay readable over captions (a moving map head), drawn last.
  if (top.length) {
    c.save()
    c.scale(w / 540, w / 540)
    top.forEach((a) => a(c))
    c.restore()
  }
  if (query.has('offline')) return movie.toDataURL('image/jpeg', 0.96).split(',')[1]
}
// A path traced still paints twice: the first call starts the trace, the second composites the result.
window.paint =
  quality === 'still'
    ? async (f) => {
        Object.assign(window, { stillFresh: true, stillJob: null, stillStats: null })
        paint(f)
        if (!window.stillJob) return paint(f)
        await window.stillJob
        return paint(f)
      }
    : paint
if (!query.has('offline')) viewer(movie, film, paint, query)
