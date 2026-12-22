import { proofWarnings } from './proof.js'
import { viewer } from './viewer.js'
import { gestureSamples } from './gestures.js'
import { T, I, posedHands, canvas, scene, cam, fx, frame, release, world, s, clamp } from './world.js'
import { shots } from './shots.js'
import { frameWarnings, overlayWarnings } from './rules.js'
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
let prevScene = null,
  update,
  u,
  active,
  fadeFrame = -1

function build(id) {
  if (!Object.hasOwn(shots, id)) throw Error('Missing shot ' + id)
  return shots[id]()
}
function draw(f, blend = true) {
  let i = film.scenes.findLastIndex((v) => v.cut <= f),
    sc = film.scenes[i],
    delta = f - sc.cut
  const needBlend = !preflight && quality !== 'still' && blend && sc.transitionIn === 'dissolve' && delta < 6
  if (prevScene !== i || (needBlend && fadeFrame !== sc.cut)) {
    if (needBlend) {
      draw(sc.cut - 1, false)
      past.drawImage(movie, 0, 0)
      fadeFrame = sc.cut
    } else fadeFrame = -50
    release()
    frame(f)
    update = build(sc.shot)
    prevScene = i
  }
  frame(f)
  u = clamp(delta / ((film.scenes[i + 1]?.cut ?? film.durationInFrames) - sc.cut - 1))
  const guards = [...(update(u, delta, sc, f) || []), ...posedHands]
  window.handSamples = gestureSamples(guards, film, f)
  window.warnings = frameWarnings(guards, film, f)
  window.warnings.push(...(scene.userData.photoreal?.warnings ?? []))
  // Caption width as subtitle() draws it: 38 px in proof films, 41 px otherwise.
  const q = film.phrases.find((v) => f >= v.start && f < v.end)
  c.font = film.proof ? '900 38px "Nunito Sans"' : '900 41px "Nunito Sans"'
  const captionWidth = q ? c.measureText(q.text).width : 0
  window.warnings.push(...overlayWarnings(guards, film, f, captionWidth))
  if (film.proof) window.warnings.push(...proofWarnings(film, f, guards, captionWidth))
  if (preflight) return
  active = f
  present(scene, cam, f)
  // A supersampled frame is filtered down here: at 2× each output pixel averages a 2×2 block.
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.drawImage(renderer.domElement, 0, 0, w, h)
  c.save()
  c.scale(w / 540, w / 540)
  I.ink(c, f, film)
  fx.forEach((a) => a(c))
  let edge = c.createRadialGradient(270, 466, 177, 270, 467, 599)
  edge.addColorStop(0, '#3e104400')
  edge.addColorStop(1, '#250d433d')
  c.fillStyle = edge
  c.fillRect(0, 0, 540, 960)
  if (needBlend && f - fadeFrame < 6) {
    c.globalAlpha = 1 - s(0, 6, f - fadeFrame + 0.85)
    c.drawImage(prev, 0, 0, 540, 960)
    c.globalAlpha = 1
  }
  c.restore()
}
function paint(f) {
  draw(f)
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
