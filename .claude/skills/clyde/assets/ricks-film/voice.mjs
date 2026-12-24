// Builds the film's voice track from the recording: the same audio, with silence added inside two of its quiet gaps.
// Also writes the word times as they fall in the film. Run: node voice.mjs
// Needs your own voice.mp3, its word times in assets/words.json as [{ "word", "start", "end" }] in seconds, and PAUSES set for
// that take in src/timelineBeats.js. This film's recording is not included.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PAUSES, filmTime } from './src/timelineBeats.js'
const edges = [0, ...PAUSES.map(([at]) => at)], parts = edges.map((a, i) => {
  const end = edges[i + 1], pad = PAUSES[i]?.[1]
  return `[0:a]atrim=${a}${end ? ':' + end : ''},asetpts=PTS-STARTPTS${pad ? `,apad=pad_dur=${pad}` : ''}[p${i}]`
})
mkdirSync('out', { recursive: true })
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'voice.mp3', '-filter_complex', `${parts.join(';')};${edges.map((_, i) => `[p${i}]`).join('')}concat=n=${edges.length}:v=0:a=1,aresample=48000[o]`, '-map', '[o]', '-c:a', 'pcm_s16le', 'out/film-voice.wav'])
const words = JSON.parse(readFileSync('assets/words.json')), at = (t) => +filmTime(t).toFixed(3)
writeFileSync('assets/film-words.json', JSON.stringify(words.map((w) => ({ ...w, start: at(w.start), end: at(w.end) }))))
