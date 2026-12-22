import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { elevenLabs } from './elevenlabs.mjs';
import { storyFrom } from './story.mjs';
import { narration } from './voice.mjs';
import { rate } from './sound.mjs';

const env = { ELEVENLABS_API_KEY: 'fake-test-key', ELEVENLABS_VOICE_ID: 'testVoice' };

test('ElevenLabs requires a key and a voice ID, neither of which enters the story', () => {
  assert.throws(() => elevenLabs(rate, {}), /ELEVENLABS_API_KEY/);
  for (const id of ['', '../wrong', 'a?x=y']) {
    assert.throws(
      () => elevenLabs(rate, { ...env, ELEVENLABS_VOICE_ID: id }),
      /ELEVENLABS_VOICE_ID/,
    );
  }
  const story = storyFrom({ ...env, VOICE: 'elevenlabs' });
  assert.equal(story.voice, 'elevenlabs');
  assert.doesNotMatch(JSON.stringify(story), /fake-test-key|testVoice/);
  assert.doesNotMatch(JSON.stringify(elevenLabs(rate, env).cacheKey), /fake-test-key/);
});

test('ElevenLabs decodes speech, aligns it to shots and reuses unchanged lines per voice', async (t) => {
  const cacheDir = mkdtempSync(join(tmpdir(), 'studio-speech-'));
  t.after(() => rmSync(cacheDir, { recursive: true, force: true }));
  const mp3 = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=400:duration=0.4',
    '-ar',
    '44100',
    '-b:a',
    '128k',
    '-f',
    'mp3',
    'pipe:1',
  ]);
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, options });
    return new Response(mp3);
  };
  const story = storyFrom({ VOICE: 'elevenlabs' });
  story.scenes = story.scenes.slice(0, 2);
  const settings = { cacheDir, request, env };
  const speech = await narration(story, rate, settings);
  assert.equal(speech.length, 60 * rate);
  assert.equal(speech.slice(0, 0.2 * rate).some(Boolean), false);
  for (const { at } of story.scenes) {
    assert.ok(speech.slice((at + 0.25) * rate, (at + 0.5) * rate).some(Boolean));
  }
  assert.equal(calls.length, 2);
  const { url, options } = calls[0];
  assert.equal(
    url,
    'https://api.elevenlabs.io/v1/text-to-speech/testVoice?output_format=mp3_44100_128',
  );
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.equal(options.headers['xi-api-key'], env.ELEVENLABS_API_KEY);
  assert.deepEqual(JSON.parse(options.body), {
    text: story.scenes[0].line,
    model_id: 'eleven_multilingual_v2',
  });
  await narration(story, rate, settings);
  assert.equal(calls.length, 2);
  story.scenes[1].line = 'New ending.';
  await narration(story, rate, settings);
  assert.equal(calls.length, 3);
  await narration(story, rate, { ...settings, env: { ...env, ELEVENLABS_VOICE_ID: 'otherVoice' } });
  assert.equal(calls.length, 5);
});

test('ElevenLabs failures stop without exposing details, retrying or switching voices', async () => {
  let calls = 0;
  const provider = elevenLabs(rate, env, async () => {
    calls++;
    return new Response(env.ELEVENLABS_API_KEY, { status: 401 });
  });
  await assert.rejects(
    provider.generate('Test'),
    (e) => /HTTP 401/.test(e.message) && !e.message.includes(env.ELEVENLABS_API_KEY),
  );
  assert.equal(calls, 1);
  const invalid = elevenLabs(rate, env, async () => new Response('no audio'));
  await assert.rejects(invalid.generate('Test'), /decode audible speech/);
  const offline = elevenLabs(rate, env, async () => {
    throw Error(env.ELEVENLABS_API_KEY);
  });
  await assert.rejects(
    offline.generate('Test'),
    /^Error: ElevenLabs connection failed\. Check usage before retrying\.$/,
  );
});
