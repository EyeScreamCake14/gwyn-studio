#!/usr/bin/env python3
"""Cartoon remake of story 1: write the 21-shot scene list, review windows and caption style into
assets/timing.json, and regenerate only the shot column of src/words.js (the word frames stay byte-identical).

The shot list follows the verified reference analysis (dissolves of 5-10 frames, one hard-cut burst, a camera
that keeps moving, close reaction shots). Run from the project root: python3 tools/remake_timing.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIMING = ROOT / 'assets' / 'timing.json'
WORDS = ROOT / 'src' / 'words.js'

# shot, cut, transition frames (0 = hard cut), camera, action, sound, verify
SHOTS = [
    ('hook-oner', 0, 0,
     'In-camera oner. 0-34 the frame-0 key with creep and drift; 34-66 eased dive along the water to the No. 7 gap; '
     '66-127 creep and slight truck with the train; 127-165 crane up and back to a high three-quarter wide (ease-out); '
     '165-198 creep; 200-231 glide down across the water to the onlooker on the shore road; 231-254 creep.',
     'Boat slides toward the gap; train crosses the No. 7 deck while the camera is close; the open bay and the '
     'shore at its reconstructed distance; onlooker puzzled at 242.',
     'Splash on frame 0, steam, whistle, swish on the dive, laps, clacks on the deck joint, gull wings.',
     'Frame 0 moving with a sound hit; train continuous 0-200; the shore stays readable in the wide.'),
    ('why-reverse', 255, 5,
     'Reverse from inland on the road: onlooker full figure in the lower third, the wall, train and gap beyond. '
     'Arc settles on "wall" (277), push creep 290-312.',
     'Puzzled on "Why"; head tilts to the wall; shrug and worry on "sea?"; sweat drop at 298; the boat reaches the gap.',
     'Rub on the shrug; wood knock as the boat touches the abutment.',
     'Dissolve settles; no eyes or mouth in the caption band.'),
    ('guess-shorter', 318, 0,
     'Medium on the onlooker, same axis brought closer, train on the wall behind; creep.',
     'Points at the wall with an ink index finger (count 1); ruler pictogram bubble pops in.',
     'Pop as the bubble appears.',
     'Hand evidence 318-342: finger on the live wall target.'),
    ('guess-cheaper', 342, 0,
     'MCU on the same axis; creep.',
     'Two fingers; coin bubble; smug squint, blink at 352.',
     'Pop as the bubble appears.',
     'Two fingers read at phone size; bubble clear of the face.'),
    ('guess-showoff', 372, 0,
     'Close-up on the same axis, face centre near 0.42 H; tilt down past the chin 388-400.',
     'Three fingers; little locomotive bubble with a sparkle; smug, then deadpan on "off?", blink, looks down.',
     'Pop as the bubble appears; soft swish on the tilt.',
     'No verdict on the guesses: no bubble is crossed out.'),
    ('map-shore-holders', 403, 8,
     'Map A: the locked north-up frame.',
     'Shoreline legends snap in at 407; the old shore glows on "shore." (proof before, 433); parcels stamp in on '
     '"Satsuma" and "Ministry" with their "approximate" tags.',
     'Click as legends snap; low soft impacts as the parcels stamp in.',
     'Proof frame 433 shows the glow; map labels clear of the caption band.'),
    ('shore-hard', 556, 5,
     '1872 shore road, onlooker MCU with the plateau and houses behind; lateral drift and creep.',
     'Looks left and right; worry on "hard"; sweat drop at 570; source tag in the upper band.',
     'Tiny plink with the sweat drop.',
     'Source tag readable for the whole shot.'),
    ('map-refused', 593, 5,
     'Map B1: the identical locked frame.',
     'Source card from the cut; the parcel pulses on "Ministry"; the inked gate swings shut on "refused" and slams at 675.',
     'Click on the card; clack as the gate slams; click as the bar drops.',
     'Gate stays on the map; source stays readable.'),
    ('defence-close', 727, 5,
     'Low-angle close-up on the onlooker from the water side, plateau trees behind; eased push then creep.',
     'Deadpan, eyepop on "national", shock on "defence.", blink, deadpan; the source card stays in the upper band.',
     'None (the voice carries it).',
     'Source card readable throughout; face clear of the caption band.'),
    ('map-offshore', 775, 5,
     'Map B2: the identical locked frame.',
     'Tamachi pin drops; the offshore line is drawn from "Tamachi" to the end of "Shinagawa,"; the 1872 station; '
     'the 2.7 km card after the line is whole; the line pulses on "line".',
     'Pencil while the line draws; click on the Shinagawa pin.',
     'The line is fully drawn before the number appears.'),
    ('train-crane', 899, 8,
     'From top-down and north-up (the map angle) crane down to water level beside the train on the wall in the '
     'sea; tracking alongside to 985.',
     'Train on the wall; the Inoue card snaps in on "pioneer"; no figure in frame.',
     'Swish on the crane; splash at the wall; clacks as bogies pass; steam.',
     'No portrait implied: no figure under the Inoue card.'),
    ('map-okuma', 991, 5,
     'Map C: the identical locked frame.',
     'The Inoue card stays; the line pulses on "route" and glows on "bold"; Okuma Shigenobu snaps in.',
     'Click as the Okuma card snaps.',
     'No portraits.'),
    ('locals-close', 1080, 8,
     '1872 waterline: onlooker MCU with beached boats below and two generic boatmen mending a net; drift and creep.',
     'Puzzled at the boats on "locals?"; a beached boat rocks at 1092; head turns to the wall.',
     'Wood knock and lap as the boat rocks.',
     'Boatmen are generic locals working, not petitioning.'),
    ('gap-trip', 1109, 5,
     'Water-level close of the No. 7 gap from the sea; push; in-camera trip through the gap behind the boat '
     '1153-1170; settle and creep on the land side.',
     'The boat is sculled in under the flat railed deck; the No. 7 label on "gaps,"; the residents card on "boats".',
     'Oar plunge, oar knock, hollow knock under the deck, lap as the boat emerges.',
     'Boat continuous 1109-1182; label readable before the trip; clearance from the piers.'),
    ('map-reclaim', 1182, 10,
     'Map D: the identical locked frame, time-lapse tag.',
     'Fill pushes the sea back from the 1880s shore toward today\'s coast (test 1199); tracks appear one by one; '
     'the embankment sinks to a dashed outline on "buried" (after 1277).',
     'Low whump as the fill starts; three small clacks for the tracks; heavy low impact as it sinks.',
     'Continuous 1182-1304; water stays east of today\'s coast; undated.'),
    ('dig-2019', 1304, 10,
     'Crane down from the glass towers to ground level; onlooker full figure at the trench edge with creep; eased '
     'push past his shoulder down into the trench, landing on "stone"; creep.',
     'April 2019 card; eyepop on "uncovered"; joy as the camera passes; a pebble trickles onto the stone at 1434.',
     'Click on the card; scrape behind the hoarding; stake tap; clink of the pebble.',
     'No No. 7 yet; no named finder.'),
    ('excavation-overhead', 1461, 8,
     'Overhead of the excavation: drift north along the wall, creep, eased push down onto No. 7 arriving on '
     '"bridge"; settles matched to the Agency and Minato photographs.',
     '2020 card 1461-1508; No. 7 label on "bridge"; a drip ripple in a puddle at 1560.',
     'Swish on the push; plink of the drip.',
     'Settled framing matches the reference photographs.'),
    ('barrier-planned', 1585, 5,
     'Onlooker MCU at the pit-edge barrier of the closed site, the dry No. 7 abutments below; lateral track and creep.',
     'Spring 2028 card on "planned"; hopeful smile, joy on "show", deadpan on "2028."; steps back at 1655.',
     'Click on the card; a step.',
     'Closed works only: nothing on display.'),
    ('gap-today', 1667, 6,
     'Exactly the frame-0 camera key, then a slow push round onto the gap\'s line.',
     'The onlooker walks into the dry gap along the boat\'s path; stops on "dry" (reaction 1712), looks down, '
     'deadpan; scuffs a pebble; blink; small shrug.',
     'Footsteps on contact frames; pebble clicks; the music thins to near silence.',
     'Figure and gap continuous 1667-1740.'),
    ('filled-ground', 1740, 5,
     'Ground level among the towers on filled land, no water in view: onlooker MCU, low camera; creep; slow tilt to '
     'his feet 1851-1870.',
     'Determined; turns toward where the sea was; small frown; smug half-smile on "land,"; eyepop looking down.',
     'Jacket rustle on the turn.',
     'No water in view; towers close the background.'),
    ('loop-end', 1873, 8,
     'The dry No. 7 from just behind the frame-0 key, creeping forward to land on it exactly at 2019.',
     'The onlooker stands in the gap where the boat floated, facing camera; smile on "it."',
     'Music cadences on the dominant at 2019.',
     'Frame 2019 camera equals frame 0: the replay loops dry to wet.'),
]

REVIEW = [
    {"start": 0, "end": 200, "continuous": True, "sightlines": ["train"],
     "note": "Hook: the train on the wall, crossing the No. 7 deck while the camera is close."},
    {"start": 1109, "end": 1182, "continuous": True, "sightlines": ["boat"],
     "note": "The frame-0 boat is sculled through the No. 7; the camera follows it through the gap."},
    {"start": 1182, "end": 1304, "continuous": True, "sightlines": ["line", "shore"],
     "note": "Decisive change: the 1880s sea fills to today's coast and the line is buried."},
    {"start": 318, "end": 342, "gesture": {"id": "guide", "kind": "point", "target": "wall", "active": [318, 342]},
     "note": "'Shorter?': the onlooker points at the wall line across the water with an ink index finger."},
    {"start": 342, "end": 372, "gesture": {"id": "guide", "kind": "pose"},
     "note": "'Cheaper?': two ink fingers raised beside the head."},
    {"start": 372, "end": 403, "gesture": {"id": "guide", "kind": "pose"},
     "note": "'Showing off?': three ink fingers raised beside the head."},
    {"start": 1667, "end": 1740, "continuous": True, "sightlines": ["gap"],
     "note": "Payoff: the dry gap at the frame-0 camera; the onlooker walks in."},
]


def main():
    t = json.loads(TIMING.read_text())
    scenes = []
    for shot, cut, n, camera, action, sound, verify in SHOTS:
        sc = {"shot": shot, "cut": cut, "transitionIn": "dissolve" if n else "cut"}
        if n:
            sc["transitionFrames"] = n
        sc.update({"camera": camera, "action": action, "sound": sound, "verify": verify})
        scenes.append(sc)
    t['scenes'] = scenes
    t['review'] = REVIEW
    t['captionStyle'] = {"font": "Montserrat 800", "size": 38, "fill": "#ffffff", "stroke": "#000000",
                         "strokeWidth": 5.5, "halo": 0, "x": 270, "y": 650, "maxWidth": 320,
                         "shadowX": 1.5, "shadowY": 1.5}
    TIMING.write_text(json.dumps(t, indent=1, ensure_ascii=False) + '\n')

    # Words: keep every frame, rewrite only the shot column by the new cuts.
    src = WORDS.read_text()
    head, body = src.split('export default ', 1)
    words = json.loads(body.strip().rstrip(';'))
    cuts = [(sc['cut'], sc['shot']) for sc in scenes]
    for w in words:
        w[3] = [s for c, s in cuts if c <= w[1]][-1]
    WORDS.write_text(head + 'export default ' + json.dumps(words, ensure_ascii=False, separators=(', ', ': ')) + '\n')
    print(len(scenes), 'scenes;', len(words), 'words reassigned')


if __name__ == '__main__':
    sys.exit(main())
