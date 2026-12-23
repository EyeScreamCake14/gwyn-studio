#!/usr/bin/env python3
"""Story 2: fill assets/timing.json world and proof records (Step 4). Run from the film folder."""
import json
t = json.load(open('assets/timing.json'))
clean = open('../story/narration-clean.txt').read().strip()
t['world'] = {
    'look': 'photoreal', 'cartoon': True,
    'place': 'Shibuya, Tokyo: the Ginza Line between its tunnel mouth on the Miyamasu-zaka hillside and the old '
             'third-floor terminus in the Tamaden Building (west exit), and the 2020 station over Meiji-dori; real '
             'maps from Omotesando to Shibuya and of the Shibuya station area',
    'period': 'December 1938 (opening of the Shibuya section) for the hook, viaduct and building scenes; 2019 for the '
              'last days of the old platform; 2020-2026 for the present station',
    'date': '1938-12-20', 'time': '10:40', 'utcOffset': '+09:00', 'lat': 35.6591, 'lon': 139.70258,
    'sun': {'elevation': 29.3, 'azimuth': 164.6},
    'north': 0,
    'scale': 'metre',
    'reference': 'Terrain: GSI 1 m laser DEM tiles (dem1a_png z17) through tools/fetch_terrain.py (src/terrain-data.js), '
                 'route profile along the line from the research points. Layout and shapes (learned, never traced): '
                 'Tokyu 100-year history photos (portal and open cut 1938, Tamaden Building c.1937), Kajima gallery '
                 'photos (steel viaduct c.1955 and 2013), Metro Archive Album (100-type livery, 1952 platform), Subway '
                 'Museum leaflet (100-type dimensions), 1958 station plans via Railway Pressnet, Impress 2020 station '
                 'reports (M roof, island platform). Map: OpenStreetMap (ODbL) and GSI elevation tiles. Facts: '
                 '../story/research.json and ../story/evidence.json.',
    'reconstruction': 'Reconstructed or estimated: track level along the viaduct (never printed), the open cut and '
                      'retaining wall, bent spacing and girder depth, the Toyoko department store and Tamaden '
                      'Building facades and floor heights (Tamaden at 4 storeys), 1938 street buildings, city tram and '
                      'Tamagawa car silhouettes (colours not asserted), period Yamanote train silhouette, the old '
                      'platform interior (generic, from a 1952 photo), the West Building growth insert, the 2020 '
                      'station roof rib count and spacing, present-day towers (generic masses, no logos), the '
                      'cross-section profile (GSI shape rescaled to the reported 32.3 m and 14.7 m, vertical x20) '
                      'and the schematic track.',
    'cartoonSky': {},
    'environment': 1.0, 'sunIntensity': 9, 'exposure': 0.85,
    'fog': {'color': '#bbd4e9', 'density': 0.0012},
    'shadow': {'cascades': 3, 'far': 400},
    'assets': [],
}
t['proof'] = {
    'kind': 'explanation',
    'question': 'Why is this subway train heading for the third floor?',
    'change': 'The ground height along the line: high ground at Omotesando, the drop down Miyamasu-zaka, the valley floor at Shibuya, against a tunnel that stays shallow.',
    'heldConstant': 'One north-up map orientation, one side-view scale (vertical x20 with a sea-level datum) for every section shot, and the same tunnel mouth in the Miyamasu-zaka hillside in frame 0 and the last shot.',
    'result': 'Omotesando station sits at 32.3 m above sea level and Shibuya at 14.7 m (Norimono News). Near Omotesando the tunnel is only about 8 m down, so heading for Shibuya the ground falls away beneath the track and the train comes out into the air; a viaduct carries it over Meiji-dori and the Yamanote Line into the third floor of the Tamaden Building (Tokyu). Trains pulled in there for 81 years, until 27 December 2019; today\'s station is about 130 m east, over Meiji-dori, still in the air (Railway Gazette).',
    'callback': 'The sunlit tunnel mouth in the Miyamasu-zaka hillside and the one-finger floor count.',
    'words': clean,
}
json.dump(t, open('assets/timing.json', 'w'), indent=1, ensure_ascii=False)
open('assets/timing.json', 'a').write('\n')
print('world and proof written')

# Proof sources from the 30 evidence records, mapped from the script's shot ids to the final scene ids.
SHOTMAP = {'hook-portal': 'hook-portal', 'hook-locator': 'hook-locator', 'stairs-gag': 'stairs-hint', 'hint-ground': 'stairs-hint',
           'map-omotesando': 'map', 'map-shibuya': 'map', 'map-valley': 'map', 'map-tip': 'map',
           'section-omotesando': 'section-wide', 'section-shibuya': 'section-wide', 'section-tunnel': 'section-run',
           'section-falls': 'section-run', 'section-air': 'section-portal', 'viaduct-cross': 'viaduct-cross',
           'third-floor': 'third-floor', 'building-three': 'building', 'building-floors': 'building',
           'platform-years': 'platform-years', 'platform-last': 'platform-last', 'station-east': 'station-map',
           'platform-air': 'platform-air', 'moved': 'moved', 'valley-end': 'valley-end'}
ev = json.load(open('../story/evidence.json'))['records']
MECH = {'c04', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10', 'c11', 'c12', 'c25', 'c30'}
src = []
for r in ev:
    shots = sorted({SHOTMAP[s] for s in r['shots'] if s in SHOTMAP} | ({'west-building'} if r['id'] == 'c29' else set())
                   | ({'station-now'} if r['id'] in ('c21', 'c23') else set()))
    src.append({'id': r['id'], 'claim': r['claim'], 'publisher': r['publisher'], 'url': r['url'], 'locator': r['locator'],
                'role': 'mechanism' if r['id'] in MECH else 'event', 'status': 'verified', 'passage': r['passage'],
                'checkedOn': r['checkedOn'], 'limits': r['limits'] or 'None noted.', 'shots': shots})
t = json.load(open('assets/timing.json'))
p = t['proof']
p['sources'] = src
t['title'] = 'The Subway on the Third Floor'
p['limits'] = ('The 1938 street, portal, open cut, viaduct, Toyoko store, Tamaden Building, cars, trams and the old platform '
               'are reconstructions learned from period photographs (none traced); tram colours are not asserted; the '
               'cross-section is a diagram (GSI shape rescaled through the reported 32.3 m and 14.7 m, vertical x20) with a '
               'schematic track and no printed track height; 32.3 m and 14.7 m are Norimono News figures for the station '
               'grounds (GSI reads about 1 m higher); the West Building growth is a compressed insert; present-day towers '
               'are generic masses; the stairs bubble is a joke, labelled Illustration; the cast are generic stick figures.')
p['take'] = ('input/narration.mp3 (Joel, ElevenLabs export 2026-12-23 15:00:42, sha256 '
             'f8327ac5c1913869e12ed696fbe11501f27b9d859520d29aa0ce804e916efbd6), 54.20 s, used unaltered; voice starts at frame 0.')
p['before'], p['test'], p['after'], p['reaction'] = 297, 544, 660, 690
json.dump(t, open('assets/timing.json', 'w'), indent=1, ensure_ascii=False)
open('assets/timing.json', 'a').write('\n')
print(len(src), 'proof sources;', sum(s['role'] == 'mechanism' for s in src), 'mechanism')
