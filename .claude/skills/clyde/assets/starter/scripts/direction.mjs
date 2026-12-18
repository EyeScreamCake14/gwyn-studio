import { tokens, tokenSpans } from './align.mjs';
import { poses, sounds } from '../src/motion.ts';

const integer = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const allowedId = (x) =>
  typeof x === 'string' &&
  /^[a-z][a-z0-9_-]{0,39}$/i.test(x) &&
  !['constructor', 'prototype', '__proto__'].includes(x);
const plain = (x) => typeof x === 'string' && x.trim().length > 0 && x.length <= 80;
const fail = (label, msg) => {
  throw Error(label + ' · ' + msg);
};
export function cueFrame(ref, words = [], label = 'Cue') {
  if (Number.isInteger(ref)) return ref;
  if (!ref || !integer(ref.word, 1, words.length) || !Number.isInteger(ref.offset ?? 0))
    fail(label, 'Expected an absolute frame or a valid one-based word index.');
  return words[ref.word - 1].start + (ref.offset ?? 0);
}
export function initial(plan) {
  if (
    plan.initialState != null &&
    (typeof plan.initialState !== 'object' || Array.isArray(plan.initialState))
  )
    fail('Film', 'Use named state entries.');
  const state = { ...plan.initialState };
  if (!['coast', 'paper', 'quiet', 'discovery'].includes(plan.score ?? 'coast')) fail('Film', 'Unknown score.');
  for (const [k, v] of Object.entries(state))
    if (!allowedId(k) || !plain(v)) fail('Film', 'Invalid initial state.');
  return state;
}
export function direction(row, stop, ledger, label, captions = true) {
  const { cut, captionIn, captionOut, line } = row,
    words = row.words ?? [],
    warnings = [];
  const check = (cond, msg) => {
    if (!cond) fail(label, msg);
  };
  const inShot = (f) => integer(f, cut, stop - 1);
  const instant = (ref) => {
    const f = cueFrame(ref, words, label);
    if (!Number.isInteger(ref) && words[ref.word - 1].confidence < 0.5) {
      check(
        row.reviewedWords?.includes(ref.word) && Array.isArray(row.reviewedWords),
        'Review weak word ' + ref.word + ' before tying a cue to it.',
      );
    }
    check(inShot(f), 'Cue lands outside the shot.');
    return f;
  };
  check(Array.isArray(words), 'Words must be an array.');
  const cue = instant(row.cue);
  const state = { ...ledger };
  for (const [id, value] of Object.entries(row.expects ?? {}))
    check(
      allowedId(id) && Object.hasOwn(state, id) && state[id] === value,
      'Continuity error on ' + id + ' at entry.',
    );
  if (words.length) {
    const phrase = tokens(line);
    check(phrase.length === words.length, 'Word count differs from the line.');
    for (const [i, w] of words.entries()) {
      check(
        w.word === phrase[i] &&
          inShot(w.start) &&
          integer(w.end, w.start + 1, stop) &&
          (!i || w.start >= words[i - 1].end - 1),
        'Check word ' + (i + 1) + ' against the recording.',
      );
      if (w.confidence < 0.5)
        warnings.push('Review word ' + (i + 1) + ' (' + w.word + ') at frame ' + w.start);
    }
    check(
      captionIn <= words[0].start + 2 && captionOut >= words.at(-1).end - 2,
      'Caption misses part of the spoken line.',
    );
  }
  const captionDock = row.captionDock ?? 'bottom';
  check(['top', 'bottom'].includes(captionDock), 'Use top or bottom captions.');
  if (captions) {
    const cps = ([...line].length * 24) / (captionOut - captionIn);
    check(
      captionOut - captionIn >= 10 && cps <= 34,
      'Caption is too brief. Rebalance the cut or split the phrase.',
    );
    if (cps > 20)
      warnings.push('Readability check at ' + cps.toFixed(1) + ' characters per second.');
    if (line.length > 74) warnings.push('Inspect line wraps on the iPad.');
  }
  // Phrase boundaries refer to the same one-based tokens as camera and sound cues.
  // Slice the original line to keep curly quotes, punctuation and exact spelling.
  let phrases;
  if (row.phraseStarts != null && captions) {
    const starts = row.phraseStarts;
    check(Array.isArray(starts) && starts[0] === 1 && words.length,
      'Start phrase captions at word 1 and provide word timings.');
    const spans = tokenSpans(line);
    const ink = [0];
    const onsets = [captionIn];
    for (let i = 1; i < starts.length; i++) {
      const n = starts[i];
      check(integer(n, starts[i - 1] + 1, words.length), 'Check phrase word indices.');
      const onset = instant({word: n});
      const space = line.lastIndexOf(' ', spans[n - 1].index);
      check(space >= spans[n - 2].index + spans[n - 2][0].length,
        'Split captions at a space between words.');
      ink.push(space + 1);
      onsets.push(onset);
    }
    phrases = starts.map((_, i) => {
      const text = line.slice(ink[i], ink[i + 1]).trim();
      const start = onsets[i], end = onsets[i + 1] ?? captionOut;
      const cps = [...text].length * 24 / (end - start);
      check(end - start >= 10 && cps <= 34, 'Caption phrase too brief. Group more words.');
      if (cps > 20) warnings.push('Inspect caption phrase at frame ' + start + '.');
      return {text, start, end};
    });
  }
  const transitionIn = row.transitionIn ?? 'cut';
  check(['cut', 'dip', 'light', 'dissolve'].includes(transitionIn), 'Unknown incoming transition.');
  check(transitionIn !== 'dissolve' || cut > 0, 'A dissolve needs a previous shot.');
  const view = (row.view ?? []).map((k) => ({ ...k, frame: instant(k.frame) }));
  for (const [i, k] of view.entries()) {
    check(
      ['smooth', 'linear'].includes(k.ease ?? 'smooth') &&
        (!i || k.frame > view[i - 1].frame) &&
        Number.isFinite(k.zoom) &&
        k.zoom >= 1 &&
        k.zoom <= 4 &&
        Number.isFinite(k.x) &&
        k.x >= 0 &&
        k.x <= 1280 &&
        Number.isFinite(k.y) &&
        k.y >= 0 &&
        k.y <= 720,
      'Camera needs ordered frames, focus inside the stage and zoom 1–4.',
    );
  }
  const events = (row.events ?? [])
    .map((e) => {
      const { type, value, id, from } = e;
      const frame = instant(e.frame),
        duration = e.duration ?? 24;
      const base = { type, value, frame };
      if (type === 'sound') check(sounds.includes(value), 'Unknown sound.');
      else if (type === 'compare') check(allowedId(value), 'Invalid comparison name.');
      else if (type === 'music')
        check(Number.isFinite(value) && value >= 0 && value <= 1.5, 'Music level outside 0–1.5.');
      else if (type === 'action') {
        check(
          ![
            'tower',
            'boat',
            'storm',
            'wheel',
            'pedal',
            'sprint',
            'beam',
            'reply',
            'fleet',
          ].includes(row.shot),
          'No controllable performer on this pilot stage.',
        );
        check(
          poses.includes(value) && integer(duration, 2, stop - frame),
          'Invalid pose or action crosses cut.',
        );
        base.duration = duration;
      } else if (type === 'effect') {
        check(
          ['spark', 'pulse', 'dust', 'steam', 'trace'].includes(value) && integer(duration, 2, stop - frame),
          'Invalid effect or duration.',
        );
        check(
          Number.isFinite(e.x) &&
            Number.isFinite(e.y) &&
            e.x >= 0 &&
            e.x <= 1280 &&
            e.y >= 0 &&
            e.y <= 720,
          'Effect needs stage coordinates.',
        );
        Object.assign(base, { duration, x: e.x, y: e.y });
        if (value === 'trace') {
          check(Number.isFinite(e.x2) && e.x2 >= 0 && e.x2 <= 1280 &&
            Number.isFinite(e.y2) && e.y2 >= 0 && e.y2 <= 720 &&
            (e.x !== e.x2 || e.y !== e.y2), 'Trace needs a distinct onstage endpoint.');
          Object.assign(base, {x2: e.x2, y2: e.y2});
        }
      } else if (type === 'state') {
        check(allowedId(id) && plain(value) && plain(from), 'Invalid state change.');
        Object.assign(base, { id, from });
      } else fail(label, 'Unknown event type.');
      return base;
    })
    .sort((a, b) => a.frame - b.frame);
  let actionEnd = cut;
  for (const e of events) {
    if (e.type === 'action') {
      check(e.frame >= actionEnd, 'Overlapping actions on the same performer.');
      actionEnd = e.frame + e.duration;
    }
    if (e.type === 'state') {
      check(
        Object.hasOwn(ledger, e.id) && ledger[e.id] === e.from,
        'Continuity error on ' + e.id + ' at frame ' + e.frame,
      );
      ledger[e.id] = e.value;
    }
  }
  return { words, captionDock, transitionIn, view, events, state, cue, warnings,
    ...(phrases ? {phrases} : {}) };
}

// Collect proof frames in presentation order without adding shots or changing the edit.
export function comparisons(scenes) {
  const groups = new Map();
  for (const scene of scenes) {
    for (const event of scene.events ?? []) {
      if (event.type !== 'compare') continue;
      const {value, frame} = event;
      if (!allowedId(value) || !Number.isInteger(frame)) throw Error('Invalid comparison marker.');
      if (!groups.has(value)) groups.set(value, {shot: value, reason: 'before, test, outcome', frames: []});
      const group = groups.get(value);
      if (frame <= (group.frames.at(-1) ?? -1)) throw Error('Check comparison order for ' + value);
      group.frames.push(frame);
    }
  }
  for (const {shot, frames} of groups.values())
    if (frames.length !== 3) throw Error('Choose exactly three comparison frames for ' + shot);
  return [...groups.values()];
}
