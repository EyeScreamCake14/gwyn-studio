// Builds assets/timing.json from the shot list below and the checked word timings of the take.
// Captions use the clean script text; timings come from private/words.json (local CTC alignment).
import { readFileSync, writeFileSync } from 'node:fs'

const fps = 30
const END = 3167 // 105.57 s: the 104.83 s take plus a 0.7 s hold after "Blue enough" (r4, trimmed at the user's request)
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
    if (prev && (p.length < 8 || prev.length < 8) && !/[.?!]$/.test(prev) && (prev + " " + p).length <= 27)
      merged[merged.length - 1] = prev + ' ' + p
    else merged.push(p)
  }
  // GWYN 3.1 Shorts dock is 370 px wide: re-break the few lines that measured too wide there.
  const rebreak = [
    [['when Japanese had only a', 'handful of colour words.'], ['when Japanese had', 'only a handful', 'of colour words.']],
    [['Midori, the word for green,'], ['Midori,', 'the word for green,']],
    [['only became the everyday', 'name much later.'], ['only became', 'the everyday name', 'much later.']],
    [['Blue enough for the name.'], ['Blue enough', 'for the name.']],
  ]
  for (const [from, to] of rebreak) {
    const i = merged.findIndex((_, k) => from.every((x, j) => merged[k + j] === x))
    if (i >= 0) merged.splice(i, from.length, ...to)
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
  { shot: 'curb', cut: 0, transitionIn: 'cut', dockY: 440,
    action: 'Leo waits at a Tokyo crossing beside his host under a horizontal signal showing red. The host says "wait for blue". A Japan locator pins Tokyo on the first mention.',
    camera: 'Low three-quarter view along the zebra crossing, slow push toward the pair.',
    sound: 'Street ambience bed, soft music in. Locator pop at Tokyo.',
    verify: 'Both faces readable, red lamp visible, map inset clear of faces and caption.' },
  { shot: 'look', cut: 160, transitionIn: 'cut', dockY: 620,
    action: 'Leo looks up. His gaze crosses red (lit), then yellow, then the go lamp switches on: a cool blue-green. He squints: definitely green? He turns to camera.',
    camera: 'Low angle from behind Leo up to the signal, then a reverse on his doubtful face.',
    sound: 'Click as the go lamp switches on at frame 292.',
    verify: 'The lamp being named is highlighted when it is spoken. Go lamp on by frame 292.' },
  { shot: 'word', cut: 392, transitionIn: 'cut', dockY: 620, dockFrom: [[575, 300]],
    action: 'Close on the lit go lamp. The word 青信号 (ao shingō) inks on; 青 is linked to "blue". Then a crane up over a city block where every signal glows the same colour.',
    camera: 'Hold on the lamp, then a rising pull-back over the street grid from frame 575.',
    sound: 'Brush swish for the kanji, gentle rise for the crane.',
    verify: 'Kanji legible at phone size; all signals in the wide view share one go colour.' },
  { shot: 'colors', cut: 670, transitionIn: 'cut', dockY: 400,
    action: 'Old Japan by the sea. A colour ribbon shows ao covering blue through green. 青 tags land on the sky, the sea and fresh leaves as each is named.',
    camera: 'Slow lateral drift along the shore from sky to sea to the tree.',
    sound: 'Soft koto-like plucks on each tag.',
    verify: 'Each tag lands on its subject within a few frames of the word.' },
  { shot: 'market', cut: 1008, transitionIn: 'cut', dockY: 430,
    action: 'A green 緑 midori card arrives late. Then a greengrocer stall: tags for 青りんご ao-ringo, 青葉 aoba and 青菜 aona pop over a green apple, spring leaves and leafy greens. Leo and the host browse.',
    camera: 'Stall-front view, gentle push from apple to greens.',
    sound: 'Light pop for each tag.',
    verify: 'Each tag sits on its produce when spoken.' },
  { shot: 'hibiya', cut: 1384, transitionIn: 'dissolve', dockY: 600,
    action: '1930, Hibiya: a sepia intersection. A schematic American-style signal on a centre pole switches on. Locator pins Hibiya, Tokyo. A U.S.A. crate; red, yellow and true green lamps glow as named.',
    camera: 'Wide establishing view, then a push in to the pole signal.',
    sound: 'Old-film crackle, a mechanical clunk at frame 1495, a tick per lamp.',
    verify: 'The 1930 lamp is pure green, unlike the modern teal; signal labelled schematic in the plan.' },
  { shot: 'paper', cut: 1672, transitionIn: 'cut', dockY: 620,
    action: 'An official stamps a document reading 緑信号 midori. A newspaper slaps down on top; its headline colours read 赤 黄 青 as spoken.',
    camera: 'Over-the-desk view, slight tilt down to the papers.',
    sound: 'Stamp thud at 1774, paper whoosh at 1813, ticks for each colour.',
    verify: 'Document and newspaper text readable; stamp on the word midori.' },
  { shot: 'law', cut: 1964, transitionIn: 'cut', dockY: 300, dockFrom: [[2040, 150]],
    action: 'A crowd cheers. A 1947 law page: 緑 is struck out and a 青 stamp lands as "officially" is spoken.',
    camera: 'Crowd wide, then down to the law page on a lectern.',
    sound: 'Cheer swell, stamp thud at 2115.',
    verify: 'Strike and stamp visible; year reads 1947.' },
  { shot: 'problem', cut: 2168, transitionIn: 'cut', dockY: 160, dockFrom: [[2326, 380]],
    action: 'A green signal with a 青? tag. A hypothetical: the lamp turns deep blue and a driver stops, confused, sweating.',
    camera: 'Close on the lamp, pull back to reveal the car.',
    sound: 'Uncertain horn beep at 2425.',
    verify: 'Hypothetical clearly framed with a WHAT IF tag.' },
  { shot: 'dial', cut: 2450, transitionIn: 'cut', dockY: 230,
    action: '1973: a lamp on a workbench and a green-to-blue colour bar with the allowed green range. The slider travels to the bluest allowed green; ticks for "green enough" and "blue enough".',
    camera: 'Front view of the bench, steady.',
    sound: 'Slider ticks, a settle chime at 2632.',
    verify: 'Slider stops at the edge of the allowed band at frame 2632; lamp colour follows.' },
  { shot: 'glow', cut: 2758, transitionIn: 'cut', dockY: 600,
    action: 'Dusk over Tokyo crossings, each go lamp glowing a cool blue-green.',
    camera: 'Slow crane along the street.',
    sound: 'Music swells gently.',
    verify: 'Lamps read blue-green against the dusk.' },
  { shot: 'return', cut: 2872, transitionIn: 'cut', dockY: 440,
    action: 'Back at the first crossing. The light switches from red to the blue-green go lamp. The host smiles: "Blue." Leo looks up, grins and nods.',
    camera: 'Same framing as the opening shot, then a closer two-shot for the reaction.',
    sound: 'Click at 2925, warm chime on the final words, music resolves through the tail.',
    verify: 'Matches the opening framing; go lamp lit; final grin held to the end.' },
]

// GWYN 3.1: captions sit in the Shorts-safe dock (centre x 239, y 128-650, max 370 px wide).
// A caption that spills a few frames over a cut would jump docks mid-phrase: end it on the cut instead.
const allCuts = [...scenes.slice(1).map((v) => v.cut), 362, 2326]
for (const q of phrases)
  for (const c of allCuts) {
    if (q.start < c && c < q.end && q.end - c <= 3) q.end = c
    else if (q.start < c && c < q.end && c - q.start <= 1) q.start = c
  }
for (const q of phrases) {
  const sc = scenes.findLast((v) => v.cut <= q.start)
  q.y = (sc.dockFrom ?? []).findLast(([f]) => f <= q.start)?.[1] ?? sc.dockY
}
for (const sc of scenes) delete sc.dockY, delete sc.dockFrom

// GWYN 3.1 hand reviews: every frame where a jointed hand is visible, split at cuts and at each change of action.
const hand = (id, start, end, kind, target, active) => ({
  start, end, continuous: true, reason: 'Hand ' + id + (target ? ' points at ' + target : ' at rest or swinging'),
  gesture: kind === 'pose' ? { id, kind } : { id, kind, target, active },
})
const hands = [
  hand('elder-right', 670, 908, 'pose'),
  hand('elder-right', 908, 966, 'point', 'sea', [920, 952]),
  hand('elder-right', 966, 1008, 'pose'),
  hand('host-right', 1008, 1196, 'pose'),
  hand('host-right', 1196, 1268, 'point', 'apples', [1208, 1256]),
  hand('host-right', 1268, 1384, 'pose'),
  hand('leo-right', 1008, 1262, 'pose'),
  hand('leo-right', 1262, 1322, 'point', 'twig', [1274, 1322]),
  hand('leo-right', 1322, 1334, 'pose'),
  hand('leo-right', 1334, 1384, 'point', 'greens', [1334, 1384]),
]

const passages = {
  traffic: '日本初の自動信号はアメリカから輸入されたもので、1930年に東京の日比谷交差点に設置されました。 / 1933年に制定された信号機の運用に関する公式文書には、アメリカの「green light」にならって「緑信号」と記載されていました。 / 戦後の1947年には法令上も「青信号」に改められて今に至ります。',
  kuruma: '日本の文化では、昔から緑色を「あお（あを）」と表現することが多くありました。 / 現代でも青菜や青果、青りんご、青汁、青虫のように、実際は緑色でも青色で表現することは多々あります。 / 信号機の導入を報じする新聞記事では、信号機の色が「青・黄・赤」と表現されていたのです。',
  floss: 'Since 1973, the Japanese government has decreed that traffic lights should be green ... that they be the bluest shade of green.',
}
const proof = {
  kind: 'event',
  question: 'Why do people in Japan call the go light blue (ao) when it looks green?',
  change: 'The name of the go light: midori in the first official document, ao in newspapers and in the 1947 law; from 1973 the lamp itself is the bluest allowed green.',
  heldConstant: 'The same Tokyo crossing, signal and curb framing at the opening and the return.',
  result: 'The return shows the same go lamp switching on: a blue-green that both names fit.',
  callback: '"Wait for blue": the host says it at the opening and again as the same lamp switches on.',
  limits: 'The 1930 signal is a schematic reconstruction. The blue-lamp driver scene is a labelled hypothetical. Real lamps are blue-green, not true blue. Sources say the midori document is from 1933.',
  take: 'private/take.mp3: the user\'s own ElevenLabs recording (Joel), used unchanged.',
  words: phrases.map((q) => q.text).join(' '),
  before: 292,
  test: 2905,
  after: 2950,
  reaction: 3100,
  sources: [
    { publisher: '乗りものニュース (trafficnews.jp)', url: 'https://trafficnews.jp/post/129844', role: 'event',
      claim: 'First automatic signal imported from America, installed at Hibiya in 1930; the 1933 official document said 緑信号; the law changed to 青信号 in 1947.',
      status: 'verified', passage: passages.traffic, checkedOn: '2026-12-17',
      limits: 'Dates the midori document to 1933, after the 1930 signal. No 1973 colour rule.', shots: ['hibiya', 'paper', 'law'] },
    { publisher: 'くるまのニュース (kuruma-news.jp)', url: 'https://kuruma-news.jp/post/516219', role: 'mechanism',
      claim: 'Green has long been called ao in Japanese (aona, aoringo); newspapers reported the signal colours as blue, yellow, red.',
      status: 'verified', passage: passages.kuruma, checkedOn: '2026-12-17',
      limits: 'Notes that blue and green were distinguished by the Heian period, and an earlier manual signal at Ueno in 1919.', shots: ['colors', 'market', 'paper'] },
    { publisher: 'Mental Floss', url: 'https://www.mentalfloss.com/article/515205/why-does-japan-have-blue-traffic-lights-instead-green', role: 'event',
      claim: 'Since 1973 the government has required the go light to be the bluest shade of green.',
      status: 'verified', passage: passages.floss, checkedOn: '2026-12-17',
      limits: 'Secondary explainer; the 1973 order itself was not read.', shots: ['dial', 'glow'] },
  ],
}

const plan = {
  title: "Why Japan's Traffic Lights Are Blue",
  fps,
  durationInFrames: END,
  throughline: 'A visitor is told to "wait for blue" at a light that looks green, and learns why both are true.',
  continuity:
    'Leo: teal jacket, striped cap (kid rig). Host: red jacket, grey-green hat. Modern go lamp is one teal (#14d8c0) everywhere; the 1930 lamp is pure green. Japanese horizontal signal order: go, yellow, red from left.',
  scenes,
  internalCuts: allCuts.slice(-2),
  phrases,
  proof,
  review: [
    ...hands,
    { start: 150, end: 175, reason: 'Cut from the wide to the look-up' },
    { start: 280, end: 305, reason: 'Go lamp switch-on', sightlines: ['go lamp'] },
    { start: 560, end: 670, reason: 'Crane up over the street grid, keep it smooth', continuous: true },
    { start: 1370, end: 1400, reason: 'Dissolve into 1930' },
    { start: 1480, end: 1520, reason: '1930 switch-on and locator' },
    { start: 2600, end: 2670, reason: 'Slider settles at the bluest allowed green', continuous: true },
    { start: 2900, end: 2960, reason: 'Return switch-on matches opening', continuous: true, sightlines: ['go lamp'] },
    { start: 3100, end: END, reason: 'Final reaction and tail' },
  ],
}
writeFileSync('assets/timing.json', JSON.stringify(plan, null, 1))
console.log(phrases.length, 'phrases; last', JSON.stringify(phrases.at(-1)))
for (const p of phrases) console.log(p.start, p.end, p.text)
