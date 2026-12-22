import './check.mjs'
import { continuityWarnings } from './src/continuity.js'
import { stepWarnings, gestureZones } from './src/gestures.js'
import { signature, validImage, evidence } from './hand-pass.mjs'
import puppeteer from 'puppeteer-core'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const preflight = process.argv[2] === '--preflight',
  still = process.argv[2] === '--still'
// --still traces chosen frames as hero stills (photoreal worlds only): SAMPLES per pixel, BOUNCES per path.
const opts = process.env,
  w = +(opts.W || 720),
  dir = preflight ? 'review/preflight' : opts.DIR || (still ? 'stills' : 'out'),
  args = process.argv.slice(preflight || still ? 3 : 2)
const fps = 30,
  plan = JSON.parse(readFileSync('assets/timing.json')),
  n = plan.durationInFrames
// A list (12,40,80) or a range (START END). For stills one number is one frame.
const frames =
  still && args.length === 1 && !args[0].includes(',')
    ? [+args[0]]
    : args.length === 1 && args[0].includes(',')
      ? args[0].split(',').map(Number)
      : Array.from({ length: +(args[1] ?? n - 1) - (+args[0] || 0) + 1 }, (_, i) => i + (+args[0] || 0))
if (
  !Number.isInteger(w) ||
  w <= 0 ||
  w % 9 ||
  !frames.length ||
  frames.some(
    (f) => !Number.isFinite(f) || (!Number.isInteger(f) && opts.CLYDE_SEEK !== '1') || f < 0 || f >= n,
  )
)
  throw Error('Invalid render dimensions or frame range')
mkdirSync(dir, { recursive: true })
const complete = preflight && frames.length === n && frames.every((v, i) => v === i)
const inspect = gestureZones(plan).length > 0
const sign = inspect ? signature() : null
if (complete && inspect) writeFileSync(dir + '/hands.json', JSON.stringify({ failures: 1 }))
import { createServer } from 'node:http'
const srv = createServer((req, res) => {
  let rel = decodeURIComponent(req.url.slice(1).split('?')[0])
  if (
    rel.includes('..') ||
    !/^(index.html|node_modules\/three\/(build|examples\/jsm)\/|node_modules\/three-(gpu-pathtracer|mesh-bvh)\/src\/|src\/|assets\/)/.test(
      rel,
    ) ||
    !existsSync(rel) ||
    !/\.(html|js|json|woff2|hdr|exr|jpe?g|png|webp|ktx2|gltf|glb|bin)$/i.test(rel)
  ) {
    res.writeHead(404)
    return res.end()
  }
  res.setHeader(
    'Content-Type',
    {
      html: 'text/html',
      js: 'text/javascript',
      woff2: 'font/woff2',
      json: 'application/json',
      gltf: 'model/gltf+json',
      glb: 'model/gltf-binary',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    }[rel.split('.').pop()] || 'application/octet-stream',
  )
  res.end(readFileSync(rel))
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const browser = await puppeteer.launch({
  executablePath: opts.CHROME || '/usr/bin/chromium',
  headless: true,
  // A traced still can take many minutes inside one call.
  protocolTimeout: still ? 0 : 180000,
  args: [
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    ...(opts.CONTAINER === '1' ? ['--disable-gpu-sandbox', '--no-sandbox'] : []),
    '--disable-renderer-backgrounding',
  ],
})
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => console.error(e.stack)).on('console', (e) => {
    if (!e.text().includes('ReadPixels')) console.log(e.text().slice(0, 600))
  })
  await p.goto(
    'http://127.0.0.1:' +
      srv.address().port +
      '/index.html' +
      (preflight ? '?offline=1&preflight=1&w=' : '?offline=1&w=') +
      w +
      '&aa=' +
      (opts.AA || 1) +
      '&sub=' +
      (opts.SUB || 1) +
      '&quality=' +
      (still
        ? 'still&samples=' + (+opts.SAMPLES || 128) + '&bounces=' + (+opts.BOUNCES || 6)
        : opts.QUALITY === 'draft'
          ? 'draft'
          : 'final'),
  )
  await p.waitForFunction('window.paint', { timeout: 90000 })
  const issues = [],
    actors = [],
    samples = []
  let stamp = Date.now(),
    i = 0
  for (let f of frames) {
    const dest = dir + '/' + String(f).padStart(4, '0') + '.jpg'
    const tracked = inspect && gestureZones(plan).some((z) => z.start <= f && f < z.end)
    if (
      !preflight &&
      opts.SKIP &&
      !plan.review?.some((z) => (z.actors || z.composition) && f >= z.start && f < z.end) &&
      existsSync(dest) &&
      (!tracked || validImage(dest, sign, w))
    )
      continue
    let [data, warnings, hands, traced, cast] = await p.evaluate(
      async (f) => [
        await window.paint(f),
        window.warnings,
        window.handSamples,
        window.stillStats,
        window.actorSamples,
      ],
      f,
    )
    if (still) {
      if (!traced)
        throw Error('Frame ' + f + ' is not in a photoreal world. Path traced stills need realWorld().')
      console.log('still', f, traced.samples, 'samples in', traced.seconds.toFixed(0), 's')
    }
    if (Number.isInteger(f)) actors.push(...(cast || []))
    samples.push(...(hands || []))
    for (const item of warnings) issues.push({ frame: f, ...item })
    if (!preflight) {
      const image = Buffer.from(data, 'base64')
      writeFileSync(dest, image)
      if (tracked) writeFileSync(dest + '.hand.json', JSON.stringify(evidence(sign, w, image)))
    }
    if (++i % 50 === 0 || i == frames.length || i === 1)
      console.log(
        'frame',
        f,
        '-',
        i,
        preflight ? 'checked at' : 'rendered at',
        ((1000 * i) / (Date.now() - stamp)).toFixed(2),
        'fps',
      )
  }
  if (actors.length) issues.push(...continuityWarnings(actors, plan.continuityLimits))
  if (inspect) {
    issues.push(...stepWarnings(samples))
    if (sign !== signature()) issues.push({ name: 'Source changed while checking hands' })
    if (complete)
      writeFileSync(
        dir + '/hands.json',
        JSON.stringify({ signature: sign, frames: n, failures: issues.length, samples }),
      )
  }
  writeFileSync(
    dir + '/framing-' + frames[0] + '-' + frames.at(-1) + '.json',
    JSON.stringify(issues, null, 2),
  )
  if (preflight) console.log('Preflight checked', frames.length, 'frames without exporting images')
  if (issues.length) throw Error(issues.length + ' framing warnings. Inspect the JSON and reframe the shot.')
} finally {
  srv.close()
  await browser.close()
}
