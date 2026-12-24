// Step 4 · World generation record. Pure checks shared by check.mjs, the tests and the skill helper.
export const LOOKS = ['photoreal', 'stylized', 'toon', 'ricks'],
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
  TONES = ['neutral', 'agx', 'aces'],
  // Toon defaults: line width in pixels at 720 wide, the cast's ink colour and the shade fill multiplier.
  TOON = { outline: 2, ink: '#20192a', fill: 1 }

export function checkWorld(plan) {
  const w = plan.world
  if (w === undefined) return null
  const ok = (b, msg) => {
      if (!b) throw Error('world: ' + msg)
    },
    text = (x) => typeof x === 'string' && x.trim().length > 0,
    num = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b
  ok(w && typeof w === 'object' && !Array.isArray(w), 'expected an object')
  ok(LOOKS.includes(w.look), 'look must be photoreal, stylized, toon or ricks')
  // Toon settings are checked before the stylized return, so no other look can carry them.
  if (w.toon !== undefined) {
    const k = w.toon
    ok(w.look === 'toon', 'toon settings need look "toon"')
    ok(k && typeof k === 'object' && !Array.isArray(k), 'toon is an object')
    if (k.outline !== undefined)
      ok(num(k.outline, 0, 8), 'toon.outline is the line width in pixels at 720 wide (0–8)')
    if (k.ink !== undefined) ok(/^#[0-9a-f]{6}$/i.test(k.ink), 'toon.ink is a colour like #20192a')
    if (k.fill !== undefined) ok(num(k.fill, 0, 4), 'toon.fill scales the shade light (0–4)')
  }
  if (['stylized', 'ricks'].includes(w.look)) return w // both bring their own set
  // A toon world is the same record drawn in cel bands with ink lines, so it needs the same facts.
  for (const k of ['place', 'period', 'reference', 'reconstruction']) ok(text(w[k]), 'describe ' + k)
  ok(w.scale === 'metre', w.look + ' worlds are built in metres. Set scale to "metre"')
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
  if (w.hdriSun !== undefined) ok(['clamp', 'keep'].includes(w.hdriSun), 'hdriSun is clamp or keep')
  if (w.shadow !== undefined) {
    const sh = w.shadow
    ok(sh && typeof sh === 'object' && !Array.isArray(sh), 'shadow is an object')
    if (sh.area !== undefined) ok(num(sh.area, 1, 2000), 'shadow.area is metres across')
    if (sh.center !== undefined)
      ok(
        Array.isArray(sh.center) && sh.center.length === 3 && sh.center.every((v) => num(v, -1e5, 1e5)),
        'shadow.center is [x, y, z]',
      )
    if (sh.map !== undefined)
      ok([512, 1024, 2048, 4096].includes(sh.map), 'shadow.map is 512, 1024, 2048 or 4096')
    if (sh.cascades !== undefined)
      ok(Number.isInteger(sh.cascades) && num(sh.cascades, 1, 4), 'shadow.cascades is 1 to 4')
    if (sh.far !== undefined) ok(num(sh.far, 10, 5000), 'shadow.far is the cascade reach in metres (10–5000)')
    if (sh.steadyFov !== undefined)
      ok(num(sh.steadyFov, 1, 179), 'shadow.steadyFov is a field of view in degrees (1–179)')
  }
  if (w.post !== undefined && w.post !== false) {
    const p = w.post
    ok(p && typeof p === 'object' && !Array.isArray(p), 'post is an object or false')
    if (p.supersample !== undefined)
      ok([1, 1.5, 2, 3].includes(p.supersample), 'post.supersample is 1, 1.5, 2 or 3')
    if (p.ao !== undefined) ok(num(p.ao, 0, 2), 'post.ao is 0 to 2')
    if (p.bloom !== undefined) ok(num(p.bloom, 0, 3), 'post.bloom is 0 to 3')
  }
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
  if (w.look === 'stylized') return ['## World', 'Look · stylized (classic CLYDE sets)']
  if (w.look === 'ricks') return ['## World', 'Look · Ricks']
  return [
    '## World',
    'Look · ' + w.look + ' · ' + w.place + ' · ' + w.period,
    ...(w.look === 'toon'
      ? [
          'Toon · 3 light bands · ink ' +
            (w.toon?.ink ?? TOON.ink) +
            ' · line ' +
            (w.toon?.outline ?? TOON.outline) +
            ' px at 720 wide · shade fill ×' +
            (w.toon?.fill ?? TOON.fill),
        ]
      : []),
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
