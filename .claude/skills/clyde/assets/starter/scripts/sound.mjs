import { theaterScore, shadowFX } from './shadow-score.mjs';
// Original score and Foley, synthesized at the speech model's native rate.
export const rate = 24000;
const tau = Math.PI * 2;
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
const fade = (n) => Math.max(0, Math.min(1, n));

export function soundtrack(speech, story) {
  const score = new Float32Array(speech.length);
  const coast = story.score === 'coast' || (!story.score && story.scenes[0]?.shot === 'tower');
  const events = story.scenes.flatMap((s) => s.events ?? []).sort((a, b) => a.frame - b.frame);
  const mix = (at, duration, sound) => {
    const start = Math.round(rate * at);
    for (let i = 0; i < duration * rate && i + start < score.length; i++) {
      const t = i / rate;
      score[start + i] += sound(t) * fade(t * 250) * fade((duration - t) * 24);
    }
  };
  let seed = 253;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;
  const chime = (at, note, vol = 0.05, len = 2) => {
    const w = tau * pitch(note);
    mix(
      at,
      len,
      (t) =>
        vol *
        Math.exp((-3 * t) / len) *
        (Math.sin(w * t) + 0.36 * Math.sin(2.003 * w * t) + 0.14 * Math.sin(3.99 * w * t)),
    );
  };
  const chords = [
    [50, 57, 62, 66, 69],
    [45, 52, 61, 64, 69],
    [47, 54, 62, 66, 71],
    [43, 50, 59, 62, 69],
  ];
  // The optional discovery score follows the length of the cut. Leave existing cues alone.
  if (story.score === 'discovery') {
    const seconds = speech.length / rate;
    const bars = Math.ceil(seconds / 3);
    for (let i = 0; i < bars; i++) {
      const at = 3 * i, progress = i / bars;
      const test = progress >= 0.42 && progress < 0.64;
      const warning = progress >= 0.64 && progress < 0.88;
      const ending = i === bars - 1;
      const chord = chords[ending ? 0 : (warning ? [2, 1, 2, 3] : [0, 3, 1, 2])[i % 4]];
      const len = Math.min(3.42, seconds - at);
      for (const note of [chord[0] - 12, chord[1], chord[2]]) {
        const w = pitch(note) * tau;
        mix(at, len, t => (test ? 0.012 : 0.022) * Math.sin(Math.PI*t/len) *
          (Math.sin(w*t) + 0.32 * Math.sin(1.003*w*t)));
      }
      if (warning) {
        for (let j = 0; j < 4; j++) chime(at + j*0.75, chord[j%2], 0.029, 0.54);
      } else if (!test || i % 2 === 0) {
        chime(at + 0.1, chord[2], 0.032, 1.24);
        chime(at + 0.85, chord[ending ? 4 : 3], 0.026, 1.8);
      }
    }
  } else if (story.scenes[0].shot === 'shadow-quit') theaterScore(mix, noise);
  else
    for (let i = 0; i < 15; i++) {
      const tense = i >= 4 && i < 10;
      const chord = chords[[0, 1, 3, 1, 2, 2, 3, 2, 1, 1, 0, 3, 2, 3, 0][i]];
      for (let n = 0; n < 4; n++) {
        const w = pitch(chord[n] - (n < 2 ? 12 : 0)) * tau;
        mix(
          i * 4,
          5,
          (t) => 0.024 * (Math.sin(w * t) + 0.5 * Math.sin(1.002 * w * t)) * Math.sin((Math.PI * t) / 5),
        );
      }
      if (tense) {
        for (let j = 0; j < 8; j++) chime(i * 4 + j * 0.5, chord[j % 2], 0.046, 0.5);
      } else if (i !== 3) {
        [2, 3, 4, 3].forEach((index, k) =>
          chime(i * 4 + k * 0.75, chord[index] + (i >= 10 ? 12 : 0), 0.033, 2.2),
        );
      }
    }
  // Music gain changes ramp over 100 ms and persist across cuts. Foley is independent.
  const controls = events.filter((e) => e.type === 'music');
  let next = 0,
    level = 1,
    target = 1,
    step = 0,
    remain = 0;
  for (let i = 0; i < score.length; i++) {
    while (next < controls.length && (controls[next].frame * rate) / 24 <= i) {
      target = controls[next++].value;
      remain = rate / 10;
      step = (target - level) / remain;
    }
    if (remain > 0) {
      level += step;
      remain--;
    }
    score[i] *= story.score === 'quiet' ? 0 : level * (coast ? 1 : 0.74);
  }
  for (const event of events) {
    if (event.type !== 'sound') continue;
    const at = event.frame / 24;
    shadowFX(mix, noise, event);
    switch (event.value) {
      case 'ping':
        mix(at, 0.34, (t) => Math.exp(-13 * t) *
          (0.066 * Math.sin(tau * 1418 * t) + 0.024 * Math.sin(tau * 3140 * t)));
        break;
      case 'clack':
        mix(at, 0.13, (t) => Math.exp(-36 * t) *
          (0.135 * Math.sin(tau * 312 * t) + 0.067 * Math.sin(tau * 890 * t) +
            0.08 * noise() * Math.exp(-80 * t)));
        break;
      case 'strain':
        mix(at, 0.84, (t) => {
          const phase = tau * (102 * t + 39 * t * t) + 0.6 * Math.sin(43 * t);
          return Math.sin(Math.PI * t / 0.84) * (0.78 + 0.22 * Math.sin(66 * t)) *
            (0.083 * Math.sin(phase) + 0.037 * Math.sin(2.04 * phase) + 0.009 * noise());
        });
        break;
      case 'impact': {
        let low = 0;
        mix(at, 0.68, (t) => {
          low = 0.91 * low + 0.09 * noise();
          return Math.exp(-7 * t) *
            (0.20 * Math.sin(tau * (96 * t - 52 * t * t)) + 0.48 * low + 0.07 * noise() * Math.exp(-60 * t));
        });
        break;
      }
      case 'swish': {
        let band = 0;
        mix(at, 0.24, (t) => {
          band += (0.16 + t) * (noise() - band);
          return 0.14 * band * Math.sin(Math.PI * t / 0.24) ** 2;
        });
        break;
      }
      case 'bell':
        chime(at, 78, 0.08, 1.05);
        break;
      case 'bounce':
        mix(at, 0.19, (t) => 0.18 * Math.exp(-19 * t) * Math.sin(tau * (235 * t - 390 * t * t)));
        break;
      case 'pop':
        mix(at, 0.12, (t) => 0.13 * Math.exp(-31 * t) * Math.sin(tau * (420 * t + 1800 * t * t)));
        break;
      case 'step':
        mix(at, 0.16, (t) => Math.exp(-27 * t) * (0.17 * Math.sin(tau * 102 * t) + 0.045 * noise()));
        break;
      case 'pencil':
        mix(
          at,
          0.22,
          (t) => 0.073 * noise() * (0.65 + 0.35 * Math.cos(100 * t)) * Math.sin((Math.PI * t) / 0.22),
        );
        break;
      case 'bark':
        for (const [delay, hz] of [
          [0, 415],
          [0.105, 365],
        ])
          mix(at + delay, 0.115, (t) => {
            const phase = tau * (hz * t + 1150 * t * t - 10400 * t * t * t);
            return (
              0.095 *
              Math.sin((Math.PI * t) / 0.115) *
              (Math.sin(phase) + 0.4 * Math.sin(2 * phase) + 0.24 * noise())
            );
          });
        break;
      case 'wind':
      case 'rub': {
        const len = event.value === 'rub' ? 0.29 : 1.2;
        let n = 0;
        mix(at, len, (t) => {
          n = 0.93 * n + 0.07 * noise();
          return (
            0.42 * n * Math.sin((Math.PI * t) / len) * (len < 1 ? 0.72 + 0.28 * Math.sin(135 * t) : 0.6)
          );
        });
        break;
      }
    }
  }
  let sea = 0,
    rain = 0;
  if (coast)
    mix(0, story.duration ?? 60, (t) => {
      sea = 0.986 * sea + noise() * 0.014;
      rain = 0.62 * rain + noise() * 0.38;
      const storm = fade((t - 11) / 4) * fade((53 - t) / 6);
      const outdoor = 1 - 0.78 * fade(t - 22) * fade(41 - t);
      return (
        outdoor * ((0.11 + 0.05 * Math.cos(t * 2) + 0.26 * storm) * sea + (0.006 + 0.027 * storm) * rain)
      );
    });
  for (const { shot, at, cue } of story.scenes) {
    const hit = cue === undefined ? undefined : cue / 24;
    if (shot === 'storm') {
      let rumble = 0;
      mix(hit ?? at + 0.52, 4, (t) => {
        rumble = 0.97 * rumble + noise() * 0.03;
        return (
          (rumble * 1.15 +
            noise() * 0.19 * Math.exp(-t * 16) +
            0.12 * Math.sin(tau * (72 - 5 * t) * t)) *
          Math.exp(-t * 1.25)
        );
      });
    }
    if (shot === 'run')
      for (let j = 0; j < 9; j++)
        mix(
          (hit ?? at + 2) + j * 0.31,
          0.16,
          (t) => Math.exp(-30 * t) * (0.14 * Math.sin(tau * 108 * t) + 0.045 * noise()),
        );
    if (['wheel', 'pedal', 'sprint'].includes(shot)) {
      const fast = shot === 'sprint';
      for (let j = 0; j < (fast ? 32 : 19); j++)
        mix(
          (hit ?? at) + j * (fast ? 0.13 : 0.21),
          0.07,
          (t) => 0.044 * (Math.sin(tau * 880 * t) + noise()) * Math.exp(-70 * t),
        );
    }
    if (shot === 'beam')
      [57, 62, 66, 69, 74, 78].forEach((n, i) => chime((hit ?? at + 0.7) + i * 0.11, n, 0.055, 3));
    if (['boat', 'reply', 'fleet'].includes(shot) || (shot === 'wave' && hit !== undefined)) {
      for (const start of shot === 'fleet'
        ? [hit ?? at + 0.3, (hit ?? at + 0.3) + 1.95]
        : [hit ?? at + 1.1])
        [74, 76, 81].forEach((n, j) => chime(start + j * 0.63, n, 0.033, 1.3));
    }
    if (shot === 'dawn')
      [62, 66, 69, 74].forEach((n, i) => chime((hit ?? at + 2) + i * 0.45, n, 0.058, 2));
  }
  const wav = Buffer.alloc(44 + speech.length * 2);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  // Use the reviewed voice windows to lower the score smoothly through speech.
  const upload = story.voice === 'upload';
  const bed = new Float32Array(speech.length).fill(1);
  if (upload) {
    for (const scene of story.scenes) {
      const start = (scene.captionIn * rate) / 24,
        stop = (scene.captionOut * rate) / 24;
      for (let i = Math.max(0, start - rate * 0.12); i < Math.min(bed.length, stop + rate * 0.28); i++) {
        const weight = fade(1 + (i - start) / (rate * 0.12)) * fade(1 + (stop - i) / (rate * 0.28));
        bed[i] = Math.min(bed[i], 1 - 0.44 * weight);
      }
    }
  }
  for (let i = 0; i < speech.length; i++) {
    const tail = fade(((speech.length - i) / rate) * 1.6);
    const amp = upload
      ? Math.tanh(1.25 * speech[i] + score[i] * bed[i] * tail)
      : Math.tanh(1.58 * speech[i] + score[i]) * tail;
    wav.writeInt16LE(Math.round(amp * 32000), 44 + 2 * i);
  }
  return wav;
}
