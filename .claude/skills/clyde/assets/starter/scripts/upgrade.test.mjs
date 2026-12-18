import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tokens, ctcPath, fromSidecar, groupWords, alignPlan } from './align.mjs';
import { direction, initial, cueFrame } from './direction.mjs';
import { cameraAt, actionAt, stateAt, stride, bodyAt, propAt } from '../src/motion.ts';
import { soundtrack, rate } from './sound.mjs';
import { reviewRows } from './review.mjs';

const plan = { seconds: 2, end: 1440, scenes: [{ cut: 0, line: 'I’ll go.' }] };
const times = [
  { word: "I'll", start: 0.12, end: 0.4 },
  { word: 'Go', start: 0.52, end: 0.76 },
];

test('local CTC requires blanks between doubled letters and maps words to audio time', () => {
  const row = (id) => Float32Array.from({ length: 32 }, (_, i) => (id === i ? 0 : -40));
  // E, blank, E, separator, T
  const words = ctcPath([5, 0, 5, 4, 6].map(row), ['EE', 'T']);
  assert.deepEqual(
    words.map((w) => w.start),
    [0.01, 0.09],
  );
  assert.equal(words[0].confidence, 1);
  assert.throws(() => ctcPath([5, 5].map(row), ['EE']), /Cannot align/);
  assert.throws(() => ctcPath([row(0)], ['8']), /spelled-out/);
});
test('ElevenLabs character timing follows the actual characters, including apostrophes', () => {
  const characters = [..."I'll go."];
  const a = fromSidecar({
    alignment: {
      characters,
      character_start_times_seconds: characters.map((v, i) => i / 10),
      character_end_times_seconds: characters.map((v, i) => (i + 1) / 10),
    },
  });
  assert.deepEqual(a, [
    { word: "I'll", start: 0, end: 0.4 },
    { word: 'go', start: 0.5, end: 0.7 },
  ]);
  assert.deepEqual(tokens('I’ll re-check.'), ['I’ll', 're', 'check']);
  assert.deepEqual(groupWords(plan, a)[0][1], { word: 'go', start: 12, end: 17 });
  assert.throws(() => groupWords(plan, [times[0]]), /count/);
  for (const patch of [{ start: 0.1 }, { end: 3 }, { word: 'stay' }]) {
    assert.throws(() => groupWords(plan, [times[0], { ...times[1], ...patch }]), /word 2/);
  }
});
test('align fills a draft once and never replaces reviewed timing or the input', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'gwyn-test-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'cut.json'),
    WORDS_FILE = join(folder, 'words.json');
  writeFileSync(path, JSON.stringify(plan));
  writeFileSync(WORDS_FILE, JSON.stringify(times));
  assert.equal(await alignPlan(path, { WORDS_FILE }), path);
  const first = JSON.parse(readFileSync(path));
  assert.equal(first.scenes[0].captionIn, 0);
  assert.equal(first.scenes[0].words.length, 2);
  first.alignmentReviewed = true;
  first.scenes[0].captionOut = 25;
  writeFileSync(path, JSON.stringify(first));
  const second = await alignPlan(path, { WORDS_FILE });
  assert.notEqual(second, path);
  assert.deepEqual(JSON.parse(readFileSync(path)), first);
  assert.equal(JSON.parse(readFileSync(second)).alignmentReviewed, false);
  assert.equal(readFileSync(WORDS_FILE, 'utf8'), JSON.stringify(times));
});
const word = { word: 2, offset: -1 };
const row = {
  ...plan.scenes[0],
  words: groupWords(plan, times)[0],
  captionIn: 0,
  captionOut: 30,
  cue: word,
  view: [
    { frame: 0, x: 640, y: 360, zoom: 1 },
    { frame: word, x: 770, y: 420, zoom: 1.4 },
  ],
  events: [
    { type: 'action', frame: 13, value: 'reach', duration: 10 },
    { type: 'sound', value: 'pencil', frame: word },
    { type: 'state', id: 'pencil', frame: word, from: 'hand', value: 'ear' },
  ],
};
const makeLedger = () => initial({ initialState: { pencil: 'hand' } });
test('one line drives multiple simultaneous events and a persistent handoff', () => {
  const ledger = makeLedger();
  const edit = direction(row, 48, ledger, 'test');
  assert.equal(cueFrame(word, row.words), 11);
  assert.deepEqual(
    edit.events.map((e) => e.frame),
    [11, 11, 13],
  );
  assert.equal(actionAt(edit.events, 13).pose, 'reach');
  assert.equal(actionAt(edit.events, 23), undefined);
  const sockets = { hand: { x: 10, y: 2 }, ear: { x: 7, y: 9, angle: 15 } };
  assert.equal(propAt(stateAt(edit, 10), 'pencil', sockets).x, 10);
  assert.equal(propAt(stateAt(edit, 11), 'pencil', sockets).angle, 15);
  assert.throws(() => propAt(stateAt(edit, 11), 'pencil', {}), /socket/);
  assert.equal(ledger.pencil, 'ear');
  assert.throws(
    () => direction({ ...row, expects: { pencil: 'hand' } }, 48, ledger, 'next'),
    /Continuity/,
  );
  const next = direction({ ...row, events: [], expects: { pencil: 'ear' } }, 48, ledger, 'next');
  assert.equal(stateAt(next, 36).pencil, 'ear');
});
test('reject misplaced cues, skipped ownership, unplayable actions, unreadable captions and offstage cameras', () => {
  const invalid = [
    { cue: { word: 0 } },
    { cue: 48 },
    { cue: { word: 2, offset: -50 } },
    { captionOut: 1 },
    { words: [], captionOut: 1 },
    { words: [], captionOut: 12, line: 'x'.repeat(51) },
    { captionIn: 6 },
    { captionDock: 'center' },
    { events: [row.events[0], row.events[0]] },
    { events: [{ ...row.events[2], from: 'air' }] },
    { events: [{ type: 'music', frame: 2, value: 4 }] },
    { shot: 'boat' },
    { events: [{ type: 'effect', frame: 2, value: 'spark' }] },
    { events: [{ type: 'sound', value: 'oops', frame: 3 }] },
    { events: [{ ...row.events[0], duration: 45 }] },
    { view: [{ x: 12, y: 1, frame: 0, zoom: 0.5 }] },
    { view: row.view.toReversed() },
  ];
  for (const patch of invalid)
    assert.throws(() => direction({ ...row, ...patch }, 48, makeLedger(), 'check'), /check/);
  const weak = { ...row, words: row.words.map((w) => ({ ...w, confidence: 0.3 })) };
  assert.throws(() => direction(weak, 48, makeLedger(), 'test'), /weak word 2/);
  const flagged = direction({ ...weak, reviewedWords: [2] }, 48, makeLedger(), 'test');
  assert.equal(flagged.warnings.length, 2);
});
test('camera stays inside the artwork, jump returns to ground and planted feet hold', () => {
  const keys = [
    { frame: 0, x: 640, y: 360, zoom: 1 },
    { frame: 24, x: 1280, y: 720, zoom: 2 },
  ];
  for (let f = -1; f <= 26; f++) {
    const c = cameraAt(keys, f);
    assert.ok(c.x + 640 / c.zoom <= 1280.001 && c.y + 360 / c.zoom <= 720.001);
  }
  assert.equal(cameraAt(keys, 12).zoom, 1.5);
  assert.equal(bodyAt('jump', 0).lift, 0);
  assert.ok(bodyAt('jump', 0.5).lift > 100);
  assert.equal(bodyAt('jump', 1).lift, 0);
  assert.equal(bodyAt('fall', 1).angle, 86);
  for (const run of [true, false]) {
    const a = stride(10, -1, run),
      b = stride(22, -1, run);
    assert.ok(a.planted && b.planted && Math.abs(10 + a.x - 22 - b.x) < 0.001);
  }
});
test('sound starts at the requested frame and a mute leaves speech and cues intact', () => {
  const film = {
    score: 'quiet',
    scenes: [{ at: 0, shot: 'test', events: [{ type: 'sound', frame: 24, value: 'rub' }] }],
  };
  const speech = new Float32Array(60 * rate);
  speech[rate * 2] = 0.5;
  const pcm = soundtrack(speech, film).subarray(44);
  assert.ok(!pcm.subarray(0, 2 * rate).some(Boolean));
  assert.ok(pcm.subarray(2 * rate, 3 * rate).some(Boolean));
  assert.ok(pcm.readInt16LE(4 * rate) > 0);
  film.score = 'paper';
  film.scenes[0].events = [{ type: 'music', frame: 24, value: 0 }];
  const faded = soundtrack(speech, film).subarray(44);
  assert.ok(faded.subarray(0, 2 * rate).some(Boolean));
  assert.ok(!faded.subarray(3 * rate, 4 * rate).some(Boolean));
});
test('review includes the actual flash, handles cue collisions and stays in the film', () => {
  const marks = reviewRows({
    scenes: [
      { at: 0, shot: 'first', cue: 0 },
      { at: 13.5, shot: 'storm', cue: 355, events: [{ frame: 355, type: 'sound', value: 'bell' }] },
      { at: 57, shot: 'final', cue: 1439 },
    ],
  });
  assert.equal(marks.length, 3);
  assert.deepEqual(marks[1].frames, [349, 355, 361]);
  assert.equal(marks[0].frames[0], 0);
  assert.equal(marks.at(-1).frames[2], 1439);
});
