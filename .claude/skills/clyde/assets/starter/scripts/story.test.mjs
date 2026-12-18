import assert from 'node:assert/strict';
import test from 'node:test';
import { storyFrom, shots } from './story.mjs';
import { soundtrack, rate } from './sound.mjs';
import { narration } from './voice.mjs';

test('the pilot uses registered shots in one minute', () => {
  const story = storyFrom({});
  assert.equal(story.captions, true);
  assert.equal(story.voice, 'af_heart');
  const expected = [
    'tower',
    'boat',
    'wave',
    'storm',
    'run',
    'bike',
    'wheel',
    'pedal',
    'sprint',
    'beam',
    'reply',
    'fleet',
    'dawn',
  ];
  assert.deepEqual(
    story.scenes.map(({ shot }) => shot),
    expected,
  );
  assert.equal(new Set(shots).size, shots.length);
  assert.ok(story.scenes.every(({ shot }) => shots.includes(shot)));
  assert.equal(story.scenes[0].at, 0);
  assert.ok(story.scenes.at(-1).at < 60);
});
test('workflow inputs are data and cannot select arbitrary files', () => {
  assert.throws(() => storyFrom({ EPISODE: '../../other' }));
  assert.throws(() => storyFrom({ TITLE: 'a'.repeat(33) }));
  assert.throws(() => storyFrom({ VOICE: 'other' }));
  const custom = storyFrom({ TITLE: 'My title', VOICE: 'am_michael', CAPTIONS: 'false' });
  assert.equal(custom.title, 'My title');
  assert.equal(custom.voice, 'am_michael');
  assert.equal(custom.captions, false);
});
test('instrumental mode runs without downloading a model and still includes the score', async () => {
  const story = storyFrom({ VOICE: 'off' });
  const speech = await narration(story, rate);
  assert.equal(speech.some(Boolean), false);
  const wav = soundtrack(speech, story);
  assert.equal(wav.length, 44 + 60 * rate * 2);
  assert.equal(wav.readUInt32LE(24), rate);
  assert.ok(wav.subarray(44).some(Boolean));
});
