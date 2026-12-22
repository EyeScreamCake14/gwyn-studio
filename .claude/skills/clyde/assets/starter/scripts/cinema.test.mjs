import assert from 'node:assert/strict';
import test from 'node:test';
import { storyFrom } from './story.mjs';
import { narration } from './voice.mjs';
import { draft, applyPlan, timeline, readAudio } from './cinema.mjs';

const script = storyFrom({ VOICE: 'elevenlabs', NARRATION_FILE: 'private-take.wav' });
const audio = {
  sha256: 'take-one',
  duration: 60,
  windows: script.scenes.map((s) => [s.at * 24 + 4, s.at * 24 + 62]),
};
function ready() {
  const plan = draft(script, audio);
  Object.assign(plan, {
    throughline: 'Find Dad.',
    continuity: 'Keep the red boat on the right.',
    scoreArc: 'Three bells, silence, three bells.',
    finalReview: 'Listen on headphones.',
    alignmentReviewed: true,
  });
  for (const s of plan.scenes)
    Object.assign(s, {
      action: 'Hold.',
      camera: 'Wide.',
      transition: 'Cut.',
      music: 'Quiet bells.',
      sound: 'Wind.',
      cue: s.cut + 12,
      verify: 'Read the caption.',
    });
  return plan;
}

test('uploaded recording takes precedence and never enters the speech generators', async () => {
  assert.equal(script.voice, 'upload');
  assert.doesNotMatch(JSON.stringify(script), /private-take/);
  assert.throws(() => storyFrom({ VOICE: 'upload' }), /NARRATION_FILE/);
  assert.throws(() => storyFrom({ VOICE: 'elevenlabs', NARRATION_FILE: '' }), /NARRATION_FILE/);
  assert.throws(() => readAudio(''), /NARRATION_FILE/);
  await assert.rejects(narration(script, 24000), /reviewed/);
});
test('ambiguous pauses require real caption timings, and a draft cannot render', () => {
  const d = draft(script, { ...audio, windows: [[1, 12]] });
  assert.equal(d.scenes[0].captionIn, null);
  assert.throws(() => applyPlan(script, audio, d), /Review/);
});
test('one reviewed timeline moves cuts, captions and sound together without changing the source', () => {
  const p = ready();
  p.scenes[1].cut = 92;
  const film = applyPlan(script, audio, p);
  assert.equal(film.scenes[1].at, 92 / 24);
  assert.equal(film.scenes[1].cue, 108);
  assert.equal(film.scenes[1].captionIn, 100);
  assert.equal(script.scenes[1].at, 4);
  assert.match(timeline(p), /00:03:20/);
  assert.match(timeline(p), /00:04:04/);
  assert.match(timeline(p), /00:04:12/);
});
test('reject stale narration, changed lines, missing decisions and mistimed cues', () => {
  assert.throws(() => applyPlan(script, { ...audio, sha256: 'take-two' }, ready()), /changed/);
  for (const patch of [
    { line: 'Different' },
    { cut: 24 },
    { captionIn: null },
    { captionOut: 101 },
    { cue: 96 },
    { camera: '' },
    { sound: '' },
    { verify: '' },
  ]) {
    const p = ready();
    Object.assign(p.scenes[0], patch);
    assert.throws(() => applyPlan(script, audio, p), /Scene 1/);
  }
});
