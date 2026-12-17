import { Shadow } from './shadow';
import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Html5Audio,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito-sans/latin-800.css';
import storyData from '../public/generated/story.json';
import { Boat, Paint, Sky, Waves, Lighthouse, Rain, flash, ink, clamp, ease, range } from './sea';
import { ShotCamera } from './direction';
import { actionAt, exitOpacity, stateAt, type Direction } from './motion';
import { Cycle, Keeper } from './cast';

// Keep the declared shape stable before and after a generated JSON file exists.
type EditScene = Direction & {
  at: number;
  line: string;
  shot: string;
  captionIn?: number;
  captionOut?: number;
  cue?: number;
};
const story = storyData as {
  title: string;
  duration?: number;
  showTitle?: boolean;
  captions: boolean;
  scenes: EditScene[];
};
type ShotProps = {
  t: number;
  u: number;
  p: number;
  cue?: number;
  shot: string;
  performance?: ReturnType<typeof actionAt>;
  state: Record<string, string>;
};
function Inside({ shot, t, p, u, performance }: ShotProps) {
  const wheel = shot === 'wheel',
    bike = shot === 'bike',
    sprint = shot === 'sprint';
  const zoom = wheel ? 1.9 : bike ? 0.88 + p * 0.13 : sprint ? 1.15 + 0.24 * p : 1.06;
  const angle = bike
    ? 0
    : wheel
      ? u * u * 0.85
      : shot === 'pedal'
        ? 21.25 + 4 * u
        : 37.25 + 4 * u + 0.81 * u * u;
  const glow = wheel ? 0.15 * p : bike ? 0 : sprint ? 0.3 + 0.62 * p : 0.18;
  return (
    <g>
      <rect width="1280" height="720" fill="url(#wall)" />
      {range(13).map((i) => (
        <path key={i} d={`M${i * 108} 0v600`} stroke={ink} strokeWidth="5" opacity=".45" />
      ))}
      <path d="M0 0H1280M0 533H1280" stroke={ink} strokeWidth="33" />
      <path d="M0 551H1280V720H0Z" fill="url(#floor)" />
      {range(15).map((i) => (
        <path
          key={i}
          d={`M${i * 94} 551l${(i - 7) * 55} 180`}
          stroke={ink}
          opacity=".4"
          strokeWidth="4"
        />
      ))}
      <defs>
        <clipPath id="port">
          <circle cx="1000" cy="228" r="159" />
        </clipPath>
      </defs>
      <circle cx="1000" cy="228" r="178" fill="#37667b" stroke={ink} strokeWidth="11" />
      <g clipPath="url(#port)">
        <g transform="translate(695 28) scale(.47)">
          <Sky t={t} rough />
          <Rain t={t} />
        </g>
        <path d="M836 228H1172M1000 50V403" stroke={ink} strokeWidth="13" />
      </g>
      <circle cx="1000" cy="228" r="158" stroke={ink} fill="none" strokeWidth="7" />
      <path d="M204 0V115M161 181V450Q161 540 232 554H373" fill="none" stroke={ink} strokeWidth="10" />
      <path d="M187 110h35l52 63H135Z" fill="#d89447" stroke={ink} strokeWidth="6" />
      <circle cx="203" cy="187" r="19" fill={bike ? '#8593ab' : '#fff5a2'} />
      <circle cx="203" cy="189" r="255" fill="url(#light)" opacity={glow} />
      {range(3).map((i) => (
        <g key={i} transform={`translate(${1111 + i * 32} ${445 - i * 69})`}>
          <rect width="168" height="92" fill="#61404b" stroke={ink} strokeWidth="6" />
          <path d="M0 0L168 92M0 92L168 0" stroke="#855448" strokeWidth="10" />
        </g>
      ))}
      <g
        transform={`translate(${wheel ? 720 : 610} ${wheel ? 244 : 424 + (sprint ? 28 : 0)}) scale(${zoom})`}
      >
        <Cycle
          t={t}
          rider={!bike}
          speed={sprint ? 1 : 0.46}
          angle={angle}
          mood={sprint ? 'focus' : wheel ? 'worry' : 'tired'}
        />
      </g>
      {bike && (
        <Keeper
          t={t}
          x={1040 - 110 * ease(u / 2)}
          y={590}
          distance={(110 * ease(u / 2)) / 1.13}
          performance={performance}
          pose={u < 2 ? 'walk' : 'wait'}
          flip
          scale={1.13}
        />
      )}
    </g>
  );
}

function Outside({ shot, t, u, p, cue, performance, state }: ShotProps) {
  const wave = shot === 'wave',
    run = shot === 'run',
    dawn = shot === 'dawn';
  const rough = ['run', 'storm', 'reply', 'beam', 'fleet'].includes(shot);
  const storm = shot === 'storm',
    beam = shot === 'beam',
    fleet = shot === 'fleet';
  const lit = storm ? 1 - ease((u - (cue ?? 0.55)) * 4) : beam ? ease((u - (cue ?? 0.55)) * 1.6) : 1;
  const zoom = shot === 'tower' ? 1 + 0.055 * p : beam ? 1.22 - 0.22 * ease(p) : 1;
  const flashLevel = storm ? clamp(1 - Math.abs(u - (cue ?? 0.53)) * 7) : 0;
  return (
    <g>
      <g transform={`translate(640 360) scale(${zoom}) translate(-640 -360)`}>
        <Sky t={t} rough={rough} dawn={dawn} />
        {(storm || beam || shot === 'tower') && (
          <>
            <Lighthouse t={t} lit={state.lamp === 'off' ? 0 : state.lamp === 'on' ? 1 : lit} />
            <use href="#rock" transform="translate(90 568) scale(1.3)" />
            <use href="#rock" transform="translate(244 579) scale(.75)" />
            <Waves t={t} y={564} color="#144866" amp={rough ? 27 : 10} />
            <Waves t={t + 3} y={622} amp={rough ? 36 : 17} />
            {storm && (
              <g opacity={clamp(1 - Math.abs(u - (cue ?? 0.54)) * 4)}>
                <path
                  d="M702 -5L759 63L726 74L860 99L836 136L937 142"
                  fill="none"
                  stroke="#d8fbff"
                  strokeWidth="11"
                />
                <rect width="1280" height="720" fill="#ebfaff" opacity={flashLevel * 0.82} />
              </g>
            )}
          </>
        )}
        {(shot === 'boat' || shot === 'reply') && (
          <>
            <use href="#rock" transform="translate(110 531) scale(1.5)" />
            <use href="#rock" transform="translate(240 537) scale(.68)" />
            <Boat
              t={t}
              x={873 - 288 * p}
              y={505}
              size={rough ? 1.21 : 1.68}
              signal={flash(u - (cue ?? 1.1))}
            />
            <Waves t={t} y={524} color="#184567" amp={rough ? 26 : 12} />
            <Waves t={t + 2} y={585} amp={rough ? 31 : 16} />
          </>
        )}
        {(wave || run) && (
          <>
            <Boat
              t={t}
              x={921 - p * 45}
              y={461}
              size={wave ? 0.49 : 0.25}
              signal={wave ? flash(u - (cue ?? 1.45)) : 0}
            />
            <path d="M0 575H1280V720H0Z" fill="#28405b" />
            <path d="M0 587H1280" stroke={ink} strokeWidth="11" />
            <path d="M0 0H190L146 585H0Z" fill="url(#paint)" />
            <path d="M0 174H177L163 364H0Z" fill="url(#red)" />
            <path d="M9 575V241Q65 148 121 241V575" fill={ink} />
            <Keeper
              t={t}
              x={wave ? 410 : 500 - 651 * ease((u - (cue ?? 2)) / 2.9)}
              y={574}
              performance={performance}
              distance={(651 * ease((u - (cue ?? 2)) / 2.9)) / 1.47}
              pose={wave ? 'wave' : u < (cue ?? 2) ? 'wait' : 'run'}
              flip={run && u >= (cue ?? 2)}
              scale={1.47}
            />
            <path d="M0 507H1280M0 570H1280" stroke={ink} strokeWidth="12" />
            {range(10).map((i) => (
              <path key={i} d={`M${52 + i * 139} 506v83`} stroke={ink} strokeWidth="9" />
            ))}
          </>
        )}
        {(fleet || dawn) && (
          <>
            {range(6).map((i) => (
              <Boat
                key={i}
                t={t}
                variant={i + 1}
                x={111 + i * 220 - p * 52}
                size={0.48 + (i % 2) * 0.23}
                y={461 + 28 * (i % 2)}
                signal={
                  dawn ? 0 : flash(u - (i % 2 === 0 ? (cue ?? 0.3) : (cue ?? 0.3) + 1.95) - i * 0.057)
                }
              />
            ))}
            <Waves t={t + 2} y={504} color={dawn ? '#3c7187' : '#154466'} amp={12} />
            {!dawn && (
              <>
                <Boat
                  t={t}
                  x={688 - p * 119}
                  size={1.1}
                  y={565}
                  signal={flash(u - ((cue ?? 0.3) + 1.95))}
                />
                <Waves t={t} y={586} amp={18} />
              </>
            )}
            {dawn && (
              <>
                <path d="M0 556H1280V720H0Z" fill="url(#floor)" />
                {range(9).map((i) => (
                  <path
                    key={i}
                    d={`M${i * 168} 556l${(i - 4) * 87} 166`}
                    stroke={ink}
                    strokeWidth="5"
                    opacity=".48"
                  />
                ))}
                <ellipse cx="593" cy="579" rx="218" ry="23" fill="#542d46" opacity=".52" />
                <Keeper t={t} performance={performance} x={552} y={572} scale={1.34} pose="cheer" />
                {range(4).map((i) => (
                  <path
                    key={i}
                    d="M0 0q10 -10 23 0q11 -13 23 -2"
                    transform={`translate(${728 + i * 72 + u * 23} ${104 + (i % 3) * 32 + 6 * Math.sin(t * 2 + i)}) scale(${1 - i * 0.13})`}
                    stroke={ink}
                    strokeWidth="4"
                    fill="none"
                    strokeLinecap="round"
                  />
                ))}
              </>
            )}
          </>
        )}
      </g>
      {rough && (
        <g opacity={fleet ? 1 - p : 1}>
          <Rain t={t} />
        </g>
      )}
      <rect width="1280" height="720" fill="url(#shade)" />
    </g>
  );
}

function Picture({index, frame, fps}: {index: number; frame: number; fps: number}) {
  const scene: EditScene = story.scenes[index];
  const { at, shot } = scene;
  const t = frame / fps, u = t - at;
  const p = u / ((story.scenes[index + 1]?.at ?? story.duration ?? 60) - at);
  const Stage = shot.startsWith('shadow-')
    ? Shadow
    : ['bike', 'wheel', 'pedal', 'sprint'].includes(shot)
      ? Inside
      : ['tower', 'boat', 'wave', 'storm', 'run', 'beam', 'reply', 'fleet', 'dawn'].includes(shot)
        ? Outside
        : undefined;
  if (!Stage) throw Error('Register artwork for ' + shot + ' before rendering.');
  return (
    <ShotCamera frame={frame} cut={Math.round(at * fps)} scene={scene}>
      <Stage
        state={stateAt(scene, frame)}
        performance={actionAt(scene.events, frame)}
        t={t}
        u={u}
        p={p}
        shot={shot}
        cue={scene.cue === undefined ? undefined : scene.cue / fps - at}
      />
    </ShotCamera>
  );
}

const Film = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / fps;
  const index = story.scenes.filter((s) => s.at <= t).length - 1;
  const scene: EditScene = story.scenes[index];
  const { at, line, shot, captionIn, captionOut } = scene;
  const u = t - at,
    duration = (story.scenes[index + 1]?.at ?? story.duration ?? 60) - at,
    p = u / duration;
  const first = Math.round(at * fps);
  const outgoing = index > 0 ? exitOpacity(scene.transitionIn, frame - first) : 0;
  const phrase = scene.phrases?.find(part => frame >= part.start && frame < part.end);
  const split = story.title.split(' ');
  const cut = split.length > 1 ? Math.ceil(split.length / 2) : 1;
  const lines = [split.slice(0, cut).join(' '), split.slice(cut).join(' ')].filter(Boolean);
  return (
    <AbsoluteFill style={{ background: ink }}>
      <Html5Audio src={staticFile('generated/score.wav')} />
      <svg
        viewBox="0 0 1280 720"
        width="100%"
        height="100%"
        style={{ opacity: 1 - ease((t - ((story.duration ?? 60) - 0.55)) / 0.55) }}
      >
        <Paint />
        <Picture index={index} frame={frame} fps={fps} />
        {outgoing > 0 && (
          <g opacity={outgoing}>
            <Picture index={index - 1} frame={first - 1} fps={fps} />
          </g>
        )}
        {index === 0 && story.showTitle !== false && !shot.startsWith('shadow-') && (
          <g
            transform={`translate(103 ${302 + 18 * (1 - ease(u * 2.4))})`}
            opacity={1 - ease((p - 0.85) * 7)}
          >
            {lines.map((v, i) => (
              <text
                key={i}
                y={i * 101}
                fontFamily="Fredoka"
                fontSize={Math.min(112, 965 / v.length)}
                fontWeight={600}
                fill={i === 0 ? '#fff6dd' : '#ffd376'}
                stroke={ink}
                strokeWidth="13"
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                {v.toUpperCase()}
              </text>
            ))}
          </g>
        )}
      </svg>
      {story.captions &&
        (captionIn === undefined || frame >= captionIn) &&
        (captionOut === undefined || frame < captionOut) && (
          <AbsoluteFill
            style={{
              alignItems: 'center',
              justifyContent: scene.captionDock === 'top' ? 'flex-start' : 'flex-end',
              paddingTop: 65,
              paddingBottom: 65,
              opacity: captionIn === undefined ? clamp(u * 8) * clamp((duration - u - 0.2) * 5) : 1,
            }}
          >
            <div
              style={{
                fontFamily: 'Nunito Sans',
                fontSize: phrase ? 68 : 52,
                fontWeight: 800,
                letterSpacing: -0.6,
                background: phrase ? 'transparent' : 'rgba(6,14,34,0.88)',
                ...(phrase ? {
                  WebkitTextStroke: '11px #171625', paintOrder: 'stroke fill',
                  textShadow: '0 6px 0 #171625',
                } : {}),
                borderRadius: 23,
                maxWidth: 1620,
                textAlign: 'center',
                padding: '10px 34px 13px',
                color: phrase ? '#fff' : '#fff8e9',
                lineHeight: 1.19,
                textWrap: 'balance',
              }}
            >
              {phrase?.text ?? line}
            </div>
          </AbsoluteFill>
        )}
    </AbsoluteFill>
  );
};
const Root = () => (
  <Composition
    id="Story"
    width={1920}
    height={1080}
    fps={24}
    durationInFrames={(story.duration ?? 60) * 24}
    component={Film}
  />
);
registerRoot(Root);
