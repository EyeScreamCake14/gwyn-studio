// One authoritative clock for a controlled comparison. Inputs use metres,
// seconds and frames. A terminal speed is a model parameter, not a measurement.
const positive = x => Number.isFinite(x) && x > 0
export function fall(height, seconds, terminal = Infinity, gravity = 9.81) {
  if (!positive(height) || !Number.isFinite(seconds) || !positive(gravity) ||
      !(positive(terminal) || terminal === Infinity)) throw Error('Invalid falling body parameters')
  const t = Math.max(seconds, 0)
  if (terminal === Infinity) return Math.min(height, 0.5 * gravity * t * t)
  const a = t * gravity / terminal
  // log(cosh(a)) written without exponent overflow.
  return Math.min(height, terminal ** 2 / gravity * (a < 10 ? Math.log(Math.cosh(a)) :
    a + Math.log1p(Math.exp(-2*a)) - Math.LN2))
}
export function trialTime(frame, release, slowdown = 1, fps = 30) {
  if (![frame,release].every(Number.isInteger) || !positive(slowdown) || !positive(fps))
    throw Error('Invalid comparison clock')
  return Math.max(0, frame - release) / (fps * slowdown)
}
// Store a single lens and pose. Both takes read the same numbers.
export function matchedView(camera, view) {
  if (![view?.eye,view?.aim].every(a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite))
      || !(view.fov > 0 && view.fov < 180 && positive(view.fov))) throw Error('Invalid matched camera')
  camera([...view.eye], [...view.aim], view.fov)
}
export function checkProof(plan) {
  const p = plan.proof
  if (p === undefined) return // existing projects
  function require(value, msg){if(!value) throw Error('Factual plan: '+msg)}
  const line = v => typeof v === 'string' && !!v.trim()
  require(p && ['event','explanation'].includes(p.kind), 'identify the type of evidence')
  for (let key of ['question','change','heldConstant','result','callback','limits','take'])
    require(line(p[key]),'missing '+key)
  require(Array.isArray(p.sources) && p.sources.every(s => line(s.claim) && line(s.publisher)
    && /^https?:$/.test(new URL(s.url).protocol) && ['mechanism','event'].includes(s.role)), 'source records')
  for (let source of p.sources) {
    require(source.status==='verified' && line(source.passage) && (/^\d{4}-\d{2}-\d{2}$/.test(source.checkedOn) && Number.isFinite(Date.parse(source.checkedOn))) && line(source.limits),
      'source review incomplete for '+source.publisher)
    require(source.shots?.length && Array.isArray(source.shots) && source.shots.every(id=>plan.scenes.some(k=>k.shot===id)),
      'map reviewed sources to final shot IDs')
  }
  let mechanisms=p.sources.filter(s=>s.role==='mechanism')
  require(mechanisms.length,'missing mechanism source')
  if(p.kind==='event') require(p.sources.some(e=>e.role==='event' && mechanisms.some(m=>new URL(m.url).origin+new URL(m.url).pathname!==new URL(e.url).origin+new URL(e.url).pathname)), 'separate event source')
  const points = [p.before,p.test,p.after,p.reaction]
  require(points.every((t,i)=>Number.isSafeInteger(t) && t>=0 && t<plan.durationInFrames &&
    (!i || t>points[i-1])), 'order before, test, after and reaction')
  require(plan.review?.some(r=> r.start<=p.test && p.after<r.end && r.continuous && r.sightlines?.length),
    'protect the decisive change with continuous review and sightlines')
  for (const q of plan.phrases) {
    require(!/\[[^\]]+\]/.test(q.text), 'remove performance tags')
    require((q.y??636)>=128 && (q.y??636)<=650,'caption dock overlaps Shorts UI')
  }
  require(plan.captions===false || plan.phrases.length || p.silent===true,'missing captions')
  if (plan.captions!==false && !p.silent) require(line(p.words), 'missing clean transcript')
  if (p.words && plan.captions!==false) require(plan.phrases.map(q=>q.text).join(' ').replace(/\s+/g,' ').trim() === p.words.replace(/\s+/g,' ').trim(),'caption transcript drift')
}
// Dock for a 540 x 960 logical canvas. Include stroke, descenders and shadow.
export function captionBounds(q, width) {
  return {x:239, y:q.y??636, half:Math.min(width,370)*.5+8, height:34}
}
export function proofWarnings(plan, f, guards, width, bounds) {
  if (!plan.proof) return []
  let found=[]
  const q=plan.captions!==false && plan.phrases.find(v=>f>=v.start && f<v.end)
  if(q) {
    const {x,y,half,height}=bounds??captionBounds(q,width)
    if (!positive(width) || width>475 || x-half<32 || x+half>438 || y-height<90 || y+height>684)
      found.push({name:'Shorts clearance or text too long',text:q.text})
    for(const g of guards) if (!g.overlay && Math.abs(x-g.x)<half+(g.r||0) && Math.abs(y-g.y)<height+(g.r||0))
      found.push({name:g.name,reason:'caption covers subject',text:q.text})
  }
  return found
}
