import './check.mjs'
import puppeteer from 'puppeteer-core'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const preflight = process.argv[2] === '--preflight'
const opts = process.env,
  w = +(opts.W || 720),
  dir = preflight ? 'review/preflight' : opts.DIR || 'out',
  args = process.argv.slice(preflight ? 3 : 2)
const fps = 30,
  n = JSON.parse(readFileSync('assets/timing.json')).durationInFrames
const frames =
  args.length === 1 && args[0].includes(',')
    ? args[0].split(',').map(Number)
    : Array.from({ length: +(args[1] ?? n - 1) - (+args[0] || 0) + 1 }, (_, i) => i + (+args[0] || 0))
if (
  !Number.isInteger(w) ||
  w <= 0 ||
  w % 9 ||
  !frames.length ||
  frames.some((f) => !Number.isSafeInteger(f) || f < 0 || f >= n)
)
  throw Error('Invalid render dimensions or frame range')
mkdirSync(dir, { recursive: true })
import { createServer } from 'node:http'
const srv = createServer((req, res) => {
  let rel = req.url.slice(1).split('?')[0]
  if (
    rel.includes('..') ||
    !/^(index.html|node_modules\/three\/build\/|src\/|assets\/)/.test(rel) ||
    !existsSync(rel) ||
    !/\.(html|js|json|woff2|jpg)$/.test(rel)
  ) {
    res.writeHead(404)
    return res.end()
  }
  res.setHeader(
    'Content-Type',
    { html: 'text/html', js: 'text/javascript', woff2: 'font/woff2', json: 'application/json', jpg: 'image/jpeg' }[
      rel.split('.').pop()
    ] || 'application/octet-stream',
  )
  res.end(readFileSync(rel))
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const browser = await puppeteer.launch({
  executablePath: opts.CHROME || '/usr/bin/chromium',
  headless: true,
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
      (opts.SUB || 1),
  )
  await p.waitForFunction('window.paint', { timeout: 90000 })
  const issues = []
  let stamp = Date.now(),
    i = 0
  for (let f of frames) {
    const dest = dir + '/' + String(f).padStart(4, '0') + '.jpg'
    if (!preflight && opts.SKIP && existsSync(dest)) continue
    let [data, warnings] = await p.evaluate((f) => [window.paint(f), window.warnings], f)
    for (const item of warnings) issues.push({ frame: f, ...item })
    if (!preflight) writeFileSync(dest, Buffer.from(data, 'base64'))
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
