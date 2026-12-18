import assert from 'node:assert/strict';
import test from 'node:test';
import { tokens } from './align.mjs';
import { direction, comparisons, initial } from './direction.mjs';
import { cameraAt, exitOpacity, inspectionAt } from '../src/motion.ts';
import { reviewRows } from './review.mjs';
import { rate, soundtrack } from './sound.mjs';

const line = 'We’ll re-check it. “Look closer!”';
const words = tokens(line).map((word,i) => ({word,start:24+10*i,end:32+10*i}));
const shot = {cut:24, shot:'wave', line, words, cue:28, captionIn:24, captionOut:90};
const edit = (patch, captions=true) => direction({...shot,...patch},96,{},'shot',captions);

test('Legacy shots keep full captions, eased camera and hard cuts', () => {
  const result = edit({});
  assert.equal(result.phrases, undefined);
  assert.equal(result.transitionIn, 'cut');
  assert.deepEqual(result.events, []);
  assert.equal(exitOpacity('light',2),0);
  const keys = [{frame:0,x:640,y:360,zoom:1},{frame:40,x:650,y:360,zoom:2}];
  assert.equal(cameraAt(keys,10).zoom,1.15625);
  assert.equal(cameraAt([{...keys[0],ease:'linear'},keys[1]],10).zoom,1.25);
  assert.throws(()=>edit({view:[{...keys[1],ease:'fast'}]}));
});

test('Short captions preserve every word and switch on a reviewed word boundary', () => {
  const starts = {phraseStarts:[1,5]};
  assert.deepEqual(edit(starts).phrases,[
    {text:'We’ll re-check it.',start:24,end:64},
    {text:'“Look closer!”',start:64,end:90}
  ]);
  assert.equal(edit(starts,false).phrases,undefined);
  for (const phraseStarts of [[],[2],[1,3],[1,5,5],[1,7]]) assert.throws(()=>edit({phraseStarts}));
  const uncertain = structuredClone(words);
  uncertain[4].confidence = 0.2;
  assert.throws(()=>edit({...starts,words:uncertain}), /weak word/);
  assert.equal(edit({...starts,words:uncertain,reviewedWords:[5]}).phrases[1].start,64);
  assert.throws(()=>edit({...starts,words:[]}));
});

test('Dissolves stay inside the incoming shot and do not shift timing', () => {
  const directed = edit({transitionIn:'dissolve',phraseStarts:[1,5]});
  assert.throws(()=>edit({transitionIn:'dissolve',cut:0}),/previous shot/);
  assert.throws(()=>edit({transitionIn:'wipe'}));
  const opacity = [0,1,2,3,4,5].map(f=>exitOpacity('dissolve',f));
  assert.ok(opacity.every((v,i)=>v>0 && v<1 && (!i || v<opacity[i-1])));
  assert.equal(exitOpacity('dissolve',6),0);
  const markers = reviewRows({duration:4,scenes:[{at:0,shot:'blank'},{...directed,at:1,shot:'wave'}]});
  assert.ok(markers.some(m=>m.reason.includes('dissolve') && m.frames[1]===27));
  assert.ok(markers.some(m=>m.reason.includes('caption phrase') && m.frames[1]===64));
  assert.equal(directed.cue,28);
});

test('The inspection leads with the eyes and returns to rest. Trace needs two endpoints.', () => {
  const trace = {type:'effect',value:'trace',frame:50,x:5,y:240,x2:850,y2:360,duration:12};
  const steam = {type:'effect',value:'steam',frame:60,x:90,y:90,duration:15};
  const inspect = {type:'action',value:'inspect',frame:30,duration:32};
  const result = edit({events:[inspect,trace,steam]});
  assert.deepEqual(result.events,[inspect,trace,steam]);
  assert.ok(inspectionAt(0.1).look > inspectionAt(0.1).lean);
  assert.deepEqual(inspectionAt(0.6),{look:1,lean:1});
  assert.deepEqual(inspectionAt(1),{look:0,lean:0});
  for (const patch of [{x2:-1},{x2:5,y2:240},{y2:null},{duration:50}])
    assert.throws(()=>edit({events:[{...trace,...patch}]}));
});

test('Compare three frames across cuts, preserving word timing and checking order', () => {
  const mark = (frame) => ({type:'compare',value:'span',frame});
  const first = edit({events:[mark({word:1}),mark(46)]});
  const last = {events:[mark(102)]};
  assert.deepEqual(comparisons([first,last])[0].frames,[24,46,102]);
  assert.throws(()=>comparisons([first]),/three/);
  assert.throws(()=>comparisons([first,last,last]),/order/);
  assert.throws(()=>edit({events:[{...mark(36),value:'../invalid'}]}));
  assert.throws(()=>edit({events:[mark(96)]}));
});

test('New Foley is repeatable, timed to the frame and audible with music off', () => {
  const speech = new Float32Array(rate*2);
  const buffers = new Set();
  for (const value of ['clack','strain','impact','ping','swish']) {
    const event = {type:'sound',frame:24,value};
    const film = {score:'quiet',scenes:[{at:0,shot:'custom',events:edit({events:[event]}).events}]};
    const pcm = soundtrack(speech,film).subarray(44);
    assert.deepEqual(pcm, soundtrack(speech,film).subarray(44));
    assert.ok(!pcm.subarray(0,2*rate).some(Boolean));
    assert.ok(pcm.subarray(2*rate,2*rate+2000).some(Boolean));
    buffers.add(pcm.subarray(2*rate,2*rate+1000).toString('base64'));
  }
  assert.equal(buffers.size,5);
});

test('Optional discovery score lasts through the full 150-second timeline and honors automation', () => {
  const film = {score:'discovery',duration:150,scenes:[{shot:'custom',at:0,events:[
    {frame:120*24,type:'music',value:0},{frame:135*24,type:'music',value:1}
  ]}]};
  initial(film);
  const pcm = soundtrack(new Float32Array(rate*150),film).subarray(44);
  assert.equal(pcm.length, 2*150*rate);
  const audible = (s) => pcm.subarray(2*s*rate,2*(s+1)*rate).some(Boolean);
  assert.ok(audible(12) && audible(75) && audible(104) && audible(149));
  assert.ok(!audible(123));
});
