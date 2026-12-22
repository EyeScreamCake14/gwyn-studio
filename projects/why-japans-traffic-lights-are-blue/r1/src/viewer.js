// Interactive playback uses sound as its master clock. Offline export instead visits every frame.
export function viewer(movie, film, paint, query) {
  const $ = (id) => document.getElementById(id)
  const audio = new Audio(window.soundFile || './assets/sound.m4a')
  const duration = film.durationInFrames,
    fps = film.fps
  document.title = film.title + ' · Three.js'
  document.querySelector('header span').textContent = film.title
  const names = film.scenes.map((s) => s.name || s.shot)
  const seek = $('seek'),
    play = $('play'),
    cc = $('cc'),
    shots = $('shot')
  if (film.captions === false) cc.hidden = true
  seek.max = duration - 1
  film.scenes.forEach((k, i) =>
    shots.add(new Option(String(i + 1).padStart(2, '0') + '  ' + (names[i] || k.shot), k.cut)),
  )
  let last = -1,
    pausedFrame = 0
  function repaint(f, force = false) {
    if (last === f && !force) return
    paint(f)
    seek.value = last = f
    $('step').textContent = String(f).padStart(4, '0') + ' / ' + (duration - 1)
    shots.selectedIndex = film.scenes.findLastIndex((k) => f >= k.cut)
    cc.setAttribute('aria-pressed', String(query.get('sub') !== '0'))
  }
  function pause() {
    audio.pause()
    pausedFrame = Math.max(0, last)
    play.textContent = 'Play'
  }
  function jump(f) {
    pause()
    pausedFrame = Math.max(0, Math.min(duration - 1, f))
    audio.currentTime = pausedFrame / fps
    repaint(pausedFrame)
  }
  async function toggle() {
    if (!audio.paused) return pause()
    if (last === duration - 1) jump(0)
    await audio.play()
    play.textContent = 'Pause'
  }
  play.onclick = movie.onclick = toggle
  $('back').onclick = () => jump(last - 1)
  $('next').onclick = () => jump(last + 1)
  cc.onclick = () => {
    query.set('sub', query.get('sub') === '0' ? '1' : '0')
    repaint(last, true)
  }
  seek.oninput = () => jump(+seek.value)
  shots.onchange = () => jump(+shots.value)
  audio.onended = () => {
    pause()
    jump(duration - 1)
  }
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return
    if (e.code === 'Space') {
      e.preventDefault()
      toggle()
    }
    if (e.key === 'ArrowRight') jump(last + 1)
    if (e.key === 'ArrowLeft') jump(last - 1)
  })
  function tick() {
    if (!audio.paused) repaint(Math.min(duration - 1, Math.floor(audio.currentTime * fps)))
    requestAnimationFrame(tick)
  }
  repaint(0)
  tick()
}
