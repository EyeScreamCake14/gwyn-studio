import { proofWarnings } from './proof.js'
import { viewer } from './viewer.js'
import { gestureSamples } from './gestures.js'
import { T, I, posedHands, canvas, scene, cam, fx, frame, release, world, s, clamp } from './world.js'
import { shots } from './shots.js'
import { frameWarnings } from './rules.js'
import { bindRenderer, preloadWorld, present } from './photoreal.js'
const query = new URLSearchParams(location.search),
  preflight = query.has('offline') && query.has('preflight'),
  w = +(query.get('w') || 540),
  h = (w * 16) / 9,
  film = window.filmFile || (await (await fetch('./assets/timing.json')).json())
const renderer = new T.WebGLRenderer({
  antialias: query.get('aa') !== '0',
  preserveDrawingBuffer: true,
  alpha: false,
})
renderer.setSize(w, h, false)
renderer.setClearColor(0x6fb3ef)
bindRenderer(renderer, w, h, query.get('quality') || 'final')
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
  const needBlend = !preflight && blend && sc.transitionIn === 'dissolve' && delta < 6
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
  if (film.proof) {
    const q = film.phrases.find((v) => f >= v.start && f < v.end)
    c.font = '900 38px "Nunito Sans"'
    window.warnings.push(...proofWarnings(film, f, guards, q ? c.measureText(q.text).width : 0))
  }
  if (preflight) return
  active = f
  present(scene, cam, f)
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
window.paint = paint
if (!query.has('offline')) viewer(movie, film, paint, query)
