"""Write story/shots.json: the single timecoded plan for picture, words, sound and checks.
Cuts sit a few frames before the first word of each line (onsets from story/word-times.json)."""
import json
S = []
def shot(shot, cut, action, camera, sound, verify, transitionIn='cut', captionY=None):
    d = {'shot': shot, 'cut': cut, 'transitionIn': transitionIn, 'action': action, 'camera': camera, 'sound': sound, 'verify': verify}
    if captionY is not None: d['captionY'] = captionY
    S.append(d)

shot('rush-hour', 0,
 'Morning rush hour on a modern island platform (illustrative, unnamed station). A crowd of commuters strides along and across a yellow dotted strip that runs parallel to the platform edge, 80–100 cm back, with the single inner-line bar on the platform side. Nobody looks down. A Natural Earth locator marks Japan as the word lands.',
 'Starts high and wide along the platform under the canopy, city beyond; cranes down to shoe height beside the strip by frame 120 and holds low while feet cross. Commuters passing the lens may fill the frame edges for a moment: intentional, nobody looks down.',
 'Platform ambience and footsteps from frame 0; a distant departure melody; footstep hits matched to planted feet near the lens.',
 'Japan locator legible by frame 70 and clear of the caption; feet visibly land on and lift off the strip; the strip reads yellow with dots at phone size.', captionY=800)
shot('cane-stop', 238,
 'The traveller (navy coat, black hair, white cane in his left hand) walks a line-block path toward the edge. At "finds" the cane tip touches the dot strip; at "stops" his foot lands on the dots and he stops, a step back from the edge. A silver commuter train roars in behind him from the right and brakes to a stop; he does not move.',
 'Side view at hip height from the platform, edge and track in frame; gentle push in as he stops; holds steady while the train enters.',
 'Cane tap at the contact frame (about 268); footstep on dots at 343; train rumble rising from 405, brake squeal tail; the platform melody stops.',
 'Cane tip touches the strip within 2 frames of the tap; the foot is on the dots, not past them; the train never crosses the platform and its body stays behind him.', captionY=160)
shot('language', 505,
 'Close on the floor where a line-block path meets a dot block. A cane tip and a shoe demonstrate: dots light up with the label STOP · TAKE CARE, then the bars of the line blocks light up in sequence with an arrow and GO THIS WAY.',
 'Low macro, 30 cm above the tiles, sliding from the dot block back along the line path at "Lines".',
 'Two soft marimba notes for dots, a rising three-note figure for lines; cane taps on contact.',
 'Dots and bars are physically raised and correctly shaped (25 dots, 4 bars); labels appear on the words and stay off the caption.', captionY=200)
shot('name', 684,
 'The same tiles from above. Ink label 点字ブロック with "tenji burokku" and "tenji = braille". Then six-dot braille cells spelling STOP (s, t, o, p) appear beside the tile; the tile\'s uniform grid gets a ≠: the blocks carry no letters.',
 'Top-down, slow rotation and settle.',
 'Paper-tap ticks as each braille cell appears; a soft "no" thud on the ≠.',
 'Japanese text renders (CJK font) and braille cells are correct for s, t, o, p.', captionY=820)
shot('question', 838,
 'Back on the platform: the yellow strip runs away into the distance under the canopy as the crowd thins; an ink question mark rises over it. The colour drains toward the 1960s.',
 'Very low dolly along the strip toward the vanishing point.',
 'Music lifts to a questioning phrase; ambience ducks.',
 'The strip leads the eye to the question mark; no world edge at the end of the platform (city closes the view).', captionY=260)
shot('road', 924,
 '1960s Japanese road: worn asphalt, zebra crossing, wooden two-storey shophouses with grey tiled roofs, utility poles and wires, a period car passing, hills beyond. The pavement has no tactile blocks.',
 'Low along the kerb at the crossing, a slow lateral move.',
 'Period street ambience, a 1960s engine passing at 960.',
 'Reads as a road, not a platform; no tactile blocks anywhere in 1960s shots before 1967.', transitionIn='dissolve', captionY=250)
shot('meet-miyake', 1000,
 'Seiichi Miyake (stick figure, not a likeness: brown suit, short black hair, briefcase) walks along the 1960s pavement and turns to camera. Name label. At "Okayama" a Natural Earth Japan locator pins Okayama on the Sanyo coast between Osaka and Hiroshima.',
 'Tracking with him at chest height, then settling on a medium shot.',
 'Footsteps, a light new theme phrase.',
 'Okayama pin at the right place (about 34.66 N, 133.92 E) by frame 1110; the name label reads clearly.', captionY=820)
shot('near-miss', 1122,
 'A 1960s crossing (location unstated). A blind pedestrian with a white cane steps off the kerb; a period car speeds past just in front of him; he freezes. Date tag 1960s. Illustrative staging; Miyake is revealed on the far pavement in the next shot.',
 'Long lens from the far kerb, holding steady through the pass (slight drift only).',
 'Engine swell, horn at 1196, whoosh past at 1205, then silence.',
 'The car passes in front of the pedestrian and never touches him; no impact is implied.', captionY=180)
shot('shaken', 1262,
 'Close on Miyake: shock turning to worry.',
 'Close, slight push in.',
 'Low heartbeat-like pulse.',
 'Face stays clear of the caption.', captionY=800)
shot('friend', 1294,
 "A 1960s room. Hideyuki Iwahashi (stick figure, glasses, green jacket, not a likeness) holds a book close to his face; an inset shows the page blurring. Miyake sits with him. Name label. Iwahashi is losing his sight, not shown fully blind.",
 'Medium two-shot at seated eye level, slow drift.',
 'Room tone, a page turn at 1350, a tender piano figure.',
 'The blur reads as failing sight; the name label is legible.', captionY=820)
shot('workshop', 1435,
 "Miyake's home workshop (illustrative). Saburo, the younger brother (grey work jacket), and Miyake make a grey concrete slab; 49 domes rise in a 7 × 7 grid as the words land. A shoe tests a slab on the floor. At \"paid\" Miyake pays from his own wallet.",
 'Medium wide, then down to the slab top at "forty-nine", low to the floor slab at "feet", back to Miyake at "paid".',
 'Trowel scrape, 49 soft ticks accelerating, shoe on concrete, coins.',
 'Exactly 7 × 7 = 49 domes on a grey slab; never yellow; name label for Saburo.', captionY=200)
shot('okayama-map', 1704,
 'A map card (OpenStreetMap, present-day roads, north up) zooms from JR Okayama Station to the Haraojima crossing on the old National Route 2 (now Route 250), about 3 km east-north-east, with the Okayama School for the Blind about 0.5 km away. Date tag 18 March 1967.',
 'Screen-space map card over a dimmed 1967 crossing; zoom in, card dissolves into the crossing.',
 'Map paper slide, pin drop at 1760.',
 'Positions match OSM (station 34.6654 N 133.9178 E; crossing 34.6692 N 133.9520 E); credit visible.', captionY=150)
shot('first-crossing', 1793,
 'The 1967 crossing on a busy national highway, hills beyond. The brothers lay grey 49-dome blocks along the pavement to the kerb; a counter climbs to 230. Pupils from the school for the blind (black 1960s school uniforms and peaked caps; one with a cane, one guided) follow the blocks to the crossing. No school building is shown.',
 'High view down the pavement while the row of blocks grows (time-lapse), then low beside the blocks as the pupils arrive.',
 'Traffic, block thuds as they are set, a warm swell when the pupils cross.',
 'Blocks are grey and dotted; the counter reaches 230 on the word; pupils follow the line of blocks.', captionY=200)
shot('silence', 2008,
 'The workshop at dusk. Unsold grey blocks stacked high; a wall calendar flips 1967 to 1970 and stops; Miyake shakes an empty round money tin, open side up.',
 'Static wide, slow creep toward Miyake.',
 'All music stops on "silence"; only a clock tick and the calendar flips; the tin rattles empty.',
 'The music drop is audible; the calendar years read in order.', captionY=820)
shot('osaka-map', 2168,
 'Japan map card: the pin moves from Okayama to Osaka and names Abikochō Station (JNR Hanwa Line). Behind it, a 1970 platform in an archival sepia grade; school staff hand a petition to a railway official.',
 'Map card full, then shrinks to the top corner over the platform.',
 'Map slide, a stamp sound on "petitioned".',
 'Osaka pin at about 34.60 N 135.51 E; not Abiko in Chiba; colour of the 1970 blocks is not asserted (sepia).', captionY=820)
shot('osaka-platform', 2310,
 'The 1970 Abikochō platform (reconstruction, sepia): workers lay a line of blocks along the platform beside the school staff. Label: reportedly JNR\'s first station.',
 'Low along the platform as the blocks go down.',
 'Block thuds, an old train horn far off.',
 'The word "reportedly" is on screen with the claim.', captionY=200)
shot('yellow', 2456,
 'Tile close-up: the grey 7 × 7 block turns into a yellow 6 × 6 block (c.1970). Then the frame blurs as for partial sight: the yellow still stands out while grey disappears into the pavement.',
 'Top-down, gentle push; the 1967 grey block sits above the c.1970 yellow block, stacked for the portrait frame.',
 'Colour bloom chime on "yellow"; muffled filter during the blur.',
 'Dome counts 49 then 36; the blur test reads: yellow visible, grey lost.', captionY=780)
shot('spread', 2570,
 '3D Natural Earth relief of Japan. A yellow dotted path grows from Okayama to Osaka, then to Tokyo; small platform marks appear along the rail corridor; then yellow dots spread across the country. Illustrative, not a survey.',
 'High oblique over western Japan, flying north-east to frame Tokyo, then pulling back to the whole country.',
 'Building marimba arpeggio; pin pops on Tokyo.',
 'Tokyo pin on "Tokyo"; north up; land and sea fill the frame with no edge.', captionY=860)
shot('miyake-dies', 2743,
 "The empty workshop in soft light: Miyake's jacket on the chair, one grey block on the bench. Label 1982. Then a 2001 standards document (JIS T 9251) slides onto the bench beside the block. Ends on the empty chair.",
 'Slow push toward the chair, rack to the document, back to the chair.',
 'Sparse piano, paper slide at 2815, a long held note.',
 'Year labels 1982 and 2001 match the narration; tone stays quiet.', captionY=820)
shot('falls', 2946,
 'The modern platform edge seen from above: the drop to the track bed. Label: 2021 government report · about 75 falls a year. Nobody is shown falling.',
 'High angle looking down over the edge, slow crane along it.',
 'Low drone, distant train hum.',
 'The statistic is attributed (2021 report) and reads as "about 75 a year".', captionY=820)
shot('ridge', 3155,
 'Close on the platform-edge tile: TRACK SIDE toward the edge, PLATFORM SIDE inward. On "one extra ridge" the single inner bar glows.',
 'Low oblique close-up, slight lateral move.',
 'A clear chime on the ridge.',
 'One bar only, on the platform side, about 9 cm inside the last row of dots.', captionY=330)
shot('coverage', 3289,
 'A modern station concourse: yellow line paths lead from the entrance through the ticket gates to the stairs, with dot blocks at the stair heads. Label: about 95% of busier stations · 2019.',
 'High crane over the concourse, slow descent.',
 'Station chimes, crowd murmur.',
 'Layout follows guidance (lines to boarding routes, dots at stairs); the figure is "about 95%" with "2019".', captionY=820)
shot('world', 3425,
 'A 3D Natural Earth world map. Japan glows yellow on "began in Japan"; then sample tiles rise on the UK (red blister paving at a controlled crossing), the USA (yellow truncated domes) and South Korea (yellow dot blocks). A comparison row of the three tiles fills in at the bottom as each appears, so the shot ends on all three side by side. An Arctic ice cap covers the pole.',
 'Starts close on Japan, centred, and pulls back west to frame the three countries.',
 'Three pops for the three samples, a widening chord.',
 'Variants differ in shape and colour (not identical copies); labels name the countries.', captionY=860)
shot('monument', 3618,
 'Present day at the Haraojima crossing in Okayama: a wide road lined with modern buildings, signals and yellow blocks, and the 2010 stone (reconstruction) inscribed 点字ブロック発祥の地 and ここから世界へ ここから未来へ (polished granite, incised lettering), with an early block set in the ground before it.',
 'Slow arc around the stone to read the inscription.',
 'Present-day traffic, crossing signal chirp, a warm full theme statement.',
 'Japanese text is correct and legible; small locator says Okayama.', captionY=200)
shot('return', 3824,
 'Rush hour again, the same low framing as the opening: the crowd still steps over the strip without looking.',
 'Matches the opening low position beside the strip; the traveller already stands on the dots in frame.',
 'The opening ambience returns.',
 'Same landmark, scale and framing as frames 120–240.', transitionIn='dissolve', captionY=860)
shot('return-ridge', 3913,
 'Close on the traveller: his shoe rests on the dots; his cane tip rests on the dots beside his right shoe (they glow on "Dots say stop"); his cane sweeps back and finds the single ridge (it glows on "One ridge"): this side is safe.',
 'Low close on the feet and cane tip, then a slight tilt toward the ridge.',
 'Cane taps on each contact; a soft chime for each glow.',
 'Cane tip on the dots, then on the bar; shoe stays on the dots.', captionY=200)
shot('return-message', 4055,
 'He takes one step back behind the ridge, onto the safe side, then stands still as the crowd streams past on the platform side. Three small ink memories rise from the strip on their words: a car and a cane (near-miss), two brothers, a friend with a book. The train stands at the platform behind him.',
 'Medium shot, slow push in.',
 'Crowd murmur fades under the theme; the stopped train idles; a soft blip on each memory.',
 'Each memory appears on its word; his figure stays clear of the crowd; the memory trail never crosses his head.', captionY=850)
shot('doors-open', 4311,
 'The train has stopped. He waits behind the ridge, a step back from the edge. On "The doors open" the doors slide open in front of him from 4418 and light spills out. Hold.',
 'Three-quarter view from the platform so the door in front of him is in frame, holding still.',
 'Door chime at 4412, pneumatic hiss as the doors open at 4418, final chord from 4433.',
 'Doors open on the word and he is still behind the strip; the final frame holds for at least 20 frames.', captionY=160)

review = [
 {'start': 0, 'end': 238, 'continuous': True, 'reason': 'Opening crane from wide to shoe height is one move', 'sightlines': ['strip']},
 {'start': 230, 'end': 250, 'reason': 'Cut into the traveller'},
 {'start': 250, 'end': 360, 'reason': 'Cane contact and stopping foot', 'sightlines': ['traveller']},
 {'start': 400, 'end': 505, 'reason': 'Train arrival behind the traveller', 'sightlines': ['traveller']},
 {'start': 560, 'end': 690, 'reason': 'Dot and line demonstrations'},
 {'start': 1150, 'end': 1201, 'continuous': True, 'reason': 'Near-miss approach: pedestrian steps out before the car', 'sightlines': ['pedestrian']},
 {'start': 1201, 'end': 1210, 'continuous': True, 'reason': 'Car passes in front of the pedestrian on purpose (no contact); sightline intentionally blocked'},
 {'start': 1210, 'end': 1262, 'continuous': True, 'reason': 'Near-miss recoil: pedestrian steps back', 'sightlines': ['pedestrian']},
 {'start': 1540, 'end': 1640, 'reason': '49 domes appear and the shoe test'},
 {'start': 1780, 'end': 1810, 'reason': 'Map card dissolves into the crossing'},
 {'start': 1915, 'end': 2008, 'reason': 'Pupils follow the blocks', 'sightlines': ['pupil']},
 {'start': 2440, 'end': 2570, 'reason': 'Grey to yellow and the blur test'},
 {'start': 3220, 'end': 3289, 'reason': 'The ridge highlight'},
 {'start': 3913, 'end': 4055, 'reason': 'Cane finds dots, then the ridge', 'sightlines': ['cane']},
 {'start': 4400, 'end': 4453, 'reason': 'Doors open and final hold', 'sightlines': ['traveller']},
]
plan = {
 'title': 'The Yellow Bumps Under Your Feet',
 'fps': 30,
 'durationInFrames': 4453,
 # planned camera changes inside a shot (workshop setups, first-crossing to the pupils, Miyake's slab close-up and back)
 'internalCuts': [1540, 1615, 1660, 1915, 2806, 2909],
 'throughline': 'A yellow strip that rush-hour crowds walk over without looking turns out to be a message, invented by an Okayama businessman for people who read the ground.',
 'continuity': 'The traveller (illustrative): short black hair, navy coat, white cane always in his left hand (screen right when he faces us), walks toward the edge from the platform side. The modern platform: an island platform under a long canopy in morning light, grey large-tile floor, edge coping, the yellow dot strip 80–100 cm from the edge with one inner-line bar on the platform side, silver train with a blue stripe, city skyline beyond. Seiichi Miyake: brown suit, short black hair. Saburo Miyake: younger, grey work jacket. Hideyuki Iwahashi: glasses, green jacket. All three are ordinary stick figures, not likenesses. 1960s scenes: worn asphalt, wooden shophouses with grey tiled roofs, utility poles, hills beyond; blocks before 1970 are grey with 7 × 7 domes. 1970 Osaka is shown in a sepia archival grade so block colour is not asserted; from the "yellow" shot on, blocks are yellow (6 × 6 for c.1970, 5 × 5 modern). Maps: Natural Earth for Japan and the world, OpenStreetMap for Okayama, north up. Every surface uses CC0 photo textures at true scale; no edge of the world is ever in view (city rings, hills, ceilings and walls close every view).',
 'captions': True,
 'scenes': S,
 'review': review,
}
json.dump(plan, open('story/shots.json', 'w'), indent=1, ensure_ascii=False)
print(len(S), 'shots')
