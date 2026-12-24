// Ricks · every number that defines the look. 1 world unit = 1 head width (H).
// Proportions, lens and light were measured from the video in the Ricks Clips study. The colours, the set, the cast and the
// props are Ricks's own. Sizes are fractions of H, so they survive a lens change.

export const PALETTE = {
  ink: '#2a1c1a', limb: '#3a2822', rim: '#fffdf0',
  skin: '#fff7f3', skinShade: '#ecdcdf',
  // The Captain's side is plum, the Warden's is marigold. They differ in lightness as well as hue.
  plumLit: '#a56bbb', plum: '#87459d', plumShade: '#5a2b70',
  plumCoatLit: '#7c5996', plumCoat: '#5d3979', plumCoatShade: '#3f2557',
  amberLit: '#ffcf5e', amber: '#f3ae2f', amberShade: '#ba781d',
  amberCoatLit: '#dda04a', amberCoat: '#bd7d25', amberCoatShade: '#845312',
  navy: '#34436a', navyLit: '#54669a', navyShade: '#212b48', cream: '#fbf0d9', creamShade: '#d9c3a8',
  gold: '#d8a22f', goldLit: '#f3cf62', goldShade: '#9a6d1c',
  silver: '#bac2cd', silverLit: '#e9eef6', silverShade: '#8791a4',
  tunic: '#e6dccb', tunicLit: '#fbf5e8', tunicShade: '#b3a4a4', apron: '#4d6b93', apronLit: '#6f90bb', apronShade: '#324868',
  paver: ['#b9c0cd', '#aeb7c6', '#c3c8d1', '#b3bac9'], grout: '#8790a6', groutEdge: '#4b5069',
  wall: '#8f97ad', wallLine: '#4e536b', cap: '#c6cbd7', capTop: '#dde1e8',
  wood: '#c08a55', woodLit: '#e0b27a', woodShade: '#83552f', clay: '#c96f4b', clayLit: '#eb9c74', clayShade: '#87412d',
  bark: '#99642d', barkLine: '#5d3a18',
  shaft: '#b98634', pole: '#3f4a63',
  sky: [[0, '#45b4c4'], [0.12, '#74c8cd'], [0.21, '#aedcd2'], [0.31, '#f0e2c2'], [0.4, '#f7d4ae']], // top to horizon, before the vignette
  cloudLit: '#fff4e4', cloud: '#e6c9cf',
  foliage: ['#8ab58a', '#97bd8c', '#7fae91', '#a3c18a'], field: '#c2c39c', grass: '#93b87d', water: '#8fc4c8',
}

export const CAMERA = { pos: [0, 4.13, 7.86], pitch: 12.9, fov: 62.9 } // vertical fov; 35 mm equivalent on the short side
// Shots work between zoom 1.0 and about 1.4.

// Two lights on purpose. `paint` is the drawn light on forms. `sun` only throws shadows and sets the white rim side.
export const LIGHT = {
  paint: [-0.62, 0.55, 0.56],
  sun: { shadowAzimuth: 46.6, elevation: 48 }, // shadows fall right and TOWARD the camera, so the sun is behind-left
  shadowTint: ['#b9c0cd', '#7b8099'], // lit and shaded samples of one paver; their ratio is the multiply colour
  shadowMap: 2048, shadowRadius: 2.2, contact: 0.34,
}
export const LINE = {
  figure: 0.03, // drawn contour
  heavy: [0.027, 0.03], // extra ink pushed right and down behind the figure
  rim: [0.026, 0.012], // white band that replaces the ink on the sun side
  arm: 0.076, leg: 0.064,
  prop: 1.7, crease: 1.5, // px at 720 wide: props carry a much finer line than figures
}
// The far world is blurred as one plate. Everything on the bridge is sharp. sigma is a fraction of frame width.
// The vignette is Clyde's own and lives in assets/timing.json.
export const LENS = { farSigma: 2.0 / 720 }

export const RIG = {
  head: { w: 1, h: 0.95, y: 2.715, skin: 0.91 }, // skin: the drawn ball inside its ink and rim
  torso: { w: 0.63, top: 2.32, bottom: 1.27 },
  arm: [0.58, 0.58], hand: 0.066, foot: 0.17,
  eye: { x: 0.135, y: 0.055, r: 0.112 }, brow: { y: 0.235, len: 0.2, h: 0.055 }, mouth: { y: -0.19 },
}
export const MOTION = {
  blink: { frames: 3, every: [75, 120] }, breathe: { period: 66, bob: 0.018, tilt: 0.8 },
  snap: { anticipate: 3, travel: 3, settle: 5 }, // frames
}
