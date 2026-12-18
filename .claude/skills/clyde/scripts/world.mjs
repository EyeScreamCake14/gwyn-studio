#!/usr/bin/env node
// CLYDE Step 4 · World generation helper.
//   sun   – real solar elevation and azimuth for a place, date and local time
//   fetch – download a CC0 HDRI, texture set or model from Poly Haven into a project, with checksums
//   add   – record files you made or licensed yourself
// Only fetch touches the network. The plan records source, licence, author and md5 for every file.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const rad = Math.PI / 180

// NOAA-style low-precision solar position, good to about 0.1° from 1800 to 2200. No refraction.
export function sunPosition({ lat, lon, date, time = '12:00', utcOffset = '+00:00' }) {
  const [y, mo, d] = date.split('-').map(Number),
    [h, mi] = time.split(':').map(Number),
    m = /^([+-])(\d{2}):?(\d{2})$/.exec(utcOffset)
  if (!m || [y, mo, d, h, mi, lat, lon].some((v) => !Number.isFinite(v)))
    throw Error('Expected numeric lat, lon, date, time and ±HH:MM offset')
  const offset = (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]),
    ms = Date.UTC(y, mo - 1, d, h, mi) - offset * 60000,
    n = ms / 86400000 + 2440587.5 - 2451545.0,
    L = (280.46 + 0.9856474 * n) % 360,
    g = ((357.528 + 0.9856003 * n) % 360) * rad,
    lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad,
    eps = (23.439 - 0.0000004 * n) * rad,
    ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)),
    dec = Math.asin(Math.sin(eps) * Math.sin(lambda)),
    gmst = (18.697374558 + 24.06570982441908 * n) % 24,
    H = ((gmst * 15 + lon) * rad - ra) % (2 * Math.PI),
    phi = lat * rad,
    el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)),
    az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H))
  const round = (v) => Math.round(v * 10) / 10
  return { elevation: round(el / rad), azimuth: round((((az / rad) % 360) + 360) % 360) }
}

const md5 = (buf) => createHash('md5').update(buf).digest('hex')
const ROLE = { Diffuse: 'color', nor_gl: 'normal', arm: 'arm' }

// Plan the files for one Poly Haven asset from its files listing. Pure, so it can be tested offline.
export function polyhavenFiles(kind, id, listing, res = '2k') {
  const pick = (node, label) => {
    if (!node?.[res]) throw Error(id + ' has no ' + label + ' at ' + res)
    return node[res]
  }
  if (kind === 'hdri') {
    const f = pick(listing.hdri, 'HDRI').hdr
    return [{ name: basename(f.url), url: f.url, md5: f.md5, role: 'environment' }]
  }
  if (kind === 'surface')
    return Object.entries(ROLE).flatMap(([key, role]) => {
      if (!listing[key]) {
        if (role === 'color') throw Error(id + ' has no colour map')
        return []
      }
      const f = pick(listing[key], key).jpg
      return [{ name: basename(f.url), url: f.url, md5: f.md5, role }]
    })
  if (kind === 'model') {
    const g = pick(listing.gltf, 'glTF').gltf
    return [
      { name: basename(g.url), url: g.url, md5: g.md5, role: 'model' },
      ...Object.entries(g.include ?? {}).map(([name, f]) => ({
        name,
        url: f.url,
        md5: f.md5,
        role: name.endsWith('.bin') ? 'buffer' : 'texture',
      })),
    ]
  }
  throw Error('kind is hdri, surface or model')
}

function loadPlan(project) {
  const path = join(project, 'assets', 'timing.json'),
    plan = JSON.parse(readFileSync(path, 'utf8'))
  // A toon world is the photoreal record drawn differently, so it records the same skies, models and surfaces.
  if (!['photoreal', 'toon'].includes(plan.world?.look))
    throw Error('Set world.look to "photoreal" or "toon" in assets/timing.json first')
  plan.world.assets ??= []
  return { path, plan }
}

function record(project, asset) {
  const { path, plan } = loadPlan(project)
  if (plan.world.assets.some((a) => a.id === asset.id)) throw Error(asset.id + ' is already in world.assets')
  plan.world.assets.push(asset)
  writeFileSync(path, JSON.stringify(plan, null, 2) + '\n')
}

const safe = (id) => {
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(id)) throw Error('Use a lowercase id of letters, digits, _ and -')
  return id
}

export async function fetchAsset(project, kind, id, { res = '2k', get = fetch } = {}) {
  safe(id)
  if (loadPlan(project).plan.world.assets.some((a) => a.id === id))
    throw Error(id + ' is already in world.assets')
  const json = async (url) => {
    const r = await get(url)
    if (!r.ok) throw Error(url + ' answered ' + r.status)
    return r.json()
  }
  const info = await json('https://api.polyhaven.com/info/' + id),
    want = { hdri: 0, surface: 1, model: 2 }[kind]
  if (info.type !== want) throw Error(id + ' is not a Poly Haven ' + kind)
  const plan = polyhavenFiles(kind, id, await json('https://api.polyhaven.com/files/' + id), res),
    folder = join('assets', 'world', id),
    files = []
  for (const f of plan) {
    if (f.name.includes('..') || f.name.startsWith('/')) throw Error('Unsafe file name ' + f.name)
    const r = await get(f.url)
    if (!r.ok) throw Error(f.url + ' answered ' + r.status)
    const buf = Buffer.from(await r.arrayBuffer())
    if (md5(buf) !== f.md5) throw Error(f.url + ' failed its md5 check')
    const rel = join(folder, f.name).split('\\').join('/')
    mkdirSync(dirname(join(project, rel)), { recursive: true })
    writeFileSync(join(project, rel), buf)
    files.push({ path: rel, role: f.role, md5: f.md5 })
  }
  const asset = {
    id,
    kind,
    name: info.name,
    source: 'https://polyhaven.com/a/' + id,
    license: 'CC0-1.0',
    author: Object.keys(info.authors ?? {}).join(', ') || 'Poly Haven',
    resolution: res,
    files,
  }
  record(project, asset)
  return asset
}

export function addAsset(project, { id, kind, source, license, author }, pairs) {
  safe(id)
  if (!source || !license || !author) throw Error('add needs --source, --license and --author')
  const files = pairs.map((p) => {
    const at = p.indexOf('=')
    if (at < 1) throw Error('Give files as ROLE=PATH')
    const role = p.slice(0, at),
      src = resolve(p.slice(at + 1)),
      rel = 'assets/world/' + id + '/' + basename(src)
    mkdirSync(join(project, 'assets', 'world', id), { recursive: true })
    if (resolve(join(project, rel)) !== src) {
      if (existsSync(join(project, rel))) throw Error(rel + ' already exists')
      copyFileSync(src, join(project, rel))
    }
    return { path: rel, role, md5: md5(readFileSync(join(project, rel))) }
  })
  const asset = { id, kind, source, license, author, files }
  record(project, asset)
  return asset
}

function flags(args) {
  const out = { _: [] }
  for (let i = 0; i < args.length; i++)
    if (args[i].startsWith('--')) out[args[i].slice(2)] = args[++i]
    else out._.push(args[i])
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [op, ...rest] = process.argv.slice(2),
    a = flags(rest)
  const usage =
    'Usage:\n  node world.mjs sun --lat DEG --lon DEG --date YYYY-MM-DD --time HH:MM [--utc-offset ±HH:MM]\n' +
    '  node world.mjs fetch PROJECT hdri|surface|model POLYHAVEN_ID [--res 1k|2k|4k]\n' +
    '  node world.mjs add PROJECT --id ID --kind KIND --source URL --license LICENCE --author NAME ROLE=FILE...'
  if (op === 'sun')
    console.log(
      JSON.stringify(
        sunPosition({
          lat: +a.lat,
          lon: +a.lon,
          date: a.date ?? '',
          time: a.time,
          utcOffset: a['utc-offset'],
        }),
      ),
    )
  else if (op === 'fetch' && a._.length === 3) {
    const asset = await fetchAsset(a._[0], a._[1], a._[2], { res: a.res ?? '2k' })
    console.log(
      'Recorded',
      asset.kind,
      asset.id,
      'by',
      asset.author,
      '·',
      asset.files.length,
      'files · CC0-1.0',
    )
  } else if (op === 'add' && a._.length >= 2) {
    const asset = addAsset(a._[0], a, a._.slice(1))
    console.log('Recorded', asset.kind, asset.id, '·', asset.files.length, 'files')
  } else {
    console.error(usage)
    process.exit(1)
  }
}
