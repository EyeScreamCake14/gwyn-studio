# Write src/geo-data.js from Natural Earth 110m and the Okayama extract.
# usage (from the episode folder): python3 -I tools/geo_data.py OSM_DIR
import sys, json, os
OSM = sys.argv[1]
g = json.load(open(os.path.join(OSM, 'ne110.geojson')))
out = []
for f in g['features']:
    p = f['properties']; geom = f['geometry']
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    for poly in polys:
        ring = [[round(x, 1), round(y, 1)] for x, y in poly[0]]
        out.append({'iso': p.get('ISO_A3') if p.get('ISO_A3') != '-99' else p.get('ADM0_A3'), 'r': ring})
ok = json.load(open(os.path.join(OSM, 'okayama.json')))
js = '// Map data. World: Natural Earth 1:110m admin-0 countries (public domain).\n// Okayama: OpenStreetMap extract (ODbL, (c) OpenStreetMap contributors), simplified.\n'
js += 'export const world = ' + json.dumps(out, separators=(',', ':')) + '\n'
js += 'export const okayama = ' + json.dumps(ok, separators=(',', ':'), ensure_ascii=False) + '\n'
js += "export const osaka = { abikocho: [135.50657, 34.60202], label: 'Abikochō Station (JNR Hanwa Line)' }\n"
open('src/geo-data.js', 'w').write(js)
print(os.path.getsize('src/geo-data.js'), len(out))
