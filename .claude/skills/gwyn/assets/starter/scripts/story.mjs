import { existsSync, readFileSync } from 'node:fs';

export const shots = [
  'tower',
  'boat',
  'wave',
  'storm',
  'run',
  'bike',
  'wheel',
  'pedal',
  'sprint',
  'beam',
  'reply',
  'fleet',
  'dawn',
  'shadow-quit',
  'shadow-loose',
  'shadow-bow',
  'shadow-lone',
  'shadow-sun',
  'shadow-jump',
  'shadow-chase',
  'shadow-street',
  'shadow-taps',
  'shadow-memory',
  'shadow-haste',
  'shadow-marquee',
  'shadow-poster',
  'shadow-name',
  'shadow-door',
  'shadow-solo',
  'shadow-hand',
  'shadow-space',
  'shadow-seats',
  'shadow-again',
  'shadow-shake',
  'shadow-partner',
  'shadow-lesson',
  'shadow-aisle',
  'shadow-stage',
  'shadow-meet',
  'shadow-misstep',
  'shadow-laugh',
  'shadow-retry',
  'shadow-duet',
  'shadow-ovation',
  'shadow-dawn',
  'shadow-stop',
  'shadow-follow',
];
export function storyFrom(env, { planning = false } = {}) {
  const episode = env.EPISODE || 'episode-001';
  if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(episode)) throw Error('Use a story name such as episode-001');
  const story = JSON.parse(readFileSync('stories/' + episode + '.json', 'utf8'));
  if (
    !Number.isInteger(story.duration ?? 60) ||
    (story.duration ?? 60) < 1 ||
    (story.duration ?? 60) > 300
  )
    throw Error('Invalid runtime');
  if (story.showTitle !== undefined && typeof story.showTitle !== 'boolean')
    throw Error('Use true or false for showTitle.');
  if (env.TITLE?.trim()) story.title = env.TITLE.trim();
  if (!story.title || typeof story.title !== 'string' || story.title.length > 32)
    throw Error('Title must be 1–32 characters');
  if (!Array.isArray(story.scenes) || story.scenes[0]?.at !== 0) throw Error('Start at zero');
  for (const [i, scene] of story.scenes.entries()) {
    const duration = (story.scenes[i + 1]?.at ?? story.duration ?? 60) - scene.at;
    if (
      !Number.isFinite(scene.at) ||
      duration < 1 ||
      !(planning ? typeof scene.shot === 'string' && scene.shot.trim() : shots.includes(scene.shot)) ||
      typeof scene.line !== 'string' ||
      !scene.line.trim() ||
      scene.line.length > 95
    )
      throw Error('Invalid shot, timing or caption in scene ' + (i + 1));
  }
  const voice = env.NARRATION_FILE !== undefined ? 'upload' : env.VOICE || 'af_heart';
  if (voice === 'upload' && !env.NARRATION_FILE?.trim()) throw Error('Missing NARRATION_FILE');
  if (!['af_heart', 'am_michael', 'elevenlabs', 'upload', 'off'].includes(voice))
    throw Error('Unknown voice');
  // Reuse choreography for optional local and instrumental renders. New uploads use their own plan.
  if (episode === 'episode-003' && voice !== 'upload' && existsSync('stories/episode-003.direction.json')) {
    const settings = JSON.parse(readFileSync('stories/episode-003.direction.json', 'utf8'));
    for (const [index, s] of story.scenes.entries()) {
      if (s.shot !== settings[index]?.shot)
        throw Error('Reconcile choreography for shot ' + (index + 1));
      Object.assign(s, settings[index]);
    }
  }
  return { ...story, voice, captions: env.CAPTIONS !== 'false' };
}
