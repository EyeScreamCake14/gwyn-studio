import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {checkPrompts, parsePrompts} from './check-prompts.mjs';
import {checkNarration, narrationReport} from './check-narration.mjs';

const reference = readFileSync(new URL('../references/ricksclips-v3.md', import.meta.url), 'utf8');
const schema = JSON.parse(reference.split('```json\n')[1].split('```')[0]);
const voice = '“Look!” A paper bridge.';
function sample() {
  return Array.from({length:6}, (_, i) => {
    const c = structuredClone(schema);
    c.clip = i + 1;
    c.clip_time_range = i * 10 + '-' + (i + 1) * 10 + 's';
    c.color_palette = {main_world_color:'red',contrast_color:'blue'};
    const actor = c.character_lock_sheet[0];
    for (const k of Object.keys(actor)) if (actor[k] === '') actor[k] = 'test';
    c.starting_frame.source = i ? 'final frame of previous clip' : 'new scene';
    c.starting_frame.description = 'Paper ' + i;
    c.ending_frame = {description:'Paper ' + (i+1),feeds_next_clip:i!==5};
    c.shots = Array.from({length:4}, (_, j) => ({
      ...schema.shots[0], shot:j+1, start_s:2.5*j, end_s:2.5*(j+1),
      vo_line:j===0 ? voice : '', visual_action:'Paper bends.', characters_in_frame:['test'],
      camera_move:'push', lighting:'dawn', animation_notes:'point', vfx:'none'
    }));
    return c;
  });
}
const clean = Array(6).fill(voice).join('\n');
test('Six prompt objects round trip with quotes, silent shots and Markdown fences', () => {
  const a = sample();
  checkPrompts(parsePrompts(JSON.stringify(a)),clean);
  const block = a.map(c => 'CLIP '+c.clip+'\n```json\n'+JSON.stringify(c)+'\n```').join('\n\n');
  checkPrompts(parsePrompts(block),clean);
  assert.throws(()=>parsePrompts(block.replace('json','text')));
});
test('Catch broken timing, cast, schema, handoffs, visual rules and narration drift', () => {
  for (const change of [
    c=>c.shots[1].start_s++, c=>c.shots.pop(), c=>c.shots[1].vo_line='extra',
    c=>c.shots[0].characters_in_frame.push('other'), c=>c.character_lock_sheet[0].eyes='new',
    c=>c.starting_frame.description='new', c=>c.text_restrictions.on_screen_text=true,
    c=>c.shots[0].sound='extra', c=>c.format.fps=24, c=>c.ending_frame.feeds_next_clip=false,
    c=>c.shots[0].mouth_moves_only_on_quoted_lines=false,
  ]) {
    const clips = sample();
    change(clips[2]);
    assert.throws(()=>checkPrompts(clips,clean));
  }
});
test('Tagged copy strips only recognized cues and retains spoken punctuation', () => {
  assert.equal(checkNarration(voice,'[curious] “Look!”\n[short pause] A paper bridge.'),2);
  assert.throws(()=>checkNarration(voice,'[excited] “Look!” A paper bridge!'));
  assert.throws(()=>checkNarration(voice,'[quietly] [camera moves] '+voice));
});
test('An emotional read retains clean pauses, numbers and a repeated phrase', () => {
  const script = 'Touch the glass. Where’s the train? About three. Touch the glass.';
  const performance = '[surprised] Touch the glass.\n\n[curious] Where’s the train? [short pause] About three.\n\n[softly] Touch the glass.';
  assert.deepEqual(narrationReport(script,performance), {
    words:11, count:4, frequencies:{surprised:1, curious:1, 'short pause':1, softly:1}, warnings:[]
  });
  assert.equal(checkNarration(script,performance),4);
  for (const bad of [performance.replace('three','3'), performance.replace('About ',''), performance.replace('Where’s','Where is'), performance + ' [music]']) {
    assert.throws(()=>narrationReport(script,bad));
  }
});
test('Report warns about stacks and trailing cues without rejecting legacy copies', () => {
  const tagged = '[quietly]\n [warmly] It floats. [short pause]';
  assert.equal(checkNarration('It floats.',tagged),3);
  assert.equal(narrationReport('It floats.',tagged).warnings.length,2);
  const read = narrationReport('Is it? Yes. Is it?', '[curious] Is it? Yes. [curious] Is it?');
  assert.deepEqual(read.frequencies, {curious:2});
  assert.deepEqual(read.warnings, []);
});
test('Published tag example can be pasted as a narration-only performance', () => {
  const guide = readFileSync(new URL('../references/tagged-narration.md',import.meta.url),'utf8');
  const text = guide.split('```text\n')[1].split('```')[0];
  const clean = 'See that little paper boat? How far do you think it’ll get? Yesterday it sank before it reached the first stone. This time, Mia folded the sides a little higher. There’s the stone. It’s still floating. Mia’s running out of river.';
  assert.equal(checkNarration(clean,text),3);
  assert.deepEqual(narrationReport(clean,text).warnings,[]);
});
