// Step 4 · World generation record. Pure checks shared by check.mjs, the tests and the skill helper.
export const LOOKS = ['photoreal', 'stylized'],
  KINDS = {
    hdri: ['environment'],
    surface: ['color'],
    model: ['model'],
    heightmap: ['height'],
    reference: ['photo'],
  },
  ROLES = [
    'environment',
    'color',
    'normal',
    'arm',
    'roughness',
    'ao',
    'height',
    'model',
    'buffer',
    'texture',
    'photo',
  ],
  TONES = ['neutral', 'agx', 'aces']

export function checkWorld(plan) {
  const w = plan.world
  if (w === undefined) return null
  const ok = (b, msg) => {
      if (!b) throw Error('world: ' + msg)
    },
    text = (x) => typeof x === 'string' && x.trim().length > 0,
    num = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b
  ok(w && typeof w === 'object' && !Array.isArray(w), 'expected an object')
  ok(LOOKS.includes(w.look), 'look must be photoreal or stylized')
  if (w.look === 'stylized') return w
  for (const k of ['place', 'period', 'reference', 'reconstruction']) ok(text(w[k]), 'describe ' + k)
  ok(w.scale === 'metre', 'photoreal worlds are built in metres. Set scale to "metre"')
  ok(
    num(w.sun?.elevation, -10, 90) && num(w.sun?.azimuth, 0, 360),
    'set sun.elevation (−10 to 90°) and sun.azimuth (0–360° from north)',
  )
  if (w.date !== undefined) ok(/^-?\d{1,4}-\d{2}-\d{2}$/.test(w.date), 'date is YYYY-MM-DD')
  if (w.time !== undefined) ok(/^\d{2}:\d{2}$/.test(w.time), 'time is HH:MM local')
  if (w.lat !== undefined || w.lon !== undefined)
    ok(num(w.lat, -90, 90) && num(w.lon, -180, 180), 'lat and lon in degrees')
  if (w.north !== undefined) ok(num(w.north, -360, 360), 'north is a heading in degrees')
  for (const k of ['exposure', 'sunIntensity'])
    if (w[k] !== undefined) ok(num(w[k], 0.01, 100), k + ' must be positive')
  if (w.environment !== undefined) ok(num(w.environment, 0, 100), 'environment must be zero or more')
  if (w.hdriRotation !== undefined) ok(num(w.hdriRotation, -360, 360), 'hdriRotation is in degrees')
  if (w.toneMapping !== undefined) ok(TONES.includes(w.toneMapping), 'toneMapping is neutral, agx or aces')
  ok(Array.isArray(w.assets), 'list assets, or [] for a procedural world')
  const ids = new Set(),
    paths = new Set()
  for (const a of w.assets) {
    ok(/^[a-z0-9][a-z0-9_-]*$/.test(a?.id ?? '') && !ids.has(a.id), 'asset ids are unique lowercase names')
    ids.add(a.id)
    ok(Object.hasOwn(KINDS, a.kind), a.id + ' kind is ' + Object.keys(KINDS).join(', '))
    for (const k of ['source', 'license', 'author']) ok(text(a[k]), a.id + ' needs ' + k)
    ok(Array.isArray(a.files) && a.files.length > 0, a.id + ' lists no files')
    for (const f of a.files) {
      ok(
        typeof f?.path === 'string' &&
          f.path.startsWith('assets/world/' + a.id + '/') &&
          !f.path.includes('..') &&
          !f.path.includes('\\') &&
          !paths.has(f.path),
        a.id + ' files live once under assets/world/' + a.id + '/',
      )
      paths.add(f.path)
      ok(ROLES.includes(f.role), a.id + ' file role ' + f.role + ' is unknown')
      ok(/^[0-9a-f]{32}$/.test(f.md5 ?? ''), f.path + ' needs its md5')
    }
    for (const role of KINDS[a.kind])
      ok(a.files.filter((f) => f.role === role).length === 1, a.id + ' needs one ' + role + ' file')
  }
  if (w.hdri !== undefined)
    ok(
      w.assets.some((a) => a.id === w.hdri && a.kind === 'hdri'),
      'hdri names an hdri asset',
    )
  return w
}

// Lines for plan.md so the world decisions are readable beside the shots.
export function worldSummary(w) {
  if (!w) return []
  if (w.look === 'stylized') return ['## World', 'Look · stylized (classic GWYN railroad sets)']
  return [
    '## World',
    'Look · photoreal · ' + w.place + ' · ' + w.period,
    'Sun · elevation ' +
      w.sun.elevation +
      '° · azimuth ' +
      w.sun.azimuth +
      '°' +
      (w.date ? ' · ' + w.date + (w.time ? ' ' + w.time : '') : ''),
    'Reference · ' + w.reference,
    'Reconstruction · ' + w.reconstruction,
    ...w.assets.map(
      (a) => '- ' + a.kind + ' · ' + a.id + ' · ' + a.author + ' · ' + a.license + ' · <' + a.source + '>',
    ),
  ]
}
