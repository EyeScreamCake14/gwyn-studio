// The renderer and the plan validator import the same set of supported controls.
export const poses = ['wait', 'walk', 'run', 'jump', 'fall', 'reach', 'wave', 'cheer', 'inspect'] as const;
export type Pose = (typeof poses)[number];
export const sounds = [
  'bell',
  'pencil',
  'rub',
  'step',
  'pop',
  'bark',
  'bounce',
  'wind',
  'clap',
  'squeak',
  'cough',
  'ping',
  'clack',
  'strain',
  'impact',
  'swish',
];
export type Cue = {
  frame: number;
  type: string;
  value: string | number;
  duration?: number;
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  id?: string;
  from?: string;
};
export type Aim = { frame: number; x: number; y: number; zoom: number; ease?: 'smooth' | 'linear' };
export type Direction = {
  view?: Aim[];
  transitionIn?: string;
  captionDock?: string;
  phrases?: Array<{ start: number; end: number; text: string }>;
  events?: Cue[];
  state?: Record<string, string>;
};
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (p: number) => p * p * (3 - 2 * p);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export function cameraAt(keys: Aim[] | undefined, frame: number, depth = 1) {
  const frames = keys ?? [];
  const right = frames.findIndex((k) => k.frame > frame);
  const start = frames[right === -1 ? frames.length - 1 : Math.max(0, right - 1)] ?? {
    x: 640,
    y: 360,
    zoom: 1,
    frame: 0,
  };
  const stop = frames[right] ?? start;
  const elapsed = clamp01((frame - start.frame) / Math.max(1, stop.frame - start.frame));
  const p = start.ease === 'linear' ? elapsed : smooth(elapsed);
  const zoom = lerp(start.zoom, stop.zoom, p);
  // A virtual camera cannot pull the edge of the painting onto the screen.
  const center = (axis: 'x' | 'y', mid: number) =>
    Math.max(
      mid / zoom,
      Math.min(2 * mid - mid / zoom, mid + (lerp(start[axis], stop[axis], p) - mid) * depth),
    );
  const x = center('x', 640),
    y = center('y', 360);
  return {
    zoom,
    x,
    y,
    transform: 'translate(640 360) scale(' + zoom + ') translate(' + -x + ' ' + -y + ')',
  };
}
// The outgoing picture holds at the last valid frame. Audio, captions and events never repeat.
export const dissolveFrames = 6;
export function exitOpacity(mode: string | undefined, age: number) {
  if (mode !== 'dissolve' || age < 0 || age >= dissolveFrames) return 0;
  return 1 - smooth((age + 1) / (dissolveFrames + 1));
}

export function inspectionAt(progress: number) {
  const hold = (start: number, finish: number) =>
    smooth(clamp01((progress - start) / (finish - start))) * (1 - smooth(clamp01((progress - 0.72) / 0.28)));
  return { look: hold(0, 0.18), lean: hold(0.12, 0.48) };
}

export function stateAt(d: Direction, frame: number) {
  const state = { ...d.state };
  for (const e of d.events ?? [])
    if (e.type === 'state' && e.frame <= frame && e.id) state[e.id] = String(e.value);
  return state;
}
export function actionAt(events: Cue[] | undefined, frame: number) {
  const active = events
    ?.filter((e) => e.type === 'action' && frame >= e.frame && frame < e.frame + (e.duration ?? 24))
    .at(-1);
  if (!active) return;
  return {
    pose: active.value as Pose,
    progress: (frame - active.frame) / Math.max(1, (active.duration ?? 24) - 1),
  };
}
// Distance-driven stance keeps a planted foot stationary while the hips travel.
// Ground is y=0, positive x is forward. A lift is an arc, with a short flight for running.
export function stride(distance: number, side: number, running: boolean) {
  const cycle = running ? 198 : 136,
    stance = running ? 0.41 : 0.6;
  const phase = (((distance / cycle + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1;
  const swing = clamp01((phase - stance) / (1 - stance));
  const x = phase < stance ? cycle * (stance / 2 - phase) : cycle * stance * (smooth(swing) - 0.5);
  const y = -(running ? 42 : 21) * Math.sin(Math.PI * swing) ** 2;
  return { x, y, planted: phase < stance };
}
export function bodyAt(pose: Pose, progress: number, scale = 1) {
  const p = clamp01(progress);
  const hop = pose === 'jump',
    fall = pose === 'fall';
  const flight = clamp01((p - 0.2) / 0.6);
  const lift = hop ? 4 * flight * (1 - flight) * 126 : 0;
  const bend = hop
    ? 22 *
      (Math.sin(Math.PI * clamp01(p / 0.2)) ** 2 +
        0.65 * Math.sin(Math.PI * clamp01((p - 0.8) / 0.2)) ** 2)
    : 0;
  const angle = fall ? 86 * smooth(clamp01(p / 0.8)) : 0;
  const drop = fall
    ? 22 * smooth(clamp01(p / 0.8)) - 8 * Math.sin(Math.PI * clamp01((p - 0.8) / 0.2))
    : 0;
  return { lift: lift * scale, crouch: bend * scale, angle, drop: drop * scale };
}

// Evaluate sockets in stage coordinates on every frame. A held prop has exactly one owner.
// A free trajectory is a socket too and begins at the previous owner's release point.
export type Socket = { x: number; y: number; angle?: number };
export function propAt(state: Record<string, string>, id: string, sockets: Record<string, Socket>) {
  const owner = state[id];
  if (!owner || !Object.hasOwn(sockets, owner))
    throw Error('Missing socket for ' + id + ' at ' + String(owner));
  const { x, y, angle = 0 } = sockets[owner];
  if (![x, y, angle].every(Number.isFinite)) throw Error('Invalid socket coordinates for ' + id);
  return { x, y, angle, transform: `translate(${x} ${y}) rotate(${angle})` };
}
