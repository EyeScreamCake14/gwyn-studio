// Run inside a starter with npm dependencies installed. All writes happen in a
// disposable project. Never modify the active project's direction, plan or shots.
import assert from 'node:assert/strict'
import { mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync, symlinkSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

const base = fileURLToPath(new URL('.', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'clyde-staging-'))
const rig = `
import {T,adopt,cam,scene,camera} from './world.js'
import {castActor,poseTrack} from './continuity.js'
import {watchActor} from './actorReview.js'
import {compositionGuards} from './composition.js'
const animate=poseTrack([{frame:0,pose:{right:.2}},{frame:15,pose:{right:1.3}}])
function take(plan) {
  adopt(new T.Scene(),new T.PerspectiveCamera(42,9/16,.05,100))
  scene.background=new T.Color(0x879dc2)
  scene.add(new T.HemisphereLight(0xffffff,0xffeeee,2))
  const actor=castActor(plan,'lead',scene)
  actor.head.name='face'
  return (u,delta,sc,f)=>{
    camera([7,0,-4],[0,0,0]) // The scene track must override this pose even for guards.
    actor.update(animate(f))
    actor.root.position.z=.01*f
    if (sc.defect && f>=8) actor.root.scale.setScalar(.97)
    watchActor(actor)
    return compositionGuards(cam,{subjects:[{id:'head',object:actor.head,landmarks:{eyes:[0,0,0]}}]})
  }
}
export const shots={wide:take,close:take}
`
const shot = (name, cut, x, z) => ({
  shot: name,
  cut,
  transitionIn: cut ? 'dissolve' : 'cut',
  ...(cut ? { transitionFrames: 3, transitionMotion: 'continue' } : {}),
  camera: 'Track the head',
  action: 'Lift one arm',
  sound: 'Quiet',
  verify: 'Hold the face',
  cameraTrack: [
    { frame: cut, pos: [x, 1.51, z], at: [0, 1.51, 0], fov: 45 },
    { frame: cut + 7, pos: [x + 0.08, 1.51, z], at: [0, 1.51, 0], fov: 45 },
  ],
  reframe: [
    { frame: cut, x: 3, y: 1, scale: 1.02, roll: 0 },
    { frame: cut + 7, x: 1, y: -1, scale: 1.01, roll: 0.02 },
  ],
  dof: { focus: { target: 'face' }, blur: 8, max: 5 },
  motionBlur: { samples: 2, shutter: 0.4 },
})
const zone = (start, half) => ({
  start,
  end: start + 8,
  actors: ['lead'],
  composition: {
    subjects: [
      {
        id: 'head',
        box: [270 - half, 480 - half, 270 + half, 480 + half],
        landmarks: { eyes: { at: [270, 480], maxError: 15 } },
        maxCenter: 16,
        maxSize: 0.25,
        minIoU: 0.65,
      },
    ],
  },
})
const plan = {
  title: 'Check the turn',
  fps: 30,
  durationInFrames: 16,
  world: { look: 'stylized' },
  cast: [{ id: 'lead', type: 'toon3d', coat: '#116675' }],
  scenes: [shot('wide', 0, 0, 5), shot('close', 8, 0.4, 3.9)],
  review: [zone(0, 75), zone(8, 105)],
  continuityLimits: { required: ['head', 'rightHand'] },
  captionStyle: { font: 'Montserrat 800', y: 730 },
  phrases: [{ text: 'Ready', start: 0, end: 16, captionPop: [0.85, 1] }],
}
function run(program, args, success = true) {
  const res = spawnSync(process.execPath, [program, ...args], {
    cwd: temp,
    encoding: 'utf8',
    env: { ...process.env, SKIP: '', W: '180', QUALITY: 'final', SUB: '1', DIR: join(temp, 'output') },
  })
  if (res.error) throw res.error
  const log = res.stdout + res.stderr
  assert.equal(res.status === 0, success, log)
  return log
}
function save() {
  writeFileSync(join(temp, 'assets/timing.json'), JSON.stringify(plan))
}
try {
  for (const f of ['index.html', 'src', 'render.mjs', 'check.mjs', 'seek.mjs', 'hand-pass.mjs', 'mix.mjs'])
    cpSync(join(base, f), join(temp, f), { recursive: true })
  mkdirSync(join(temp, 'assets'))
  for (const f of ['nunito-sans-latin-900-normal.woff2', 'montserrat-latin-800-normal.woff2'])
    cpSync(join(base, 'assets', f), join(temp, 'assets', f))
  symlinkSync(join(base, 'node_modules'), join(temp, 'node_modules'), 'dir')
  writeFileSync(join(temp, 'src/shots.js'), rig)
  save()
  run('render.mjs', ['--preflight'])
  console.log('16-frame preflight passed')
  console.log(run('seek.mjs', ['0,1,7,8,8.5,9,11,15']).trim().split('\n').at(-1))
  plan.scenes[1].defect = true
  plan.review[1].composition.subjects[0].box = [10, 200, 175, 380]
  save()
  run('render.mjs', ['--preflight'], false)
  const issues = JSON.parse(readFileSync(join(temp, 'review/preflight/framing-0-15.json')))
  for (const reason of ['cast appearance changed', 'centroid error'])
    assert.ok(
      issues.some((q) => q.frame === 8 && q.reason === reason),
      JSON.stringify(issues),
    )
  console.log('The cut check caught both the changed actor and missed composition')
  plan.scenes[0].dof.focus.target = 'absent'
  save()
  assert.match(run('render.mjs', ['--preflight', '0', '1'], false), /Missing dof focus target/)
  console.log('The lens check caught a missing target')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
