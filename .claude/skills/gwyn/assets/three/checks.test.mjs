import { test } from 'node:test'
import assert from 'node:assert/strict'
import { framing, validate } from './src/rules.js'
const a = { name: 'face', x: 270, y: 190, z: 0.44, r: 72 }
test('A cropped face, an anchor behind the lens and invalid projections fail', () => {
  assert.equal(framing([a]).length, 0)
  for (const change of [
    { x: 53 },
    { y: 45 },
    { x: 450, r: 109 },
    { y: 957 },
    { z: 1.02 },
    { z: -2 },
    { x: NaN },
  ])
    assert.equal(framing([{ ...a, ...change }]).length, 1)
  assert.ok(framing([]).length)
})
test('24000/1001 timing, missing shots, negative intervals and overlapping captions are rejected', () => {
  const q = {
    title: 'Test',
    fps: 30,
    durationInFrames: 90,
    scenes: [{ shot: 'a', action: 'x', camera: 'x', sound: 'x', verify: 'x', cut: 0, transitionIn: 'cut' }],
    phrases: [{ start: 0, end: 47, text: 'yes' }],
  }
  validate(q, ['a'])
  for (let change of [
    { fps: 24000 / 1001 },
    { durationInFrames: 4 },
    { phrases: [...q.phrases, { start: 45, end: 67, text: 'No' }] },
    { scenes: [] },
    { review: [{ start: 50, end: 35 }] },
  ])
    assert.throws(() => validate({ ...q, ...change }, ['a']))
  assert.throws(() => validate(q, []))
})

import { sightline, contact } from './src/continuity.js'
import { PerspectiveCamera, Mesh, MeshBasicMaterial, BoxGeometry, Group } from 'three'
test('A foreground lamp can block an in-frame subject. Check its depth and visibility.', () => {
  const cam = new PerspectiveCamera(54, 9 / 16, 0.05, 100)
  const rail = new Group()
  const post = new Mesh(new BoxGeometry(0.2, 2, 0.2), new MeshBasicMaterial())
  post.name = 'lamp'
  rail.add(post)
  const inspect = () => sightline(cam, 'headlight', [0, 0, -6], 14, [rail])
  rail.position.z = -3
  assert.equal(inspect().occludedBy, 'lamp')
  assert.equal(framing([inspect()]).length, 1)
  rail.visible = false
  assert.equal(framing([inspect()]).length, 0)
  rail.visible = true
  rail.position.z = -9
  assert.equal(framing([inspect()]).length, 0)
  rail.position.set(2, 0, -3)
  assert.equal(framing([inspect()]).length, 0)
})
test('A prop socket stays within tolerance of the hand until release', () => {
  const check = (d) => framing([contact(a, [1, 0, 0], [1, d, 0], 0.015)]).length
  assert.equal(check(0.01), 0)
  assert.equal(check(0.1), 1)
  assert.equal(framing([{ ...a, gap: 0 }]).length, 1)
})
const plan = {
  title: 'A turn',
  fps: 30,
  durationInFrames: 90,
  scenes: ['a', 'b'].map((shot, i) => ({
    shot,
    cut: 45 * i,
    transitionIn: 'cut',
    camera: 'x',
    action: 'x',
    sound: 'x',
    verify: 'x',
  })),
  phrases: [],
}
test('An uninterrupted move may begin and end on a cut, never cross one', () => {
  const check = (end, internalCuts = []) =>
    validate({ ...plan, internalCuts, review: [{ start: 0, end, continuous: true }] }, ['a', 'b'])
  check(45)
  assert.throws(() => check(46), /continuous/)
  assert.throws(() => check(45, [20]), /continuous/)
  assert.throws(() => check(45, [45]), /duplicate/)
})
test('Background analysis needs a normalized region and two frames', () => {
  const check = (box, end = 20, maxDelta = 3) =>
    validate({ ...plan, review: [{ start: 4, end, still: { box, maxDelta } }] }, ['a', 'b'])
  check([0, 0.2, 0.2, 0.55])
  assert.throws(() => check([0, 0.2, 1.2, 0.55]))
  assert.throws(() => check([0, 0.2, 1, 0.55], 5))
  assert.throws(() => check([0, 0.2, 1, 0.55], 8, 0))
})

import { frameWarnings } from './src/rules.js'
test('A three-frame obstruction at the end of a move cannot escape a full sightline sweep', () => {
  const camera = new PerspectiveCamera(54, 9 / 16, 0.05, 100)
  const block = new Mesh(new BoxGeometry(0.2, 2, 0.2), new MeshBasicMaterial())
  block.name = 'hillside'
  const p = { review: [{ start: 0, end: 12, sightlines: ['tip'] }] }
  const missed = []
  for (let f = 0; f < 12; f++) {
    block.position.set(f < 9 ? 3 : 0, 0, -3)
    const hit = sightline(camera, 'tip', [0, 0, -6], 4, [block])
    if (frameWarnings([hit], p, f).length) missed.push([f, hit.occludedBy])
  }
  assert.deepEqual(missed, [
    [9, 'hillside'],
    [10, 'hillside'],
    [11, 'hillside'],
  ])
})
test('A passing centre ray cannot hide an obstructed corner or replace a required check', () => {
  const cam = new PerspectiveCamera(54, 9 / 16, 0.05, 100)
  const post = new Mesh(new BoxGeometry(0.12, 2, 0.1), new MeshBasicMaterial())
  post.name = 'post'
  post.position.set(0.4, 0, -3)
  const center = sightline(cam, 'center', [0, 0, -6], 2, [post])
  const edge = sightline(cam, 'edge', [0.8, 0, -6], 2, [post])
  const p = { review: [{ start: 2, end: 5, sightlines: ['edge'] }] }
  assert.equal(frameWarnings([center], p, 1).length, 0)
  assert.equal(frameWarnings([center], p, 2).length, 1)
  assert.equal(frameWarnings([center, edge], p, 3)[0].occludedBy, 'post')
  assert.equal(frameWarnings([center, sightline(cam, 'edge', [0.8, 0, -6], 2)], p, 4).length, 1)
  assert.equal(frameWarnings([center], p, 5).length, 0)
  assert.equal(frameWarnings([center], {}, 3).length, 0)
})
test('Malformed required sightlines fail at planning time', () => {
  for (const sightlines of [[], false, [null], [' ']])
    assert.throws(
      () => validate({ ...plan, review: [{ start: 0, end: 2, sightlines }] }, ['a', 'b']),
      /sightline/,
    )
})

test('An invisible or transparent mesh does not satisfy a required solid terrain check', () => {
  const cam = new PerspectiveCamera(54, 9 / 16, 0.05, 100)
  const group = new Group()
  const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true, opacity: 0.3 }))
  group.add(mesh)
  const count = () => sightline(cam, 'front', [0, 0, -4], 3, [mesh]).blockersTested
  assert.equal(count(), 0)
  mesh.material.opacity = 1
  assert.equal(count(), 1)
  group.visible = false
  assert.equal(count(), 0)
})

import {checkProof, proofWarnings, fall, trialTime, matchedView} from './src/proof.js'
const proof={kind:'explanation',question:'Which?',change:'air',heldConstant:'release',result:'tie',
  callback:'line',limits:'illustration',take:'test',before:0,test:10,after:15,reaction:17,
  sources:[{role:'mechanism',claim:'fall',publisher:'test',url:'https://example.org/g',status:'verified',checkedOn:'2026-12-01',passage:'Motion',limits:'Model',shots:['lab']}],words:'A ball.'}
const proofPlan={scenes:[{shot:"lab"}],durationInFrames:23,proof,phrases:[{start:1,end:4,text:'A ball.'}],
  review:[{start:9,end:16,continuous:true,sightlines:['ball']}]}
test('Factual proof preserves evidence, review interval, read and reaction',()=>{
  checkProof(proofPlan)
  for (const diff of [{kind:'event'},{sources:[]},{after:16},{reaction:15},{before:10},{words:'X.'}])
    assert.throws(()=>checkProof({...proofPlan,proof:{...proof,...diff}}))
  assert.throws(()=>checkProof({...proofPlan,phrases:[{...proofPlan.phrases[0],y:658}]}))
  assert.throws(()=>checkProof({...proofPlan,review:[]}))
})
test('Outlined captions protect the experiment and the right rail',()=>{
  for(const width of [0,480,NaN])assert.equal(proofWarnings(proofPlan,2,[],width).length,1)
  assert.equal(proofWarnings(proofPlan,2,[{name:'v',x:300,y:580,r:31}],300).length,1)
  assert.equal(proofWarnings(proofPlan,2,[{name:'v',x:219,y:410,r:52}],360).length,0)
})
test('Matched camera, constant gravity, terminal drag, release and floor',()=>{
  let calls=[];const lens={eye:[0,1,4],aim:[0,1,0],fov:45}
  for(let i of [1,2]) matchedView((...a)=>calls.push(a),lens)
  assert.deepEqual(calls[0],calls[1])
  assert.throws(()=>matchedView(()=>{},{}))
  assert.equal(trialTime(8,9),0)
  assert.equal(fall(2,trialTime(60,30,2)),1.22625)
  assert.ok(fall(2,.5,1)<.5)
  assert.equal(fall(2,999,1),2)
  assert.throws(()=>fall(-1,3))
})
test('An imported selection still needs the actual source read and final shot mapping',()=>{
 const source={...proof.sources[0],status:'pending review'}
 const q={...proofPlan,scenes:[{shot:'lab'}],proof:{...proof,sources:[source]}}
 assert.throws(()=>checkProof(q))
 Object.assign(source,{status:'verified',checkedOn:'2026-12-01',passage:'Evidence',limits:'Illustration',shots:['old']})
 assert.throws(()=>checkProof(q))
 source.shots=['lab']
 checkProof(q)
 assert.throws(()=>checkProof({...q,proof:{...q.proof,words:''}}))
 checkProof({...q,captions:false,phrases:[]})
})
