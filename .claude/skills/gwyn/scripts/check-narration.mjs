// Compare an ElevenLabs performance copy with its clean transcript, entirely offline.
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const normalize = (value) => value.trim().replace(/\s+/gu, ' ');
const cues = new Set([
  'curious', 'whispers', 'nervously', 'excited', 'warmly', 'short pause', 'sighs',
  'thoughtful', 'surprised', 'laughs', 'exhales', 'sad', 'sarcastic', 'mischievously',
  'pause', 'long pause', 'quietly', 'softly', 'happy', 'crying',
]);

export function narrationReport(clean, tagged) {
  const original = normalize(clean);
  if (!original) throw Error('The clean narration is empty.');
  let count = 0;
  const frequencies = {};
  const warnings = [];
  let lastEnd = -1;
  const spoken = tagged.replace(/(^|\s)\[([^\[\]\r\n]+)\](?=\s|$)/gu, (match, space, cue, offset) => {
    if (!cues.has(cue)) return match;
    if (lastEnd >= 0 && !tagged.slice(lastEnd, offset).trim())
      warnings.push(`Cues ${count} and ${count + 1} are stacked. Review the intended delivery.`);
    lastEnd = offset + match.length;
    frequencies[cue] = (frequencies[cue] ?? 0) + 1;
    count++;
    return space;
  });
  if (!count) throw Error('No recognized performance cues found.');
  if (normalize(spoken) !== original)
    throw Error('Check for changed narration, added directions or unrecognized cues.');
  if (!tagged.slice(lastEnd).trim())
    warnings.push(`Cue ${count} has no words after it. Check the ending.`);
  return { words: original.split(' ').length, count, frequencies, warnings };
}

export function checkNarration(clean, tagged) {
  return narrationReport(clean, tagged).count;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [source, copy, option] = process.argv.slice(2);
    if (!source || !copy) throw Error('Usage: node check-narration.mjs CLEAN.json|CLEAN.txt TAGGED.txt [--report]');
    const input = readFileSync(source, 'utf8').replace(/^\uFEFF/, '');
    const clean = extname(source).toLowerCase() === '.json'
      ? JSON.parse(input).scenes.map(({ line }) => line).join(' ')
      : input;
    const report = narrationReport(clean, readFileSync(copy, 'utf8'));
    console.log('Narration matches. Recognized performance cues:', report.count);
    if (option === '--report') {
      console.log('Spoken words:', report.words);
      console.log('Cues:', Object.entries(report.frequencies).map(([key,n]) => `[${key}] × ${n}`).join(', '));
      for (const warning of report.warnings) console.log('Review:', warning);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
