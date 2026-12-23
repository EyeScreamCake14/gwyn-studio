#!/usr/bin/env python3
"""Real maps for The Subway on the Third Floor: data for src/map.js, written to src/map-data.js.

Two north-up maps in the shared set frame (x east, z south, metres from O = 35.6591 N, 139.70258 E,
1 deg lat = 110950 m, 1 deg lon = 90450.6 m):
  wide    Omotesando to Shibuya, a height grid from GSI dem5a_png z15 (5 m DEM, box-filtered to an 8 m grid);
  station Shibuya station close-up, a height grid from GSI dem1a_png z17 (1 m laser DEM, box-filtered to 4 m).
Vectors from OpenStreetMap through the maps.mail.ru Overpass mirror, one small query per tag (the mirror returns
504 on unions and regex queries; overpass-api.de resets connections): roads by class, the JR tracks, the Ginza
Line, the culverted Shibuya and Uda rivers (traced from their OSM waterway ways) and, for the station map,
building outlines.

Heights: h = (R*65536 + G*256 + B) * 0.01 m, (128,0,0) = no data. Tiles are cached under assets/gsi and Overpass
answers under assets/osm (both stay out of git with the other downloads). Run from the film folder:
    python3 -I tools/fetch_map.py          (fetch what is missing, then write src/map-data.js)
    python3 -I tools/fetch_map.py --offline (use the caches only)
"""
import base64, json, math, os, sys, time, urllib.parse, urllib.request
import numpy as np
from PIL import Image

OFFLINE = '--offline' in sys.argv
O = (35.6591, 139.70258)
MLAT, MLON = 110950.0, 90450.6
GSI, OSM = 'assets/gsi', 'assets/osm'
OVERPASS = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
os.makedirs(GSI, exist_ok=True)
os.makedirs(OSM, exist_ok=True)

# Map extents in local metres [x0, x1, z0, z1], larger than any planned view so pans and the tip never show an edge.
WIDE = dict(x0=-800, x1=1560, z0=-2060, z1=1460, step=8, z=15, kind='dem5a_png')
STATION = dict(x0=-380, x1=260, z0=-440, z1=480, step=4, z=17, kind='dem1a_png')

LINE_A, LINE_B = (188.8, -58.9), (-153.8, 41.1)  # tunnel portal, Tamaden Building (shared set constants)

def to_xz(lat, lon):
    return (lon - O[1]) * MLON, -(lat - O[0]) * MLAT

def to_ll(x, z):
    return O[0] - z / MLAT, O[1] + x / MLON

def bbox(e, pad=60):
    la0, lo0 = to_ll(e['x0'] - pad, e['z1'] + pad)
    la1, lo1 = to_ll(e['x1'] + pad, e['z0'] - pad)
    return (round(la0, 5), round(lo0, 5), round(la1, 5), round(lo1, 5))

# ---------- GSI elevation tiles ----------
def tile_xy(lat, lon, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    r = np.radians(lat)
    y = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / np.pi) / 2 * n
    return x, y

_tiles = {}
def tile(kind, z, tx, ty):
    key = (kind, z, tx, ty)
    if key in _tiles: return _tiles[key]
    short = kind.split('_')[0]
    p = f'{GSI}/{short}_{z}_{tx}_{ty}.png'
    if not os.path.exists(p):
        if OFFLINE: raise SystemExit('missing tile ' + p)
        url = f'https://cyberjapandata.gsi.go.jp/xyz/{kind}/{z}/{tx}/{ty}.png'
        print('get', url)
        with urllib.request.urlopen(url, timeout=60) as r: data = r.read()
        open(p, 'wb').write(data)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.int64)
    v = a[..., 0] * 65536 + a[..., 1] * 256 + a[..., 2]
    v = np.where(v >= 2 ** 23, v - 2 ** 24, v).astype(float) * 0.01
    v[(a[..., 0] == 128) & (a[..., 1] == 0) & (a[..., 2] == 0)] = np.nan
    _tiles[key] = v
    return v

def sample(e, lat, lon):
    """Bilinear height at many points (arrays), crossing tile edges."""
    z, kind = e['z'], e['kind']
    x, y = tile_xy(lat, lon, z)
    px, py = x * 256 - 0.5, y * 256 - 0.5
    x0, y0 = np.floor(px).astype(int), np.floor(py).astype(int)
    fx, fy = px - x0, py - y0
    def at(ix, iy):
        out = np.empty(ix.shape)
        tx, ty = ix // 256, iy // 256
        for k in set(zip(tx.ravel().tolist(), ty.ravel().tolist())):
            m = (tx == k[0]) & (ty == k[1])
            out[m] = tile(kind, z, *k)[iy[m] % 256, ix[m] % 256]
        return out
    a, b, c, d = at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def grid(e, sub=4):
    """Box-filtered height grid: each node is the mean of sub x sub bilinear samples across its cell."""
    s = e['step']
    xs = np.arange(e['x0'], e['x1'] + 1e-6, s)
    zs = np.arange(e['z0'], e['z1'] + 1e-6, s)
    off = (np.arange(sub) + 0.5) / sub * s - s / 2
    X = xs[None, :, None, None] + off[None, None, None, :]
    Z = zs[:, None, None, None] + off[None, None, :, None]
    X, Z = np.broadcast_arrays(X, Z)
    lat, lon = O[0] - Z / MLAT, O[1] + X / MLON
    h = sample(e, lat, lon)
    if np.isnan(h).any():
        from scipy import ndimage
        m = np.isnan(h)
        idx = ndimage.distance_transform_edt(m, return_distances=False, return_indices=True)
        h = h[tuple(idx)]
    g = h.mean(axis=(2, 3))
    print(e['kind'], 'grid', len(xs), 'x', len(zs), 'min %.1f max %.1f' % (g.min(), g.max()))
    return g, len(xs), len(zs)

def pack(g):
    """Heights in decimetres as little-endian uint16, base64."""
    dm = np.clip(np.round(g * 10), 0, 65535).astype('<u2')
    return base64.b64encode(dm.tobytes()).decode()

# ---------- OpenStreetMap ----------
def overpass(name, query):
    p = f'{OSM}/{name}.json'
    if os.path.exists(p):
        return json.load(open(p))
    if OFFLINE: raise SystemExit('missing ' + p)
    body = urllib.parse.urlencode({'data': '[out:json][timeout:90];' + query}).encode()
    for attempt in range(6):
        try:
            req = urllib.request.Request(OVERPASS, data=body)
            with urllib.request.urlopen(req, timeout=150) as r: raw = r.read()
            d = json.loads(raw)
            json.dump(d, open(p, 'w'))
            print('osm', name, len(d.get('elements', [])), 'elements')
            time.sleep(2)
            return d
        except Exception as ex:  # 504 from the mirror: wait and retry the same small query
            print('osm', name, 'retry', attempt + 1, type(ex).__name__, str(ex)[:80])
            time.sleep(6 + attempt * 6)
    raise SystemExit('overpass failed: ' + name)

def ways(name, sel, box):
    q = f'way{sel}({box[0]},{box[1]},{box[2]},{box[3]});out geom;'
    return [w for w in overpass(name, q)['elements'] if w['type'] == 'way' and w.get('geometry')]

def split_ways(name, sel, e, n=2):
    """Large classes (residential roads) in n x n bbox tiles, merged by way id."""
    la0, lo0, la1, lo1 = bbox(e)
    seen, out = set(), []
    for i in range(n):
        for j in range(n):
            b = (la0 + (la1 - la0) * j / n, lo0 + (lo1 - lo0) * i / n, la0 + (la1 - la0) * (j + 1) / n, lo0 + (lo1 - lo0) * (i + 1) / n)
            b = tuple(round(v, 5) for v in b)
            for w in ways(f'{name}_{i}{j}', sel, b):
                if w['id'] not in seen:
                    seen.add(w['id']); out.append(w)
    return out

def local(w):
    return [to_xz(p['lat'], p['lon']) for p in w['geometry']]

def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0]), np.array(pts[-1])
    ab = b - a
    L = np.hypot(*ab)
    P = np.array(pts[1:-1])
    if L < 1e-9: d = np.hypot(*(P - a).T)
    else: d = np.abs(ab[0] * (P[:, 1] - a[1]) - ab[1] * (P[:, 0] - a[0])) / L
    i = int(np.argmax(d))
    if d[i] <= eps: return [pts[0], pts[-1]]
    return rdp(pts[:i + 2], eps)[:-1] + rdp(pts[i + 1:], eps)

def clip(pts, e, pad=40):
    """Split a polyline into the runs that lie inside the extent (plus a pad), keeping one point past each edge."""
    x0, x1, z0, z1 = e['x0'] - pad, e['x1'] + pad, e['z0'] - pad, e['z1'] + pad
    inside = [x0 <= x <= x1 and z0 <= z <= z1 for x, z in pts]
    runs, cur = [], []
    for i, p in enumerate(pts):
        near = inside[i] or (i > 0 and inside[i - 1]) or (i + 1 < len(pts) and inside[i + 1])
        if near: cur.append(p)
        elif cur:
            runs.append(cur); cur = []
    if cur: runs.append(cur)
    return [r for r in runs if len(r) > 1]

def r1(pts):
    return [[round(x, 1), round(z, 1)] for x, z in pts]

def lines(ws, e, eps):
    out = []
    for w in ws:
        for run in clip(local(w), e):
            out.append(r1(rdp(run, eps)))
    return out

def chain(segs, start):
    """Join polylines end to end into one path, starting from the end nearest start."""
    segs = [list(s) for s in segs]
    d = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1])
    best = min(range(len(segs)), key=lambda i: min(d(segs[i][0], start), d(segs[i][-1], start)))
    path = segs.pop(best)
    if d(path[-1], start) < d(path[0], start): path.reverse()
    while segs:
        tail = path[-1]
        k = min(range(len(segs)), key=lambda i: min(d(segs[i][0], tail), d(segs[i][-1], tail)))
        s = segs[k]
        if min(d(s[0], tail), d(s[-1], tail)) > 25: break
        segs.pop(k)
        if d(s[-1], tail) < d(s[0], tail): s = s[::-1]
        path += s[1:]
    return path

OMOTESANDO = None

def main():
    global OMOTESANDO
    OMOTESANDO = to_xz(35.66523, 139.712393)
    wide_box, st_box = bbox(WIDE), bbox(STATION)
    gw, wnx, wnz = grid(WIDE)
    gs, snx, snz = grid(STATION)

    # Roads by class over the wide map; the station map reuses them, clipped to its own extent.
    classes = ['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary',
               'tertiary_link', 'unclassified', 'living_street']
    road = {c: ways('hw_' + c, f'["highway"="{c}"]', wide_box) for c in classes}
    road['residential'] = split_ways('hw_residential', '["highway"="residential"]', WIDE, 2)
    named = {'aoyama': '青山通り', 'miyamasu': '宮益坂', 'meiji': '明治通り', 'dogenzaka': '道玄坂'}
    major, rest = {k: [] for k in named}, {}
    for c, ws in road.items():
        for w in ws:
            nm = w.get('tags', {}).get('name', '')
            key = next((k for k, v in named.items() if v in nm), None)
            if key and c not in ('residential', 'living_street', 'unclassified'):
                major[key].append(w)
            else:
                rest.setdefault(c.replace('_link', ''), []).append(w)
    wide_roads = {
        'major': {k: lines(v, WIDE, 1.5) for k, v in major.items()},
        'trunk': lines(rest.get('trunk', []), WIDE, 1.5),
        'primary': lines(rest.get('primary', []), WIDE, 1.5),
        'secondary': lines(rest.get('secondary', []), WIDE, 1.5),
        'tertiary': lines(rest.get('tertiary', []), WIDE, 1.5),
        'minor': lines(rest.get('residential', []) + rest.get('unclassified', []) + rest.get('living_street', []), WIDE, 2.0),
    }
    st_roads = {}
    for c in ['trunk', 'primary', 'secondary', 'tertiary']:
        st_roads[c] = lines(rest.get(c, []), STATION, 0.4)
    st_roads['major'] = {k: lines(v, STATION, 0.4) for k, v in major.items()}
    st_roads['minor'] = lines(rest.get('residential', []) + rest.get('unclassified', []) + rest.get('living_street', []), STATION, 0.4)
    # Pedestrian streets give the station map its texture of small lanes (footways and steps are left out).
    ped = ways('hw_pedestrian', '["highway"="pedestrian"]', st_box)
    st_roads['pedestrian'] = lines(ped, STATION, 0.4)

    # Rail. JR tracks: surface railway=rail ways of the JR East corridor (Yamanote and Saikyo lines share it).
    rail = ways('rail', '["railway"="rail"]', wide_box)
    def jr(w):
        t = w.get('tags', {})
        if t.get('tunnel') in ('yes', 'building_passage') or t.get('location') == 'underground': return False
        if t.get('service') in ('yard', 'siding', 'spur', 'crossover') and 'JR' not in t.get('operator', ''): pass
        s = ' '.join([t.get('name', ''), t.get('operator', ''), t.get('owner', '')])
        return '東日本旅客鉄道' in s or 'JR' in s or '山手' in s or '埼京' in s or '湘南新宿' in s
    jr_ways = [w for w in rail if jr(w)]
    wide_rail = lines(jr_ways, WIDE, 1.5)
    st_rail = lines(jr_ways, STATION, 0.3)

    # Ginza Line, wide map: from Omotesando station (OSM node G02) along today's OSM tunnel track under Aoyama-dori
    # (way 664885186) to the tunnel end on the Miyamasu-zaka slope, then straight over the viaduct to the old
    # terminus at the Tamaden Building site, as in the 3D sets (LINE_A -> LINE_B).
    sub = ways('subway', '["railway"="subway"]', wide_box)
    byid = {w['id']: w for w in sub}
    tunnel = local(byid[664885186])
    if math.dist(tunnel[0], OMOTESANDO) > math.dist(tunnel[-1], OMOTESANDO): tunnel.reverse()
    tunnel = [OMOTESANDO] + rdp(tunnel, 0.8)[:-1] + [LINE_A]
    line = {'tunnel': r1(tunnel), 'viaduct': r1([LINE_A, LINE_B])}
    # Station map: today's elevated Ginza tracks (both viaduct tracks, crossovers, and the tracks that run on west
    # through the old platform area toward the depot), as OSM has them.
    gz_today = [w for w in sub if not w.get('tags', {}).get('tunnel') == 'yes' and w.get('tags', {}).get('layer', '0') not in ('-1', '-2', '-3', '-4', '-5')
                and ('銀座' in w.get('tags', {}).get('name', '') or w.get('tags', {}).get('service') in ('yard', 'crossover'))]
    st_ginza = {'main': lines([w for w in gz_today if w.get('tags', {}).get('service') is None], STATION, 0.25),
                'yard': lines([w for w in gz_today if w.get('tags', {}).get('service') is not None], STATION, 0.25)}
    # The 2020 island platform (OSM way 759134298) for the station map.
    plat = ways('platform_station', '["railway"="platform"]', st_box)
    platform = [r1(local(w)) for w in plat if w['id'] == 759134298]

    # Rivers, schematic: the culverted Shibuya river from the Harajuku side (NE, OSM way 230068543) and the culverted
    # Uda river from the NW (way 201531537) meet north of Shibuya station; below the confluence one thread runs on
    # (ways 1526019721, 1073084645, 197625960) about 390 m. All oriented downstream; src/map.js trims the upstream ends.
    river = ways('ww_river', '["waterway"="river"]', wide_box) + ways('ww_stream', '["waterway"="stream"]', wide_box)
    rid = {w['id']: w for w in river}
    def run_to(pts, target):
        runs = clip(pts, WIDE, 0)
        return min(runs, key=lambda r: min(math.dist(p, target) for p in r))
    CONF = to_xz(35.6600833, 139.7016912)
    up_s = run_to(local(rid[230068543]), CONF)
    up_u = run_to(local(rid[201531537]), CONF)
    below = local(rid[1526019721]) + local(rid[1073084645])[1:] + local(rid[197625960])[1:]
    for r in (up_s, up_u):
        if math.dist(r[0], CONF) < math.dist(r[-1], CONF): r.reverse()
    rv = {'shibuya': r1(rdp(up_s, 1.5)), 'uda': r1(rdp(up_u, 1.5)), 'below': r1(rdp(below, 1.0)), 'confluence': r1([CONF])[0]}

    # Buildings, lightly, on the station map only.
    bld = ways('building_station', '["building"]', st_box)
    def ring(w):
        pts = local(w)
        xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        if max(xs) < STATION['x0'] or min(xs) > STATION['x1'] or max(zs) < STATION['z0'] or min(zs) > STATION['z1']: return None
        return r1(rdp(pts, 0.3))
    buildings = [r for r in (ring(w) for w in bld) if r and len(r) >= 4]

    data = {
        'source': 'OpenStreetMap contributors (ODbL 1.0), via the maps.mail.ru Overpass mirror (base '
                  + overpass('hw_trunk', '')['osm3s']['timestamp_osm_base'] + '); elevation: GSI tiles (地理院タイル) '
                  'dem5a_png z15 (wide map) and dem1a_png z17 (station map), cyberjapandata.gsi.go.jp',
        'attribution': '© OpenStreetMap contributors · elevation: GSI',
        'origin': {'lat': O[0], 'lon': O[1], 'mPerDegLat': MLAT, 'mPerDegLon': MLON},
        'frame': 'x = (lon - 139.70258) * 90450.6 east, z = -(lat - 35.6591) * 110950 south, metres',
        'wide': {**{k: WIDE[k] for k in ('x0', 'x1', 'z0', 'z1', 'step')}, 'nx': wnx, 'nz': wnz, 'dm': pack(gw),
                 'roads': wide_roads, 'rail': wide_rail},
        'station': {**{k: STATION[k] for k in ('x0', 'x1', 'z0', 'z1', 'step')}, 'nx': snx, 'nz': snz, 'dm': pack(gs),
                    'roads': st_roads, 'rail': st_rail, 'buildings': buildings, 'ginza': st_ginza, 'platform': platform},
        'line': line,
        'rivers': rv,
    }
    js = ('// Generated by tools/fetch_map.py. OpenStreetMap contributors (ODbL 1.0); elevation: GSI tiles (地理院タイル).\n'
          '// Heights: base64 little-endian uint16 decimetres, row-major by z then x, nodes at x0 + i*step, z0 + j*step.\n'
          'export default ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    open('src/map-data.js', 'w').write(js)
    print('wrote src/map-data.js', round(len(js) / 1024), 'KB')
    for k, v in wide_roads.items():
        print(' wide', k, {a: len(b) for a, b in v.items()} if isinstance(v, dict) else len(v))
    print(' jr', len(wide_rail), 'line', len(line['tunnel']), 'rivers', {k: len(v) for k, v in rv.items()}, 'buildings', len(buildings),
          'station ginza', {k: len(v) for k, v in st_ginza.items()}, 'platform', len(platform))

if __name__ == '__main__':
    main()
