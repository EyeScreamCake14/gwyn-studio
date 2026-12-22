import React from 'react';
import { bodyAt, stride, inspectionAt, type Pose } from './motion';
import { ink, range } from './sea';

type Mood = 'happy' | 'worry' | 'tired' | 'focus';
const coral = '#ff6246';
export function Head({ t, mood = 'happy', look = 0 }: { t: number; mood?: Mood; look?: number }) {
  const happy = mood === 'happy';
  const blink = t % 3.1 < 0.1 || mood === 'tired';
  return (
    <g stroke={ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <circle r="66" fill="#fff3d9" />
      <path d="M-69 -12C-77 -91 -19 -106 23 -85Q60 -74 65 -27Z" fill="#25b7b8" />
      <circle cx="-30" cy="-91" r="17" fill="#ffda80" />
      {range(5).map((i) => (
        <path
          key={i}
          d={`M${-56 + 24 * i} -34q1 -27 ${15 - i * 8} -41`}
          stroke="#188b9d"
          strokeWidth="4"
          fill="none"
        />
      ))}
      <g transform="rotate(-6)">
        <rect x="-76" y="-39" width="149" height="29" rx="10" fill="#4ad4ca" />
        <path d="M-50 -38V-12H-27V-38" fill="#ffc456" strokeWidth="4" />
      </g>
      <ellipse cx="-29" cy="29" rx="13" ry="7" fill="#ffab84" stroke="none" />
      <ellipse cx="49" cy="24" rx="9" ry="6" fill="#ffab84" stroke="none" />
      {[-11, 38].map((x) => (
        <g key={x}>
          {blink ? (
            <path d={`M${x - 6} 14l12 0`} />
          ) : (
            <ellipse cx={x + 4 * look} cy={12 + 5 * look} rx="5.8" ry="10" fill={ink} stroke="none" />
          )}
          {!happy && (
            <path
              d={`M${x - 9} ${x < 0 === (mood === 'worry') ? 0 : -6} l16 ${x < 0 === (mood === 'worry') ? -6 : 6}`}
              strokeWidth="4"
            />
          )}
        </g>
      ))}
      {happy ? (
        <path d="M2 33q11 15 22 -2" fill="none" strokeWidth="5" />
      ) : mood === 'tired' ? (
        <ellipse cx="13" cy="36" rx="7" ry="5" fill={ink} />
      ) : (
        <path d="M6 38q8 -6 16 -1" fill="none" strokeWidth="5" />
      )}
    </g>
  );
}

function Scarf({ t }: { t: number }) {
  return (
    <g fill={coral} stroke={ink} strokeWidth="5" strokeLinejoin="round">
      <path
        d={`M-9 0Q-50 ${-16 + 16 * Math.sin(t * 7)} -83 -4T-147 ${-19 + 13 * Math.sin(t * 9)}l14 21 -19 11Q-110 ${33 + 8 * Math.sin(t * 9)} -81 19T-9 15Z`}
      />
      <rect x="-31" y="-7" width="62" height="25" rx="11" />
    </g>
  );
}

export function Keeper({
  t,
  x,
  y,
  pose: base,
  performance,
  distance,
  flip = false,
  scale = 1,
}: {
  t: number;
  x: number;
  y: number;
  pose: Pose;
  performance?: { pose: Pose; progress: number };
  distance?: number;
  flip?: boolean;
  scale?: number;
}) {
  const pose = performance?.pose ?? base;
  const p = performance?.progress ?? 0;
  const body = bodyAt(pose, p);
  const { look, lean } = inspectionAt(pose === 'inspect' ? p : 0);
  const moving = pose === 'walk' || pose === 'run';
  const walk = pose === 'walk',
    jump = pose === 'jump',
    reach = pose === 'reach';
  const d = distance ?? t * (walk ? 98 : 250);
  const run = pose === 'run',
    wave = pose === 'wave',
    joy = pose === 'cheer';
  const a = Math.cos((d * 2 * Math.PI) / (walk ? 136 : 198)) * (walk ? 0.55 : 1);
  const bounce = (moving ? (run ? 11 : 5) * Math.abs(a) : 3 * Math.sin(t * 4)) - body.crouch;
  return (
    <g
      transform={`translate(${x} ${y - scale * body.lift}) scale(${flip ? -scale : scale} ${scale}) translate(0 ${-98 + body.drop}) rotate(${body.angle}) translate(0 98)`}
    >
      <g stroke={ink} fill="none" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
        {[-1, 1].map((side) => {
          const foot = stride(d, side, run);
          const dx = moving ? foot.x : side * (jump ? 28 + body.lift * 0.18 : 28);
          const dy = moving ? foot.y : jump ? -body.lift * (side > 0 ? 0.22 : 0.12) : 0;
          const step = moving ? Math.abs(dy) / 42 : body.crouch / 23;
          return (
            <g key={side}>
              <path
                d={`M0 ${-98 - bounce}L${dx * 0.55 + Math.max(0, step) * 31} ${-54 + dy}L${dx} ${dy}h17`}
              />
            </g>
          );
        })}
      </g>
      <g transform={`translate(0 ${-98 - bounce}) rotate(${run ? 17 : reach ? 9 : 21 * lean})`}>
        <path d="M0 0V-94" stroke={ink} strokeWidth="15" strokeLinecap="round" />
        <g fill="none" stroke={ink} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
          <path
            d={
              moving
                ? `M0 -67l${-54 * a} 34l${-30 * a} -30`
                : joy || jump
                  ? 'M0 -68L-55 -87L-90 -143'
                  : 'M0 -68L-38 -31L-35 4'
            }
          />
          <path
            d={
              moving
                ? `M0 -67l${54 * a} 27l${30 * a} -30`
                : reach
                  ? `M0 -67L53 -56L${78 + 25 * Math.sin(p * Math.PI)} -58`
                  : wave || joy || jump
                    ? `M0 -68L73 -87L${98 + 24 * Math.sin(7 * t)} -147`
                    : 'M0 -68L41 -35L45 7'
            }
          />
        </g>
        <g transform={`translate(0 -151) rotate(${wave ? -7 : 6 * Math.sin(t * 2) + 10 * look})`}>
          <Head t={t} look={look} mood={pose === 'inspect' ? 'focus' : run || pose === 'wait' ? 'worry' : 'happy'} />
        </g>
        <g transform="translate(0 -94)">
          <Scarf t={t} />
        </g>
      </g>
    </g>
  );
}

export function Cycle({
  t,
  rider,
  speed,
  angle,
  mood,
}: {
  t: number;
  rider: boolean;
  speed: number;
  angle: number;
  mood: Mood;
}) {
  const leg = (side: number) => {
    const x = 55 + 34 * Math.cos(angle) * side,
      y = 58 + 34 * Math.sin(angle) * side;
    // Two linked segments, meeting at a knee in front of the hip.
    const dx = x + 5,
      dy = y + 54,
      length = Math.hypot(dx, dy);
    const bend = Math.sqrt(84 ** 2 - (length / 2) ** 2);
    const kx = (x - 5) / 2 + (dy * bend) / length,
      ky = (y - 54) / 2 - (dx * bend) / length;
    return (
      <path
        d={`M-5 -54L${kx} ${ky}L${x} ${y}h18`}
        stroke={ink}
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    );
  };
  const bob = speed * 5 * Math.sin(angle * 2);
  return (
    <g>
      <ellipse rx="303" ry="25" cx="50" cy="163" fill="#0a132b" opacity=".4" />
      <path
        d="M-157 152H230M-136 152L-93 78M201 152L164 78M-14 -47L38 62M124 6L138 -91H162V-115"
        stroke={ink}
        strokeWidth="15"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="-51" y="-56" width="79" height="19" rx="9" fill={ink} />
      {rider && leg(-1)}
      <g transform={`translate(-97 54) rotate(${angle * 110})`} stroke={ink}>
        <circle r="90" fill="#3c5367" strokeWidth="11" />
        <circle r="73" fill="#9ad5d1" strokeWidth="5" />
        {range(10).map((i) => (
          <path key={i} d="M0 -72V0" strokeWidth="3" transform={`rotate(${i * 36})`} />
        ))}
        <path d="M0 -82A82 82 0 0 1 82 0" strokeWidth="5" fill="none" stroke="#fff3c4" />
      </g>
      <path
        d="M-97 54L-5 -23 55 58 131 -15 191 111 55 58Z"
        fill="none"
        stroke={ink}
        strokeWidth="24"
        strokeLinejoin="round"
      />
      <path
        d="M-97 54L-5 -23 55 58 131 -15 191 111 55 58Z"
        fill="none"
        stroke="#ed6243"
        strokeWidth="13"
        strokeLinejoin="round"
      />
      <rect
        x="-199"
        y="-28"
        width="57"
        height="44"
        rx="10"
        fill="#f9ad42"
        stroke={ink}
        strokeWidth="6"
      />
      <path d="M-194 -8Q-248 -5 -272 79T-550 77" stroke={ink} strokeWidth="8" fill="none" />
      <circle cx="55" cy="58" r="35" fill="#ffc265" stroke={ink} strokeWidth="7" />
      <g transform={`translate(55 58) rotate(${(angle * 180) / Math.PI})`}>
        <path d="M-34 0H34" stroke={ink} strokeWidth="10" />
        <circle r="8" fill="#fdf1df" />
      </g>
      {rider && (
        <g>
          {leg(1)}
          <path
            d={`M-5 -54L${50 + bob} ${-137 + bob}M31 ${-111 + bob}L88 ${-73 + bob} 160 -113`}
            stroke={ink}
            strokeWidth="14"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g
            transform={`translate(${76 + bob} ${-193 + bob}) rotate(${mood === 'tired' ? 24 : 10})`}
          >
            <Head t={t} mood={mood} />
          </g>
          <g transform={`translate(${48 + bob} ${-143 + bob}) rotate(20)`}>
            <Scarf t={t} />
          </g>
          {speed > 0.6 &&
            range(3).map((i) => (
              <path
                key={i}
                transform={`translate(${-15 - i * 22} ${-190 + Math.sin(t * 9 + i) * 24}) rotate(64)`}
                d="M0 -9Q10 8 0 9Q-10 8 0 -9"
                fill="#abe9ff"
              />
            ))}
        </g>
      )}
    </g>
  );
}
