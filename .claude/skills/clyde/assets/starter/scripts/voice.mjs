import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { elevenLabs } from './elevenlabs.mjs';

const modelFiles = {
  'config.json': 'df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f',
  'tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
  'tokenizer_config.json': 'be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20',
  'onnx/model_quantized.onnx': 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
};
const hash = (data) => createHash('sha256').update(data).digest('hex');

async function loadModel() {
  for (const [name, sha] of Object.entries(modelFiles)) {
    const dest = '.cache/model/' + name;
    if (!existsSync(dest) || hash(readFileSync(dest)) !== sha) {
      mkdirSync(dirname(dest), { recursive: true });
      execFileSync('curl', [
        '-fsSL',
        '--max-time',
        '180',
        '--retry',
        '2',
        'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/' + name,
        '-o',
        dest,
      ]);
      if (hash(readFileSync(dest)) !== sha) throw Error('Unexpected speech model checksum for ' + name);
    }
  }
  const { KokoroTTS } = await import('kokoro-js');
  return KokoroTTS.from_pretrained(resolve('.cache/model'), { dtype: 'q8', device: 'cpu' });
}

export async function narration(story, rate, { env, request, cacheDir = '.cache/speech' } = {}) {
  if (story.voice === 'upload') throw Error('Use the reviewed cinema plan for uploaded narration.');
  const speech = new Float32Array((story.duration ?? 60) * rate);
  if (story.voice === 'off') return speech;
  const provider = story.voice === 'elevenlabs' ? elevenLabs(rate, env, request) : null;
  let model;
  mkdirSync(cacheDir, { recursive: true });
  for (const [i, { at, line }] of story.scenes.entries()) {
    const key = hash(JSON.stringify([provider?.cacheKey ?? modelFiles, story.voice, line]));
    const path = join(cacheDir, key);
    let samples;
    if (existsSync(path)) {
      samples = new Float32Array(Uint8Array.from(readFileSync(path)).buffer);
    } else {
      if (provider) {
        try {
          samples = await provider.generate(line);
        } catch (error) {
          throw Error('Scene ' + (i + 1) + '. ' + error.message);
        }
      } else {
        model ??= await loadModel();
        const clip = await model.generate(line, { voice: story.voice, speed: 0.99 });
        if (clip.sampling_rate !== rate) throw Error('Unexpected model sample rate');
        samples = clip.audio;
      }
      writeFileSync(path, Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
    }
    const available = (story.scenes[i + 1]?.at ?? story.duration ?? 60) - at - 0.38;
    const duration = samples.length / rate;
    if (duration > available * 1.2) throw Error('Shorten the line for scene ' + (i + 1));
    // Fit occasional long sentences without changing the pitch.
    if (duration > available) {
      const pcm = execFileSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-f',
          'f32le',
          '-ar',
          String(rate),
          '-ac',
          '1',
          '-i',
          '-',
          '-af',
          'atempo=' + duration / available,
          '-f',
          'f32le',
          '-',
        ],
        {
          input: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength),
          maxBuffer: 12000000,
        },
      );
      samples = new Float32Array(Uint8Array.from(pcm).buffer);
    }
    console.log('Scene', i + 1, 'voice seconds:', (samples.length / rate).toFixed(2));
    speech.set(
      samples.subarray(0, Math.floor((available + 0.1) * rate)),
      Math.round((at + 0.22) * rate),
    );
  }
  return speech;
}
