// Builds assets/timing.json from the shot list below and the checked word timings of the take.
// Captions use the clean script text; timings come from private/words.json (local CTC alignment).
import { readFileSync, writeFileSync } from 'node:fs'

const fps = 30
const END = 3210 // 107.0 s: the 104.83 s take plus a held final reaction and music tail
const clean = readFileSync('clean.txt', 'utf8')
const words = JSON.parse(readFileSync('private/words.json', 'utf8'))

// Spoken forms of the tokens the aligner needed spelled out.
const spoken = { 1930: 2, 1947: 3, 1973: 3 }
const tok = (s) => [...s.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)].map((m) => m[0])

// Split each paragraph into caption phrases: sentence and clause breaks, then at most ~22 characters.
const phrasesText = []
for (const para of clean.split(/\n\s*\n/)) {
  const parts = para
    .trim()
    .replace(/\s+/g, ' ')
    .split(/(?<=[.?!,])\s+|(?<=\.\.\.)\s*/)
    .filter(Boolean)
  // Balanced split: the fewest pieces of at most 25 characters, cut where the lengths are most even.
  const split = (ws) => {
    const text = ws.join(' ')
    if (text.length <= 25 || ws.length < 2) return [text]
    let best = 1,
      score = Infinity
    for (let i = 1; i < ws.length; i++) {
      const a = ws.slice(0, i).join(' ').length,
        b = ws.slice(i).join(' ').length
      const sc = Math.max(a, b) + (a < 8 || b < 8 ? 30 : 0)
      if (sc < score) (score = sc), (best = i)
    }
    return [...split(ws.slice(0, best)), ...split(ws.slice(best))]
  }
  const pieces = parts.flatMap((p) => split(p.split(' ')))
  // Fold a very short clause into its neighbour when the pair still fits on one line.
  const merged = []
  for (const p of pieces) {
    const prev = merged.at(-1)
    if (prev && (p.length < 8 || prev.length < 8) && !/[.?!]$/.test(prev) && (prev + ' ' + p).length <= 27)
      merged[merged.length - 1] = prev + ' ' + p
    else merged.push(p)
  }
  phrasesText.push(...merged)
}
let wi = 0
const timed = phrasesText.map((text) => {
  const n = tok(text).reduce((a, t) => a + (spoken[t] ?? 1), 0)
  const span = words.slice(wi, wi + n)
  if (span.length !== n) throw Error('Ran out of words at ' + text)
  wi += n
  return { text: text.replace(/^"|"$/g, '').replace(/"$/, ''), a: span[0].start, b: span.at(-1).end }
})
if (wi !== words.length) throw Error('Unused words ' + (words.length - wi))
const phrases = timed.map((p, i) => {
  const start = Math.max(0, Math.floor(p.a * fps) - 1)
  const next = timed[i + 1] ? Math.max(0, Math.floor(timed[i + 1].a * fps) - 1) : END
  const end = Math.min(next, Math.max(start + 14, Math.ceil(p.b * fps) + 9))
  return { start, end, text: p.text.replace(/^"/, '').replace(/"$/, '') }
})

const scenes = [
  { shot: 'curb', cut: 0, transitionIn: 'cut', captionY: 760,
    action: 'Leo waits at a Tokyo crossing beside his host under a horizontal signal showing red. The host says "wait for blue". A Japan locator pins Tokyo on the first mention.',
    camera: 'Low three-quarter view along the zebra crossing, slow push toward the pair.',
    sound: 'Street ambience bed, soft music in. Locator pop at Tokyo.',
    verify: 'Both faces readable, red lamp visible, map inset clear of faces and caption.' },
  { shot: 'look', cut: 160, transitionIn: 'cut', captionY: 760,
    action: 'Leo looks up. His gaze crosses red (lit), then yellow, then the go lamp switches on: a cool blue-green. He squints: definitely green? He turns to camera.',
    camera: 'Low angle from behind Leo up to the signal, then a reverse on his doubtful face.',
    sound: 'Click as the go lamp switches on at frame 292.',
    verify: 'The lamp being named is highlighted when it is spoken. Go lamp on by frame 292.' },
  { shot: 'word', cut: 392, transitionIn: 'cut', captionY: 800,
    action: 'Close on the lit go lamp. The word 青信号 (ao shingō) inks on; 青 is linked to "blue". Then a crane up over a city block where every signal glows the same colour.',
    camera: 'Hold on the lamp, then a rising pull-back over the street grid from frame 575.',
    sound: 'Brush swish for the kanji, gentle rise for the crane.',
    verify: 'Kanji legible at phone size; all signals in the wide view share one go colour.' },
  { shot: 'colors', cut: 670, transitionIn: 'cut', captionY: 800,
    action: 'Old Japan by the sea. A colour ribbon shows ao covering blue through green. 青 tags land on the sky, the sea and fresh leaves as each is named.',
    camera: 'Slow lateral drift along the shore from sky to sea to the tree.',
    sound: 'Soft koto-like plucks on each tag.',
    verify: 'Each tag lands on its subject within a few frames of the word.' },
  { shot: 'market', cut: 1008, transitionIn: 'cut', captionY: 800,
    action: 'A green 緑 midori card arrives late. Then a greengrocer stall: tags for 青りんご ao-ringo, 青葉 aoba and 青菜 aona pop over a green apple, spring leaves and leafy greens. Leo and the host browse.',
    camera: 'Stall-front view, gentle push from apple to greens.',
    sound: 'Light pop for each tag.',
    verify: 'Each tag sits on its produce when spoken.' },
  { shot: 'hibiya', cut: 1384, transitionIn: 'dissolve', captionY: 800,
    action: '1930, Hibiya: a sepia intersection. A schematic American-style signal on a centre pole switches on. Locator pins Hibiya, Tokyo. A U.S.A. crate; red, yellow and true green lamps glow as named.',
    camera: 'Wide establishing view, then a push in to the pole signal.',
    sound: 'Old-film crackle, a mechanical clunk at frame 1495, a tick per lamp.',
    verify: 'The 1930 lamp is pure green, unlike the modern teal; signal labelled schematic in the plan.' },
  { shot: 'paper', cut: 1672, transitionIn: 'cut', captionY: 800,
    action: 'An official stamps a document reading 緑信号 midori. A newspaper slaps down on top; its headline colours read 赤 黄 青 as spoken.',
    camera: 'Over-the-desk view, slight tilt down to the papers.',
    sound: 'Stamp thud at 1774, paper whoosh at 1813, ticks for each colour.',
    verify: 'Document and newspaper text readable; stamp on the word midori.' },
  { shot: 'law', cut: 1964, transitionIn: 'cut', captionY: 800,
    action: 'A crowd cheers. A 1947 law page: 緑 is struck out and a 青 stamp lands as "officially" is spoken.',
    camera: 'Crowd wide, then down to the law page on a lectern.',
    sound: 'Cheer swell, stamp thud at 2115.',
    verify: 'Strike and stamp visible; year reads 1947.' },
  { shot: 'problem', cut: 2168, transitionIn: 'cut', captionY: 800,
    action: 'A green signal with a 青? tag. A hypothetical: the lamp turns deep blue and a driver stops, confused, sweating.',
    camera: 'Close on the lamp, pull back to reveal the car.',
    sound: 'Uncertain horn beep at 2425.',
    verify: 'Hypothetical clearly framed with a WHAT IF tag.' },
  { shot: 'dial', cut: 2450, transitionIn: 'cut', captionY: 850,
    action: '1973: a lamp on a workbench and a green-to-blue colour bar with the allowed green range. The slider travels to the bluest allowed green; ticks for "green enough" and "blue enough".',
    camera: 'Front view of the bench, steady.',
    sound: 'Slider ticks, a settle chime at 2632.',
    verify: 'Slider stops at the edge of the allowed band at frame 2632; lamp colour follows.' },
  { shot: 'glow', cut: 2758, transitionIn: 'cut', captionY: 800,
    action: 'Dusk over Tokyo crossings, each go lamp glowing a cool blue-green.',
    camera: 'Slow crane along the street.',
    sound: 'Music swells gently.',
    verify: 'Lamps read blue-green against the dusk.' },
  { shot: 'return', cut: 2872, transitionIn: 'cut', captionY: 760,
    action: 'Back at the first crossing. The light switches from red to the blue-green go lamp. The host smiles: "Blue." Leo looks up, grins and nods.',
    camera: 'Same framing as the opening shot, then a closer two-shot for the reaction.',
    sound: 'Click at 2925, warm chime on the final words, music resolves through the tail.',
    verify: 'Matches the opening framing; go lamp lit; final grin held to the end.' },
]

const plan = {
  title: "Why Japan's Traffic Lights Are Blue",
  fps,
  durationInFrames: END,
  throughline: 'A visitor is told to "wait for blue" at a light that looks green, and learns why both are true.',
  continuity:
    'Leo: teal jacket, striped cap (kid rig). Host: red jacket, grey-green hat. Modern go lamp is one teal (#14d8c0) everywhere; the 1930 lamp is pure green. Japanese horizontal signal order: go, yellow, red from left.',
  scenes,
  internalCuts: [362, 2326],
  phrases,
  review: [
    { start: 150, end: 175, reason: 'Cut from the wide to the look-up' },
    { start: 280, end: 305, reason: 'Go lamp switch-on', sightlines: ['go lamp'] },
    { start: 560, end: 670, reason: 'Crane up over the street grid, keep it smooth', continuous: true },
    { start: 1370, end: 1400, reason: 'Dissolve into 1930' },
    { start: 1480, end: 1520, reason: '1930 switch-on and locator' },
    { start: 2600, end: 2670, reason: 'Slider settles at the bluest allowed green', continuous: true },
    { start: 2900, end: 2960, reason: 'Return switch-on matches opening', sightlines: ['go lamp'] },
    { start: 3100, end: 3210, reason: 'Final reaction and tail' },
  ],
}
writeFileSync('assets/timing.json', JSON.stringify(plan, null, 1))
console.log(phrases.length, 'phrases; last', JSON.stringify(phrases.at(-1)))
for (const p of phrases) console.log(p.start, p.end, p.text)
