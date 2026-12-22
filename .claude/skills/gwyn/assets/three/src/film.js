import { compileCameraTrack } from './cameraTrack.js'
import { compileReframe } from './reframe.js'
import { compositionWarnings } from './composition.js'
import { captionBox } from './staging.js'
import { beginActorFrame, collectActors } from './actorReview.js'
import { focusAt } from './focus.js'
import { layout, typeface } from './captionStyle.js'
import { vignette, gradePixels, shutterTimes } from './finish.js'
import { proofWarnings } from './proof.js'
import { viewer } from './viewer.js'
import { gestureSamples } from './gestures.js'
import { T, I, camera, posedHands, canvas, scene, cam, fx, frame, release, clamp } from './world.js'
import { shots } from './shots.js'
import { frameWarnings, overlayWarnings, dissolveLength, dissolveAlpha } from './rules.js'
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
  past = prev.getContext('2d')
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
  fadeFrame = -1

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
  if (prevScene !== i || (needBlend && (moving || fadeFrame !== sc.cut))) {
    if (needBlend) {
      if (moving) draw(f, false, i - 1, false, true)
      else renderSamples(sc.cut - 1, i - 1, false)
      past.drawImage(movie, 0, 0)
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
    // Caption width as subtitle() draws it: 38 px in proof films, 41 px otherwise, or the styled layout.
    const q = film.phrases.find((v) => f >= v.start && f < v.end)
    c.font = film.proof ? '900 38px "Nunito Sans"' : '900 41px "Nunito Sans"'
    const bounds = q && film.captionStyle ? layout(c, film, q, f) : undefined
    const captionWidth = bounds?.width ?? (q ? c.measureText(q.text).width : 0)
    window.warnings.push(...overlayWarnings(guards, film, f, captionWidth, captionBox(c, film, sc, f)))
    if (film.proof) window.warnings.push(...proofWarnings(film, f, guards, captionWidth, bounds))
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
  fx.forEach((a) => a(c))
  vignette(c, film.vignette)
  if (settings[i].grade) {
    const image = c.getImageData(0, 0, w, h)
    gradePixels(image.data, settings[i].grade)
    c.putImageData(image, 0, 0)
  }
  if (needBlend && f - fadeFrame < fade) {
    c.globalAlpha = sc.transitionCurve
      ? dissolveAlpha(f - fadeFrame, fade, sc.transitionCurve)
      : dissolveAlpha(f - fadeFrame, fade)
    c.drawImage(prev, 0, 0, 540, 960)
    c.globalAlpha = 1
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
