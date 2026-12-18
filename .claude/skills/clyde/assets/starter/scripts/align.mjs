// Local English CTC forced alignment. No transcript or recording goes to the model host.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';

const checksum = 'cd5040c147381580ed73258143dd8e0c28e800a09e74ee42ee2b3e8cb4d760a3';
const alphabet = "____|ETAONIHSRDLUMWCFGYPBVK'XJQZ";
const hz = 16000;
const fps = 24;
const fail = (msg) => {
  throw Error(msg);
};
const soundEnv = { PATH: process.env.PATH };
const key = (w) => w.replaceAll('’', "'").toUpperCase();
export const tokenSpans = (s) => [...s.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)];
export const tokens = (s) => tokenSpans(s).map(([word]) => word);

async function emissions(file, runtime) {
  const model = '.cache/align/english.onnx';
  const valid = (p) =>
    existsSync(p) && createHash('sha256').update(readFileSync(p)).digest('hex') === checksum;
  if (!valid(model)) {
    mkdirSync('.cache/align', { recursive: true });
    const part = model + '.' + process.pid;
    console.log('Downloading the 91 MiB English alignment model. Audio stays local.');
    execFileSync(
      'curl',
      [
        '-fsSL',
        '--retry',
        '2',
        '--max-time',
        '240',
        'https://huggingface.co/Xenova/wav2vec2-base-960h/resolve/main/onnx/model_quantized.onnx',
        '-o',
        part,
      ],
      {
        env: Object.fromEntries(
          Object.entries(process.env).filter(([k]) => !k.startsWith('ELEVENLABS_')),
        ),
      },
    );
    if (!valid(part))
      fail('Unexpected alignment model checksum. Supply WORDS_FILE or verify the model revision.');
    renameSync(part, model);
  }
  const ort = await import('onnxruntime-node');
  const engine = await ort.InferenceSession.create(model, {
    intraOpNumThreads: 3,
    interOpNumThreads: 1,
    executionProviders: ['cpu'],
  });
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-protocol_whitelist',
      'file,pipe',
      '-format_whitelist',
      'mp3,wav,mov,flac,aac,ogg,matroska',
      '-i',
      resolve(file),
      '-map',
      '0:a:0',
      '-t',
      String(runtime),
      '-ac',
      '1',
      '-ar',
      '16000',
      '-f',
      'f32le',
      'pipe:1',
    ],
    { maxBuffer: (runtime + 1) * 64000, env: soundEnv },
  );
  const a = new Float32Array(Uint8Array.from(raw).buffer);
  const peak = a.reduce((v, x) => Math.max(v, Math.abs(x)), 0);
  const blocks = [];
  try {
    // Pad both edges of each 8 s block and discard context after inference.
    for (let i = 0; i < a.length; i += hz * 8) {
      const from = Math.max(0, i - hz * 2),
        end = Math.min(i + 8 * hz, a.length);
      const samples = a.slice(from, Math.min(end + hz * 2, a.length));
      const mean = samples.reduce((s, n) => s + n, 0) / samples.length;
      const sd = Math.sqrt(samples.reduce((s, n) => s + (n - mean) ** 2, 0) / samples.length + 1e-7);
      for (let j = 0; j < samples.length; j++) samples[j] = (samples[j] - mean) / sd;
      const { logits } = await engine.run({
        input_values: new ort.Tensor('float32', samples, [1, samples.length]),
      });
      if (logits.dims[2] !== alphabet.length) fail('Unexpected CTC vocabulary.');
      for (let t = (i - from) / 320; t < Math.min(logits.dims[1], (end - from) / 320); t++) {
        const row = logits.data.slice(t * 32, t * 32 + 32);
        // Silence across 100 ms is strong evidence for a blank, even at model block edges.
        const center = from + 320 * t + 160;
        const local = a.subarray(Math.max(0, center - 800), center + 800);
        const rms = Math.sqrt(local.reduce((v, x) => v + x * x, 0) / local.length);
        if (rms < peak * 0.005) for (let k = 5; k < 32; k++) row[k] -= 25;
        const max = Math.max(...row),
          norm = max + Math.log(row.reduce((s, v) => s + Math.exp(v - max), 0));
        blocks.push(row.map((v) => v - norm));
      }
    }
  } finally {
    await engine.release();
  }
  return blocks;
}

// Each letter may repeat or advance through a blank. Adjacent identical letters need a blank.
export function ctcPath(rows, words) {
  const letters = [],
    owners = [];
  words.forEach((w, i) => {
    if (i) {
      letters.push(4);
      owners.push(-1);
    }
    for (const ch of key(w)) {
      const id = alphabet.indexOf(ch);
      if (id < 5)
        fail(
          'English alignment requires spelled-out words. Supply WORDS_FILE for numbers or other languages.',
        );
      letters.push(id);
      owners.push(i);
    }
  });
  const n = 2 * letters.length + 1;
  if (!letters.length || rows.length < letters.length || n * rows.length > 5e7)
    fail('The transcript cannot fit this recording.');
  const labels = Int32Array.from({ length: n }, (_, i) => (i % 2 ? letters[(i - 1) / 2] : 0));
  const back = new Uint8Array(rows.length * n);
  let prev = new Float64Array(n).fill(-Infinity);
  prev[0] = 0;
  for (const [t, row] of rows.entries()) {
    const curr = new Float64Array(n).fill(-Infinity);
    for (let i = 0; i < Math.min(2 * t + 2, n); i++) {
      let delta = 0;
      if (i > 0 && prev[i - 1] > prev[i]) delta = 1;
      if (i > 1 && labels[i] && labels[i] !== labels[i - 2] && prev[i - 2] > prev[i - delta]) delta = 2;
      curr[i] = prev[i - delta] + row[labels[i]];
      back[t * n + i] = delta;
    }
    prev = curr;
  }
  let state = prev[n - 1] >= prev[n - 2] ? n - 1 : n - 2;
  if (!Number.isFinite(prev[state])) fail('Cannot align this transcript.');
  const hits = words.map(() => new Map());
  for (let t = rows.length - 1; t >= 0; t--) {
    const index = (state - 1) / 2,
      word = owners[index];
    if (word >= 0) {
      const old = hits[word].get(index),
        prob = Math.exp(rows[t][labels[state]]);
      if (!old || old.prob < prob) hits[word].set(index, { t, prob });
    }
    state -= back[t * n + state];
  }
  return hits.map((h, i) => {
    const found = [...h.values()];
    if (!found.length) fail('Word missing from alignment.');
    return {
      word: words[i],
      start: (found.at(-1).t + 0.5) / 50,
      end: (found[0].t + 1.5) / 50,
      confidence: +(found.reduce((s, v) => s + v.prob, 0) / found.length).toFixed(3),
    };
  });
}

export function fromSidecar(value) {
  const data = value.alignment ?? value;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.words)) return data.words;
  const { characters, character_start_times_seconds: start, character_end_times_seconds: end } = data;
  if (
    !Array.isArray(characters) ||
    characters.length !== start?.length ||
    characters.length !== end?.length
  )
    fail('Supply an ElevenLabs alignment or an array of {word,start,end} in seconds.');
  const text = characters.join('');
  const indices = characters.flatMap((ch, i) => Array(ch.length).fill(i));
  const result = [];
  let cursor = 0;
  for (const word of tokens(text)) {
    const pos = text.indexOf(word, cursor);
    cursor = pos + word.length;
    result.push({ word, start: start[indices[pos]], end: end[indices[cursor - 1]] });
  }
  return result;
}

export function groupWords(plan, aligned) {
  const expected = plan.scenes.flatMap((s) => tokens(s.line));
  if (expected.length !== aligned.length) fail('Timing file word count differs from the script.');
  let prev = -1,
    index = 0;
  return plan.scenes.map((s) =>
    tokens(s.line).map((word) => {
      const r = aligned[index++];
      if (
        !r ||
        typeof r.word !== 'string' ||
        key(r.word) !== key(word) ||
        !Number.isFinite(r.start) ||
        !Number.isFinite(r.end) ||
        r.start < 0 ||
        r.start < prev - 0.001 ||
        r.end <= r.start ||
        r.end > plan.seconds + 0.045
      )
        fail('Unexpected word or timing at word ' + index + '.');
      prev = r.end;
      const start = Math.min(Math.floor(r.start * fps), plan.end - 1);
      return {
        word,
        start,
        end: Math.min(plan.end, Math.max(start + 1, Math.ceil(r.end * fps))),
        ...(Number.isFinite(r.confidence) ? { confidence: r.confidence } : {}),
      };
    }),
  );
}

export async function alignPlan(path, env) {
  const p = JSON.parse(readFileSync(path));
  const expected = p.scenes.flatMap((s) => tokens(s.line));
  if (!env.WORDS_FILE && expected.some((w) => !/^[A-Z']+$/.test(key(w))))
    fail('Supply WORDS_FILE with exact word timings for numerals or other languages.');
  const aligned = env.WORDS_FILE
    ? fromSidecar(JSON.parse(readFileSync(env.WORDS_FILE, 'utf8')))
    : ctcPath(await emissions(env.NARRATION_FILE, p.end / 24), expected);
  const grouped = groupWords(p, aligned);
  const protectedPlan = p.alignmentReviewed || p.scenes.some((s) => s.words?.length);
  p.alignmentReviewed = false;
  p.alignmentSource = env.WORDS_FILE ? 'supplied timings' : 'local English CTC estimates';
  const warnings = [];
  for (const [i, s] of p.scenes.entries()) {
    s.words = grouped[i];
    s.reviewedWords = [];
    const first = s.words[0]?.start,
      last = s.words.at(-1)?.end;
    if (first === undefined) fail('Scene ' + (i + 1) + ' has no words.');
    const stop = p.scenes[i + 1]?.cut ?? p.end;
    if (first < s.cut || last > stop)
      warnings.push('Scene ' + (i + 1) + ' crosses its provisional cut.');
    if (s.words.some((w) => w.confidence < 0.5))
      warnings.push('Check weak word matches in scene ' + (i + 1) + '.');
    if (!protectedPlan) {
      s.captionIn = Math.max(0, first - 2);
      s.captionOut = Math.min(p.end, last + 5, Math.ceil(p.seconds * fps) + 6);
      if (last <= stop) s.captionOut = Math.min(stop, s.captionOut);
      if (first >= s.cut) s.captionIn = Math.max(s.cut, s.captionIn);
      // Leave a little reading time when a short line is followed by a real pause.
      const next = grouped[i + 1]?.[0]?.start ?? p.end;
      const goal = s.captionIn + Math.max(10, Math.ceil(([...s.line].length * fps) / 19));
      const available = Math.min(stop, next, Math.ceil(p.seconds * fps) + 6, last + 12);
      s.captionOut = Math.max(s.captionOut, Math.min(goal, available));
    }
  }
  const dest = protectedPlan ? path.replace(/\.json$/, '.proposal-' + Date.now() + '.json') : path;
  const temp = dest + '.' + process.pid + '.tmp';
  writeFileSync(temp, JSON.stringify(p, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  renameSync(temp, dest);
  console.log(
    'Proposed',
    expected.length,
    'word timings. Review words, cuts and captions before rendering.',
    dest,
  );
  if (protectedPlan) console.log('Kept existing plan. Merge verified changes into', path);
  warnings.forEach((w) => console.warn(w));
  return dest;
}
