"""Add the OSM strip east of the original map box (139.752-139.760 E) to src/map-data.js as separate keys.

Input: assets/map/osm-east-strip-2026-12-22.json (Overpass `out geom`, ODbL). Output keys: waterEast (polygons as
lists of rings), railsEast (surface rail polylines), route15East (Route 15 carriageways). Everything is clipped to
x 600..1150 m so it overlaps the original box edge (x 633) by 33 m and reaches past the frame (x 1000).
Run from film/: python3 tools/extend_osm_strip.py
"""
import json, re

SRC = 'assets/map/osm-east-strip-2026-12-22.json'
X0, X1, Z0, Z1 = 600.0, 1150.0, -1800.0, 2000.0
P = lambda lon, lat: [round((lon - 139.745) * 90480, 1), round(-(lat - 35.635) * 110950, 1)]


def clip_ring(ring):
    def half(pts, inside, cut):
        out = []
        for i, b in enumerate(pts):
            a = pts[i - 1]
            ia, ib = inside(a), inside(b)
            if ib:
                if not ia:
                    out.append(cut(a, b))
                out.append(b)
            elif ia:
                out.append(cut(a, b))
        return out

    def cx(x):
        return lambda a, b: [x, round(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]), 1)]

    def cz(z):
        return lambda a, b: [round(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), 1), z]

    pts = ring
    for inside, cut in [
        (lambda p: p[0] >= X0, cx(X0)),
        (lambda p: p[0] <= X1, cx(X1)),
        (lambda p: p[1] >= Z0, cz(Z0)),
        (lambda p: p[1] <= Z1, cz(Z1)),
    ]:
        if len(pts) < 3:
            return []
        pts = half(pts, inside, cut)
    return pts if len(pts) >= 3 else []


def clip_line(line):
    out, cur = [], []
    for i in range(len(line) - 1):
        a, b = line[i], line[i + 1]
        # Liang-Barsky against the x band and z band.
        t0, t1 = 0.0, 1.0
        dx, dz = b[0] - a[0], b[1] - a[1]
        ok = True
        for p, q in [(-dx, a[0] - X0), (dx, X1 - a[0]), (-dz, a[1] - Z0), (dz, Z1 - a[1])]:
            if p == 0:
                if q < 0:
                    ok = False
                    break
            else:
                r = q / p
                if p < 0:
                    t0 = max(t0, r)
                else:
                    t1 = min(t1, r)
        if not ok or t0 > t1:
            if len(cur) > 1:
                out.append(cur)
            cur = []
            continue
        pa = [round(a[0] + dx * t0, 1), round(a[1] + dz * t0, 1)]
        pb = [round(a[0] + dx * t1, 1), round(a[1] + dz * t1, 1)]
        if not cur or cur[-1] != pa:
            if len(cur) > 1:
                out.append(cur)
            cur = [pa]
        cur.append(pb)
    if len(cur) > 1:
        out.append(cur)
    return out


def rings_from_members(members, role):
    ways = [[P(g['lon'], g['lat']) for g in m['geometry']] for m in members if m['type'] == 'way' and m.get('role', 'outer') == role and m.get('geometry')]
    rings = []
    while ways:
        ring = ways.pop(0)
        while ring[0] != ring[-1]:
            for i, w in enumerate(ways):
                if w[0] == ring[-1]:
                    ring += w[1:]
                elif w[-1] == ring[-1]:
                    ring += w[::-1][1:]
                elif w[-1] == ring[0]:
                    ring = w[:-1] + ring
                elif w[0] == ring[0]:
                    ring = w[::-1][:-1] + ring
                else:
                    continue
                ways.pop(i)
                break
            else:
                break
        if ring[0] == ring[-1] and len(ring) > 3:
            rings.append(ring[:-1])
    return rings


d = json.load(open(SRC))
water, rails, road = [], [], []
for e in d['elements']:
    t = e.get('tags', {})
    if e['type'] == 'way':
        pts = [P(g['lon'], g['lat']) for g in e.get('geometry', [])]
        if t.get('natural') == 'water' and pts and pts[0] == pts[-1]:
            r = clip_ring(pts[:-1])
            if r:
                water.append([r])
        elif 'railway' in t and t.get('tunnel') != 'yes' and t.get('railway') in ('rail', 'monorail'):
            rails += clip_line(pts)
        elif t.get('highway') and t.get('ref') == '15' and t.get('tunnel') != 'yes':
            road += clip_line(pts)
    elif e['type'] == 'relation' and t.get('natural') == 'water':
        outer = [clip_ring(r) for r in rings_from_members(e['members'], 'outer')]
        inner = [clip_ring(r) for r in rings_from_members(e['members'], 'inner')]
        rings = [r for r in outer + inner if r]
        if rings:
            water.append(rings)

p = 'src/map-data.js'
s = open(p).read()
head, body = s[: s.index('{')], s[s.index('{') : s.rindex('}') + 1]
md = json.loads(body)
md['waterEast'], md['railsEast'], md['route15East'] = water, rails, road
open(p, 'w').write(head + json.dumps(md, ensure_ascii=False, separators=(',', ':')) + s[s.rindex('}') + 1 :])
print('waterEast', len(water), 'railsEast', len(rails), 'route15East', len(road))
