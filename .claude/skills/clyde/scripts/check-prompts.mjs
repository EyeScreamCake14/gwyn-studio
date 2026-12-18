// Offline structural checks for the optional v3 prompt deliverable.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const reference = readFileSync(new URL('../references/ricksclips-v3.md', import.meta.url), 'utf8');
const schema = JSON.parse(reference.split('```json\n')[1].split('```')[0]);
const normalize = (s) => s.trim().replace(/\s+/gu, ' ');
const near = (x, y) => Math.abs(x - y) < 1e-7;

function shape(value, model, label) {
  if (Array.isArray(model)) {
    assert.ok(Array.isArray(value), label + ' must be an array');
    if (model.length) {
      assert.ok(value.length, label + ' is empty');
      value.forEach((v, i) => shape(v, model[0], label + '[' + i + ']'));
    }
  } else if (model && typeof model === 'object') {
    assert.ok(value && typeof value === 'object' && !Array.isArray(value), label + ' needs an object');
    assert.deepEqual(Object.keys(value), Object.keys(model), label + ' has incorrect keys or order');
    for (const [key, part] of Object.entries(model)) shape(value[key], part, label + '.' + key);
  } else {
    assert.equal(typeof value, typeof model, label + ' has the wrong type');
    if (typeof value === 'string') {
      assert.ok(!/[\r\n]/.test(value), label + ' contains a line break');
      if (!label.endsWith('.vo_line')) assert.ok(value.trim(), label + ' is blank');
    }
  }
}

export function parsePrompts(raw) {
  const source = raw.trim();
  if (source.startsWith('[')) return JSON.parse(source);
  const matches = [...source.matchAll(/^```json[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gmu)];
  assert.equal(matches.length, 6, 'Expected six fenced JSON objects');
  return matches.map((m) => JSON.parse(m[1]));
}

export function checkPrompts(clips, clean) {
  assert.ok(Array.isArray(clips) && clips.length === 6, 'Expected six clips');
  const words = [];
  for (const [i, c] of clips.entries()) {
    const label = 'Clip ' + (i + 1);
    shape(c, schema, label);
    assert.equal(c.clip, i + 1, label + ' numbering');
    assert.equal(c.clip_time_range, i * 10 + '-' + (i + 1) * 10 + 's', label + ' range');
    for (const key of ['duration_seconds','format','style_bible','negative_prompt','text_restrictions'])
      assert.deepEqual(c[key], schema[key], label + ' changed ' + key);
    for (const key of ['character_lock_sheet','color_palette'])
      assert.deepEqual(c[key], clips[0][key], label + ' changed ' + key);
    const names = new Set();
    for (const member of c.character_lock_sheet) {
      for (const key of ['head','outline','body','design_locked'])
        assert.equal(member[key], schema.character_lock_sheet[0][key], label + ' character ' + key);
      assert.ok(!names.has(member.name), label + ' duplicate name');
      names.add(member.name);
    }
    assert.equal(c.starting_frame.source, i ? 'final frame of previous clip' : 'new scene', label + ' source');
    if (i) assert.equal(c.starting_frame.description, clips[i-1].ending_frame.description, label + ' handoff');
    assert.equal(c.ending_frame.feeds_next_clip, i !== 5, label + ' next clip');
    assert.ok([4,5].includes(c.shots.length), label + ' shot count');
    let cursor = 0;
    for (const [j, shot] of c.shots.entries()) {
      const where = label + ' shot ' + (j + 1);
      assert.equal(shot.shot, j + 1, where + ' index');
      const length = shot.end_s - shot.start_s;
      assert.ok(near(shot.start_s, cursor) && length >= 1.5-1e-7 && length <= 3+1e-7, where + ' timing');
      cursor = shot.end_s;
      assert.equal(shot.mouth_moves_only_on_quoted_lines, true, where + ' mouth rule');
      assert.ok(shot.characters_in_frame.every(n => names.has(n)), where + ' unknown character');
      words.push(shot.vo_line);
    }
    assert.ok(near(cursor, 10), label + ' must end at ten seconds');
  }
  assert.ok(clean.trim() && !/[\d\[\]]/u.test(clean), 'Use plain spoken text with numbers spelled out');
  assert.equal(normalize(words.join(' ')), normalize(clean), 'Voice-over differs from the recording copy');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [file, clean] = process.argv.slice(2);
    if (!file || !clean) throw Error('Usage: node check-prompts.mjs prompts.json|prompts.md clean.txt');
    checkPrompts(parsePrompts(readFileSync(file,'utf8')), readFileSync(clean,'utf8'));
    console.log('Six v3 clips passed the structural and recording copy checks.');
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
