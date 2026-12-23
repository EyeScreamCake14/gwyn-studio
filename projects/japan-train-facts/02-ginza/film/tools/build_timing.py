#!/usr/bin/env python3
"""Story 2 · The Subway on the Third Floor: write assets/timing.json scenes, review windows, world record and
caption style, src/words.js and assets/word-times.json from the approved take.

Word times: input/words.json (local faster-whisper small.en alignment of input/narration.mp3, decoded with
ffmpeg, plus a second pass over the last 3.7 s for the final words). Caption text always comes from the clean
story lines, never from the ASR. The voice starts on frame 0 (no silent opening: the reference lesson), and the
film ends 12 frames (0.4 s) after the last word. Run from the film folder: python3 tools/build_timing.py
"""
import json, re, difflib
FPS = 30
VO_AT = 0
TAIL = 12
story = json.load(open('../story/story.json'))
words = json.load(open('input/words.json'))
clean = []
for sc in story['scenes']:
    clean += sc['line'].split()
norm = lambda w: re.sub(r"[^a-z0-9]", '', w.lower())
A, B = [norm(w) for w in clean], [norm(w['w']) for w in words]
times = [None] * len(clean)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
    if tag == 'equal':
        for k in range(i2 - i1): times[i1 + k] = (words[j1 + k]['s'], words[j1 + k]['e'])
    else:
        s0, e0, n = words[j1]['s'], words[j2 - 1]['e'], i2 - i1
        for k in range(n): times[i1 + k] = (s0 + (e0 - s0) * k / n, s0 + (e0 - s0) * (k + 1) / n)
assert all(times) and len(clean) == 162
fr = lambda s: round(s * FPS) + VO_AT
WF = [[w, fr(s), fr(e)] for w, (s, e) in zip(clean, times)]
DUR = WF[-1][2] + TAIL

# shot, cut, transition frames (0 = hard cut, 'c' = in-camera continuation), camera, action, sound, verify, captionY
SHOTS = [
    ('hook-portal', 0, 0,
     'Oner. Frame 0 already moving: low behind the onlooker on lower Miyamasu-zaka, looking east up the slope at the '
     'box portal; slow push. 17-35 eased push toward the car as it bursts out ("subway train"). 36-60 the car passes '
     'overhead on the girders (a foreground wipe) and the camera swings west with it, craning up; settles on the '
     'line running over the street, through the Toyoko store and over the tracks to the Tamaden Building by "third floor".',
     'Car bursts out of the portal into sunlight on frame 0; the onlooker tilts his head up and turns to follow it; '
     'counts the Tamaden floors 1-2-3 with one finger on "third floor?".',
     'Rumble and rail clack from frame 0; portal boom; girder boom overhead; ticks on each counted floor.',
     'Frame 0 moving with sound; car continuous through the swing; no 1938 anachronism in view.', None),
    ('hook-locator', 90, 6,
     'Lower and closer: the onlooker in the street under the viaduct, the car crossing overhead toward the station; creep.',
     'Card "Shibuya, Tokyo · December 1938" stamps in on "Shibuya" with the small north-up locator inset (one dot).',
     'Girder boom; stamp thud on the card.',
     'Card readable at least 1.5 s; inset tag present.', None),
    ('stairs-hint', 163, 5,
     'MCU of the onlooker (head about 0.25 H); on "Hint" an eased pull back and tilt down to his feet on the slope '
     '(lands on "ground."); then a fast crane straight up out of the street (whoosh) into the map dissolve.',
     'Scratches head; thought bubble on "stairs" with the little cream-and-green car hopping up steps; eyebrow; shrug. '
     'Bubble bursts on "Hint"; looks down on "ground", shoe skids on the slope.',
     'Tok as the bubble pops in; clunk per step; pip as it bursts; scuff on the skid; whoosh on the crane.',
     'Face clear of the caption band; nothing confirms or rules out the stairs joke.', None),
    ('map', 264, 8,
     'Real north-up map, Omotesando to Shibuya (OSM over a GSI elevation tint and hillshade): framed on the Omotesando '
     'end; eased pan down-left with the line on "Shibuya?"; push toward the valley on "valley"; on "tip" the map tips '
     'about its east-west axis and the camera swings to look north; the map goes edge-on (the hidden switch).',
     'Omotesando pin on "Omotesando" (1938 name tag); warm band brightens on "high ground"; the tiny onlooker turns and '
     'peers; Shibuya pin on "Shibuya?"; line draws, dashed under Aoyama-dori; valley glows on "valley"; schematic '
     'rivers on "rivers"; he slides down to the Shibuya pin; plants hands and pushes on "tip".',
     'Thunk per pin; pencil scratch as the line draws; trickle on the rivers; slide and bump; paper creak and thump on the tip.',
     'Labels beside their own dots; nothing in the bottom quarter; attribution tag present.', None),
    ('section-wide', 503, 'c',
     'Side view looking north, Shibuya left, Omotesando right, vertical scale x20 with a sea-level datum; eased push '
     'toward the Omotesando plateau for "32.3", then a truck left to the Shibuya end and a widen on "14.7" so both '
     'tapes read together.',
     'Onlooker on the plateau drops a tape from the surface to sea level on "32.3"; the Shibuya dot lights and a '
     'shorter tape clacks home on "14.7"; he leans over the plateau edge and peers down the drop.',
     'Tape zip and clack; second zip and clack.',
     'Tapes end on the drawn surface; tags in the upper 70%; no printed difference or track height.', None),
    ('section-run', 695, 5,
     'Closer on the plateau near Omotesando; the ground cuts away to the tunnel on "tunnel\'s"; on "Head" the camera '
     'trucks left with the car at the same locked scale; the ground line drops down the slope on "falls away".',
     'Tunnel tube with the 1938 car (headlight on); bracket "tunnel: about 8 m down"; he stamps on "down" and the car '
     'rocks; the car rolls left; he walks, then skids down the slope on his heels; the wedge between track and ground opens.',
     'Thud on the stamp; joint clicks as the car rolls; scrape on the skid.',
     'Track a plain schematic line with no gradient read either way.', None),
    ('section-portal', 892, 0,
     'Hard cut closer on the portal in the section as the car comes out; small push; tilt up for the double take.',
     'Car bursts from the portal into blue sky on "pops"; tag "tunnel ends"; he glances ahead, then double-takes up.',
     'Puff of air; rail clack.',
     'Car continuous across the cut direction (right to left).', None),
    ('viaduct-cross', 950, 8,
     'Painted 1938 again, from the frame-0 side but lower and closer: the car rumbles right to left along steel girders '
     'on steel bents over the street (label "today\'s Meiji-dori") and the government-railway tracks (label '
     '"Yamanote Line"); slow truck with it.',
     'Tram silhouette below on "Meiji-dori"; a neutral period train passes under on "Yamanote"; the onlooker ducks.',
     'Rumble; boom overhead; tram bell; period-train whistle far off.',
     'No JNR marking; no Tamagawa car; Toyoko store unlabelled in the background.', None),
    ('third-floor', 1037, 5,
     'Medium-wide on the Tamaden Building east face at 3rd-floor height; the car rolls onto the covered deck and stops '
     'with its front inside; slight push.',
     'Brake squeal as it stops on "floor."; arrow "platform about 12 m above the street"; onlooker counts floors 1-2-3 '
     'on "third floor" and nods.',
     'Brake squeal; ticks on the count.',
     'Track continues west out of frame (no blank end wall).', None),
    ('building', 1094, 0,
     'Cutaway of the 4-storey Tamaden Building, front wall slides off; slow tilt up floor by floor with each line.',
     'Arm sweep on "three railways"; 1F tram silhouette slides in on "trams"; 2F "Tamagawa Line · from 1939" on '
     '"another line"; 3F the cream-and-green car on "subway"; his finger climbs floor by floor.',
     'Scrape as the wall slides; tram bell; rumble; rumble.',
     'Floor tags 1F 2F 3F; corner tag "Reconstruction".', None),
    ('platform-years', 1263, 10,
     'Old 3rd-floor station (reconstruction): two side platforms, two tracks, steel trusses; the camera drifts along '
     'the platform.',
     'Cream-and-green car arrives on "pulled in"; flip counter from 1938 starts rolling in the upper third; crowds blur.',
     'Brake squeal; flip ticks.',
     'Details generic inside "Reconstruction".', None),
    ('west-building', 1301, 0,
     'Exterior insert: the 4-storey block grows into the tall pale West Building (tag "from 1954"); creep.',
     'Counter keeps rolling over the insert.',
     'Flip ticks; a soft swell.',
     'No 1938 shot shows the tall building.', None),
    ('platform-last', 1341, 0,
     'Back on the platform, now 2019: lemon-yellow 1000 series; camera holds with a creep.',
     'Counter lands with a clunk on "December": "27 December 2019 · last day of service"; the last train pulls out; '
     'lights switch off bank by bank; the onlooker waves.',
     'Clunk; departure; click, click.',
     'Card held at least 1.5 s; no passengers or service after the switch-off.', None),
    ('station-map', 1410, 8,
     'Close real north-up map of Shibuya station (OSM, "today\'s streets"); slow push.',
     'Old-station dot slides east on "east" with bracket "about 130 m east · Railway Gazette"; corner tag "new station '
     'from 3 January 2020"; road label and the dot lands over Meiji-dori on "Meiji-dori".',
     'Slide; thunk.',
     'Tag held at least 1.5 s.', None),
    ('station-now', 1499, 6,
     'Present-day 3D: the new station on its viaduct over Meiji-dori; crane round the M roof.',
     'White M-profile ribs pop up one by one.',
     'Pop per rib.',
     'No pedestrian deck over the roof.', None),
    ('platform-air', 1526, 5,
     'Inside the new station: island platform under white ribs; the camera tilts past the onlooker at the railing down '
     'to Meiji-dori traffic far below on "air".',
     'A lemon-yellow 1000 series glides in; the onlooker looks down over the railing.',
     'Door slide; air-brake hiss below.',
     'Corner tag fades here (held 1.5 s from "east").', None),
    ('moved', 1566, 0,
     'Reverse: behind the onlooker at the platform end looking west over the tracks; creep.',
     'He glances west; a dotted outline of the old station flickers in the air, tagged "old station, 1938–2019"; shrug.',
     'Soft flicker; rustle on the shrug.',
     'Outline empty: no lights, trains or passengers.', None),
    ('valley-end', 1599, 5,
     'Behind the onlooker at the east end of the new platform, looking east along the viaduct to the tunnel mouth in '
     'the Miyamasu-zaka hillside; slow push; ends 12 frames after "didn\'t".',
     'He turns east and looks up at the hill; a thin chalk line in the GSI terrain shape traces the slope (no numbers).',
     'Music cadences into the loop.',
     'Viaduct not drawn climbing; the loop lands on frame 0 at the same tunnel mouth.', None),
]
cuts = [s[1] for s in SHOTS]
assert cuts == sorted(cuts) and all(b - a >= 15 for a, b in zip(cuts, cuts[1:]))
scenes = []
for shot, cut, n, camera, action, sound, verify, capY in SHOTS:
    sc = {'shot': shot, 'cut': cut}
    if n == 'c':
        sc['transitionIn'] = 'cut'  # in-camera continuation: the shot factory carries the move across the cut
    else:
        sc['transitionIn'] = 'dissolve' if n else 'cut'
        if n: sc['transitionFrames'] = n
    if capY: sc['captionY'] = capY
    sc.update({'camera': camera, 'action': action, 'sound': sound, 'verify': verify})
    scenes.append(sc)
owner = lambda f: [s[0] for s in SHOTS if s[1] <= f][-1]
for w in WF: w.append(owner(w[1]))

t = json.load(open('assets/timing.json'))
t['durationInFrames'] = DUR
t['scenes'] = scenes
t['captionStyle'] = {'font': 'Montserrat 800', 'size': 38, 'fill': '#ffffff', 'stroke': '#000000', 'strokeWidth': 5.5,
                     'halo': 0, 'x': 270, 'y': 650, 'maxWidth': 320, 'shadowX': 1.5, 'shadowY': 1.5}
t['editOnsets'] = True
t['vignette'] = False
t['review'] = [
    {'start': 0, 'end': 90, 'continuous': True, 'sightlines': ['car'], 'note': 'Hook oner: the car leaves the portal and is followed across the swing.'},
    {'start': 503, 'end': 690, 'continuous': True, 'sightlines': ['tapes'], 'note': 'Both tapes on one locked scale; they end on the drawn surface.'},
    {'start': 787, 'end': 892, 'continuous': True, 'sightlines': ['car'], 'note': 'The car rolls left in the tunnel and the ground falls away.'},
    {'start': 0, 'end': 90, 'gesture': {'id': 'guide', 'kind': 'pose'}, 'note': 'Hook: one finger counts the Tamaden floors 1-2-3.'},
    {'start': 1037, 'end': 1094, 'gesture': {'id': 'guide', 'kind': 'pose'}, 'note': 'Callback count 1-2-3 on "third floor".'},
    {'start': 1150, 'end': 1260, 'gesture': {'id': 'guide', 'kind': 'point', 'target': 'floor', 'active': [1150, 1260]},
     'note': 'His finger climbs floor by floor and ends pointing at 3F.'},
    {'start': 1599, 'end': DUR, 'continuous': True, 'sightlines': ['portal'], 'note': 'Payoff: the tunnel mouth in the hillside, loop to frame 0.'},
]
json.dump(t, open('assets/timing.json', 'w'), indent=1, ensure_ascii=False)
open('assets/timing.json', 'a').write('\n')
open('src/words.js', 'w').write('// Generated by tools/build_timing.py from the approved take. [word, startFrame, endFrame, shot]\nexport default '
                                + json.dumps(WF, ensure_ascii=False, separators=(', ', ': ')) + '\n')
json.dump([{'word': w, 'start': round(s, 3), 'end': round(e, 3), 'shot': WF[i][3]} for i, (w, (s, e)) in enumerate(zip(clean, times))],
          open('assets/word-times.json', 'w'), indent=0, ensure_ascii=False)
print(len(scenes), 'scenes; duration', DUR, 'frames (', DUR / FPS, 's ); words', len(WF))
