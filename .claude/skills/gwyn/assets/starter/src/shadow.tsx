import React from 'react';
import { stride } from './motion';
const K = '#241d41',
  Y = '#ffbf39',
  R = '#fa544f',
  I = '#fff5cf',
  M = '#34c9bc',
  L = '#c0a3ff';
const { sin, cos, PI, abs, max, min } = Math;
const clamp = (x: number) => min(1, max(0, x));
const E = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const H = (x: number) => sin(clamp(x) * PI);
const A = (n: number) => Array.from({ length: n }, (_, i) => i);
const tr = (x: number, y = 0, s = 1, r = 0) => `translate(${x} ${y}) rotate(${r}) scale(${s})`;
const star = 'M0 -28 Q4 -3 22 0 Q4 4 0 28 Q-4 3 -22 0 Q-4 -4 0 -28';
function Palette() {
  return (
    <defs>
      {Object.entries({
        sky: ['#52cfd8', '#ffeeae'],
        sunrise: ['#ff958c', '#ffde97'],
        night: ['#26215a', '#956fa3'],
        floor: ['#512341', '#bd4b58'],
        velvet: ['#ff5048', '#860f39'],
        stage: ['#090f37', '#47236a'],
        spot: ['#fff5bd', '#f2ad4b'],
        face: ['#fffef6', '#ffe6bd'],
        shade: ['#59358a', '#251942'],
        paver: ['#ffdfa2', '#ffc073'],
        poster: ['#3a246f', '#a13a69'],
      }).map(([id, c]) => (
        <linearGradient key={id} id={'sq' + id} x2="0" y2="1">
          <stop stopColor={c[0]} />
          <stop offset="1" stopColor={c[1]} />
        </linearGradient>
      ))}
      <radialGradient id="sqshine">
        <stop stopColor="#fff7b5" stopOpacity=".9" />
        <stop offset="1" stopColor="#ffbe59" stopOpacity="0" />
      </radialGradient>
      <pattern
        id="sqdots"
        patternUnits="userSpaceOnUse"
        width="9"
        height="9"
        patternTransform="rotate(24)"
      >
        <circle r="1.65" cx="4" cy="4" fill={K} opacity=".17" />
      </pattern>
      <g id="sqcloud" fill="#fff7d6">
        <path d="M-135 0 Q-131 -24 -78 -21 C-56 -74 -6 -57 1 -38 C26 -122 99 -73 95 -35 Q126 -37 145 0Z" />
        <path d="M-2 13h110m-175 1h33" fill="none" stroke="#fff7d6" strokeWidth="7" />
      </g>
      <g id="sqtree">
        <path d="M-29 -28C-132 -39 -44 -224 -4 -214S110 -34 13 -28" fill="#1a918f" />
        <path d="M-34 -31C-86 -68 -23 -231 5 -211Q59 -130 -34 -31" fill="#60c478" />
        <path d="M0 1v-140M0 -58l30 -34M0 -96l-21 -26" stroke={K} strokeWidth="9" fill="none" />
      </g>
    </defs>
  );
}
function Rays({ x, y, k = 1, c = Y }: { x: number; y: number; k?: number; c?: string }) {
  return (
    <g transform={tr(x, y, k)} fill={c} stroke={K} strokeWidth="3">
      <path d="M0 0L3 -44L20 -40Z M17 5L53 -32L64 -14Z M24 16L63 14L61 29Z" />
    </g>
  );
}
type Act = {
  x: number;
  y?: number;
  t: number;
  s?: number;
  dark?: boolean;
  face?: number;
  run?: number;
  walk?: boolean;
  reach?: number;
  arms?: number;
  lean?: number;
  tilt?: number;
  tap?: number;
  slide?: number;
  jump?: number;
  emotion?: string;
  shake?: number;
  spin?: number;
  flat?: number;
  look?: number;
  glow?: boolean;
  foot?: boolean;
  grip?: number;
};
function Kid({
  x,
  y = 541,
  t,
  s = 1,
  dark = false,
  face = 1,
  run,
  walk = false,
  reach = 0,
  arms = 0,
  lean = 0,
  tilt = 0,
  tap = 0,
  slide = 0,
  jump = 0,
  emotion = 'ok',
  shake = 0,
  spin = 1,
  flat = 0,
  look = 1,
  glow = false,
  foot = true,
  grip = 0,
}: Act) {
  const running = run !== undefined,
    b = sin(4 * t),
    phase = (2 * PI * (run ?? 0)) / (walk ? 136 : 198),
    swing = running ? cos(phase) : 0;
  const bounce = running ? abs(swing) * (walk ? 6 : 12) : b * 2 + 7 * tap;
  const col = dark ? '#261941' : K,
    rim = dark ? '#a781f0' : glow ? '#ffbd75' : K;
  const happy = emotion === 'happy',
    sad = emotion === 'sad',
    wow = emotion === 'wow',
    blink = (t + (dark ? 0.66 : 0)) % 3.11 < 0.12;
  const ankle = (side: number) => {
    const f = stride(run ?? 0, side, !walk);
    const dx = running ? f.x : side * (33 + slide * 27) + max(0, tap) * 25 * (side === 1 ? 1 : 0);
    const dy = running ? f.y : side === 1 ? -35 * tap - 20 * jump : -48 * jump;
    return (
      <g key={side}>
        <path
          d={`M0 ${-109 - bounce} Q${dx * 0.36 + max(0, -dy) * 0.85 + 8} ${-59 + dy * 0.6} ${dx} ${dy - 9}`}
          fill="none"
          stroke={rim}
          strokeWidth={dark || glow ? 21 : 16}
        />
        <path
          d={`M0 ${-109 - bounce} Q${dx * 0.36 + max(0, -dy) * 0.85 + 8} ${-59 + dy * 0.6} ${dx} ${dy - 9}`}
          fill="none"
          stroke={col}
          strokeWidth="15"
        />
        <g
          transform={tr(dx, dy, 1, running ? dy * 0.78 : -tap * 16)}
          stroke={dark ? L : K}
          strokeWidth="5"
        >
          <path d="M-11 -3 L-11 -17Q-6 -25 7 -18L25 -13Q36 -9 32 0H-10Z" fill={dark ? '#7346ab' : Y} />
          <path d="M-8 -3H30M6 -16l-2 5m10 -3l-2 4" stroke={dark ? L : '#fff8dc'} strokeWidth="4" />
        </g>
      </g>
    );
  };
  return (
    <g transform={tr(x, y, s)}>
      {foot && <ellipse cy="4" rx={82 - 25 * jump} ry="10" fill={K} opacity=".18" />}
      <g
        transform={`scale(${face * spin} ${1 - flat * 0.72}) skewX(${flat * -42}) translate(0 ${-jump * 125})`}
      >
        {ankle(-1)}
        {ankle(1)}
        <g transform={`translate(0 ${-109 - bounce}) rotate(${lean + (running ? (walk ? 5 : 14) : 0)})`}>
          {[-1, 1].map((side) => {
            const fwd = side === 1 ? reach : 0;
            const x1 = running ? side * swing * 55 - 13 : side * (50 + arms * 16) + fwd * 18;
            const y1 = running ? -9 - abs(swing) * 18 : -32 - 74 * arms - 30 * fwd;
            const hand = side === 1 ? grip : 0;
            const x2 = hand
              ? (659 - x) / (face * s)
              : running
                ? side * swing * (walk ? 44 : 84) + 17
                : side * (41 + arms * 59) + fwd * 85;
            const y2 = hand
              ? (357 - y) / s + 109 + bounce
              : -1 -
                arms * 156 -
                fwd * 71 -
                (running ? (walk ? 7 : 34) + 24 * side * swing : 0) +
                shake * sin(t * 44) +
                b * 3;
            const d = `M0 -67Q${x1} ${y1} ${x2} ${y2}`;
            return (
              <g key={side}>
                <path d={d} fill="none" stroke={rim} strokeWidth={dark || glow ? 20 : 15} />
                <path d={d} fill="none" stroke={col} strokeWidth="14" />
                <circle cx={x2} cy={y2} r="10" stroke={rim} strokeWidth="4" fill={col} />
              </g>
            );
          })}
          <path d="M0 0V-96" stroke={rim} strokeWidth="23" />
          <path d="M0 0V-96" stroke={col} strokeWidth="17" />
          <path
            d={`M-13 -91 Q-46 ${-80 + b * 19} -74 -77T-137 ${-70 + sin(t * 8) * 14}l14 14 -16 12 Q-84 ${-23 + b * 9} -17 -68Z`}
            fill={dark ? '#513179' : R}
            stroke={rim}
            strokeWidth="5"
          />
          <g transform={`translate(0 -161) rotate(${tilt + b * 2})`}>
            <g transform={tr(-36, -72, 1, sin(t * 6) * 8)}>
              <circle r="35" cy="-13" stroke={rim} strokeWidth="6" fill={col} />
              <path
                d="M-33 -14Q-28 -40 -5 -37"
                stroke={dark ? '#765599' : '#5e4b68'}
                strokeWidth="6"
                fill="none"
              />
              <path d="M-28 13l51 -16" stroke={dark ? L : Y} strokeWidth="13" />
            </g>
            <circle r="73" fill={dark ? 'url(#sqshade)' : 'url(#sqface)'} stroke={rim} strokeWidth="8" />
            <path
              d="M-63 -27 Q-26 -72 26 -60"
              stroke={dark ? '#8154aa' : 'white'}
              strokeWidth="8"
              fill="none"
              opacity=".8"
            />
            <g
              transform={tr(14 * look, 4 + max(0, tilt * 0.18))}
              fill={dark ? '#fff4ad' : K}
              stroke={dark ? '#ffefc1' : K}
              strokeWidth="5"
            >
              {[-1, 1].map((q) => (
                <g key={q} transform={tr(q * 26)}>
                  {blink || happy ? (
                    <path d={happy ? 'M-8 1Q0 -13 9 1' : 'M-7 0h14'} fill="none" />
                  ) : (
                    <ellipse rx="5.6" ry={wow ? 14 : 10} />
                  )}
                  {(sad || wow) && (
                    <path d={`M-10 ${-26 - q * 5}Q0 -29 10 ${-26 + q * 5}`} fill="none" />
                  )}
                  {!dark && <ellipse cx={q * 8} cy="21" rx="13" ry="7" fill="#ff9e81" stroke="none" />}
                </g>
              ))}
              {wow ? (
                <ellipse cy="26" rx="6" ry="8" />
              ) : happy ? (
                <path d="M-14 19H15Q4 48 -14 19Z" />
              ) : (
                <path d={sad ? 'M-9 29q9 -9 18 0' : 'M-9 21q10 10 20 -1'} fill="none" />
              )}
            </g>
          </g>
          <rect
            x="-32"
            y="-98"
            rx="10"
            width="65"
            height="23"
            fill={dark ? '#7346a7' : R}
            stroke={rim}
            strokeWidth="5"
          />
        </g>
      </g>
    </g>
  );
}
function Town({
  t,
  offset = 0,
  dawn = false,
  night = 0,
  lamp = false,
}: {
  t: number;
  offset?: number;
  dawn?: boolean;
  night?: number;
  lamp?: boolean;
}) {
  return (
    <>
      <rect width="1280" height="720" fill={dawn ? 'url(#sqsunrise)' : 'url(#sqsky)'} />
      <circle cx="948" cy="157" r="212" fill="url(#sqshine)" />
      <circle cx="948" cy="157" r="87" fill="#fff7cb" />
      <g opacity=".88">
        {A(4).map((j) => (
          <use
            key={j}
            href="#sqcloud"
            transform={tr(
              ((j * 465 + 120 - t * 7 - offset * 0.12 + 18000) % 1800) - 190,
              113 + (j % 3) * 58,
              0.76 + (j % 2) * 0.31,
            )}
          />
        ))}
      </g>
      <g transform={tr(-((offset * 0.32) % 1380))}>
        {A(27).map((i) => {
          const h = 106 + (((i * 71) % 165) % 147);
          return (
            <g key={i} transform={tr(i * 115, 464 - h)}>
              <path d={`M0 245V0H27V-17H65V0H119V245`} fill={['#89cbc1', '#a7d8c3', '#75b8bb'][i % 3]} />
              <path
                d="M20 26h18m15 0h18m17 0h13M20 52h18m15 0h18m17 0h13"
                stroke="#e3f1cd"
                strokeWidth="12"
              />
            </g>
          );
        })}
      </g>
      <g transform={tr(-offset % 1700)}>
        {A(10).map((i) => (
          <g key={i} transform={tr(i * 340, 457, 1)}>
            <use href="#sqtree" transform={tr(40, 0, 0.75 + (i % 3) * 0.09)} />
            <g transform={tr(210, 0, i % 3 === 2 ? 0.82 : 1)} stroke="#85536a" strokeWidth="5">
              <path
                d="M-103 0V-154L-10 -225L103 -154V0Z"
                fill={['#ffc066', '#ff9677', '#ffe29d', '#ffcb87', '#99dbbd'][i % 5]}
              />
              <path
                d="M-122 -143L-11 -239L121 -150L110 -136L-10 -215L-111 -125Z"
                fill={['#c55055', '#2f8b92', '#ed6253'][i % 3]}
              />
              <rect x="-24" y="-79" width="51" height="79" rx="18" fill="#438a97" />
              {[-1, 1].map((q) => (
                <g key={q} transform={tr(q * 64, -91)}>
                  <rect x="-19" y="-27" width="38" height="55" rx="6" fill="#fef1c4" />
                  <path d="M-19 1H19M0 -27V29" />
                </g>
              ))}
              <circle cy="-158" r="19" fill="#ffefb1" />
            </g>
          </g>
        ))}
      </g>
      <g fill="none" stroke="#26647b" strokeWidth="5" opacity=".73">
        {A(3).map((i) => (
          <path
            key={i}
            transform={tr(565 + i * 60 - ((t * 31) % 320), 111 + (i % 2) * 27, 1 - i * 0.12)}
            d={`M-19 ${-8 + 6 * sin(t * 6 + i)}Q-8 -9 0 4Q4 -8 19 ${-10 + 6 * sin(t * 6 + i)}`}
          />
        ))}
      </g>
      <rect y="378" width="1280" height="75" fill="url(#sqdots)" opacity=".54" />
      <path
        fill="#29a294"
        d="M0 459V410Q36 375 76 422Q96 347 159 395T291 392T420 424T542 405T663 419T810 406T966 415T1150 403T1280 389V469Z"
      />
      <path d="M0 449H1280V720H0Z" fill="url(#sqpaver)" />
      <path d="M0 450H1280M0 581H1280" stroke="#9b6058" strokeWidth="6" />
      <path d="M0 593H1280V720H0Z" fill="#805c78" />
      <path d="M0 588H1280" stroke="#ffad66" strokeWidth="10" />
      <path
        d="M-320 651H1650"
        stroke="#ffdf9a"
        strokeWidth="16"
        strokeDasharray="138 165"
        strokeDashoffset={offset * 1.3}
      />
      <g opacity=".33" stroke="#ae6042" strokeWidth="4">
        {A(9).map((i) => (
          <path key={i} d={`M${-180 + i * 222 - (offset % 222)} 452l-38 127`} />
        ))}
      </g>
      <rect width="1280" height="720" fill="url(#sqnight)" opacity={night * 0.77} />
      {lamp && (
        <g>
          <path
            d="M883 510V173Q883 106 815 106H697Q645 106 645 141"
            fill="none"
            stroke={K}
            strokeWidth="19"
          />
          <path d="M581 167Q640 72 706 167Z" fill={K} />
          <path d="M618 167a26 26 0 0 0 53 0" fill={I} />
          <g opacity={night}>
            <path d="M594 166L412 542H873L692 166Z" fill={I} opacity=".47" />
            <ellipse cx="641" cy="542" rx="232" ry="31" fill="#ffe695" />
          </g>
        </g>
      )}
    </>
  );
}
function Bus({
  x,
  t,
  passenger,
  move = 0,
}: {
  x: number;
  t: number;
  passenger?: React.ReactNode;
  move?: number;
}) {
  return (
    <g transform={tr(x, 542 + sin(t * 9) * 1.4)} stroke={K} strokeWidth="8">
      <ellipse cy="7" rx="431" ry="20" fill={K} opacity=".18" stroke="none" />
      <rect x="-408" y="-405" width="816" height="358" rx="70" fill={R} />
      <path d="M-404 -155V-315H405V-155Z" fill="#fff2bb" strokeWidth="0" />
      <rect x="-374" y="-348" height="211" width="566" rx="29" fill="#254569" />
      <rect x="218" y="-347" height="211" width="159" rx="30" fill="#254569" />
      <clipPath id="sqwindow">
        <rect x="-370" y="-344" height="203" width="558" rx="27" />
      </clipPath>
      <g clipPath="url(#sqwindow)" stroke="none">
        {passenger}
        <path
          d="M-328 -347l-135 219h48l135 -219h23l-135 219h14l135 -219M112 -351L-24 -130H46L178 -351"
          opacity=".12"
          fill="#d6fff5"
        />
      </g>
      <rect x="194" y="-396" width="96" height="74" rx="15" fill={K} />
      <text
        x="242"
        y="-340"
        textAnchor="middle"
        fill={Y}
        stroke="none"
        fontSize="60"
        fontFamily="Fredoka"
        fontWeight="600"
      >
        7
      </text>
      <path d="M-378 -104H381" stroke={Y} strokeWidth="20" />
      <path d="M-421 -56H417" strokeWidth="23" />
      <circle cx="395" cy="-106" r="19" fill={I} />
      {[-267, 265].map((q) => (
        <g key={q} transform={tr(q, -52, 1, move * 0.88)}>
          <circle r="58" fill={K} />
          <circle r="33" fill="#e9d8c2" />
          <circle r="13" fill={Y} />
          <path d="M-15 0H-23M15 0H23" />
        </g>
      ))}
    </g>
  );
}
function Theater({ t }: { t: number }) {
  return (
    <g transform={tr(680, 0)} stroke={K} strokeWidth="8">
      <path d="M-408 459V62H408V459" fill="#aa3750" />
      <path d="M-361 459V40H361V459" fill="#f47557" />
      <path d="M-336 480L-310 435H311L336 480Z" fill="#b06158" />
      <rect x="-271" y="156" width="542" height="296" fill={K} />
      {[-1, 1].map((q) => (
        <g key={q} transform={tr(q * 91)}>
          <rect x="-77" y="245" width="154" height="200" fill="#20556b" />
          <path d="M-56 270h116l-120 126Z" fill="#4e9c9c" stroke="none" />
          <path d="M46 333v62" stroke={Y} strokeWidth="12" />
        </g>
      ))}
      <path d="M-414 102L-192 86L0 4L192 86L414 102V234H-414Z" fill={Y} />
      <path d="M-385 127L-173 112L0 39L175 112L385 127V208H-385Z" fill={K} />
      <path d={star} transform={tr(0, 76, 1.44)} fill={Y} stroke="none" />
      <text
        y="184"
        fontFamily="Fredoka"
        fontWeight="600"
        fontSize="88"
        textAnchor="middle"
        fill={I}
        stroke="none"
      >
        STAR THEATER
      </text>
      {A(25).map((i) => (
        <circle
          key={i}
          r="7"
          cy="222"
          cx={i * 32 - 384}
          stroke="none"
          fill={i % 3 === Math.floor(t * 6) % 3 ? '#ff9a4a' : 'white'}
        />
      ))}
    </g>
  );
}
function Poster({ t, reveal }: { t: number; reveal: number }) {
  return (
    <g transform={tr(640 + 188 * (1 - reveal), 337, 1.02, -4 + 4 * reveal)}>
      <rect x="-475" y="-315" width="950" height="590" rx="20" fill={K} />
      <rect
        x="-461"
        y="-301"
        width="922"
        height="562"
        rx="12"
        stroke={I}
        strokeWidth="13"
        fill="url(#sqposter)"
      />
      {A(16).map((i) => (
        <path
          key={i}
          d={star}
          fill={Y}
          opacity=".8"
          transform={tr(((i * 363) % 820) - 402, ((i * 127) % 370) - 127, 0.25 + (i % 3) * 0.18)}
        />
      ))}
      <path d="M-427 -160V-254H426V-160Z" fill={Y} />
      <text y="-184" fontFamily="Fredoka" textAnchor="middle" fontWeight="600" fontSize="75" fill={K}>
        ONE NIGHT ONLY
      </text>
      <ellipse cx="169" cy="191" rx="157" ry="24" fill={L} />
      <Kid t={0.3} x={164} s={0.85} y={190} reach={1} face={-1} dark emotion="happy" lean={8} tap={1} />
      <g opacity={reveal}>
        <ellipse cx="-169" cy="191" rx="157" ry="24" fill={Y} />
        <text
          x="-172"
          y="149"
          fontFamily="Fredoka"
          fontWeight="600"
          textAnchor="middle"
          fill={I}
          fontSize="360"
        >
          ?
        </text>
        <path d={star} transform={tr(-332, -32, 1.2 + sin(t * 5) * 0.2)} fill={Y} />
      </g>
    </g>
  );
}
function Stage({
  t,
  open = 1,
  second = 0,
  duet = 0,
}: {
  t: number;
  open?: number;
  second?: number;
  duet?: number;
}) {
  return (
    <>
      <rect width="1280" height="720" fill="url(#sqstage)" />
      {A(32).map((i) => (
        <path
          key={i}
          d={star}
          transform={tr(
            96 + ((i * 457) % 1110),
            22 + ((i * 347) % 399),
            0.09 + 0.13 * (1 + sin(2 * t + i)),
          )}
          fill={i % 3 ? L : Y}
        />
      ))}
      <path d="M0 456H1280V720H0Z" fill="url(#sqfloor)" />
      <g stroke={K} opacity=".42" strokeWidth="3">
        {A(22).map((i) => (
          <path key={i} d={`M${640 + 82 * (i - 11)} 457l${(i - 11) * 79} 300`} />
        ))}
      </g>
      <path d="M0 573H1280V650H0Z" fill="#421834" />
      <path d="M0 575H1280" stroke="#ec8956" strokeWidth="8" />
      {A(20).map((i) => (
        <g key={i} transform={tr(31 + 64 * i, 604)}>
          <circle r="26" fill="url(#sqshine)" />
          <circle r="9" fill="#fff2b3" />
        </g>
      ))}
      {[-1, 1].map((q) => (
        <g key={q} transform={`translate(${640 + q * 218} 0)`} opacity={q === 1 ? 1 : second}>
          <path d={`M${q * 94} -10L-199 538H199L${q * 166} -10Z`} fill="url(#sqspot)" opacity=".28" />
          <ellipse cy="535" rx="203" ry="43" fill={q === 1 ? '#ffbd75' : '#ffef99'} opacity=".78" />
          <ellipse cy="525" rx="228" ry="70" fill="url(#sqshine)" />
        </g>
      ))}
      {duet > 0 && (
        <g opacity={duet}>
          <path d="M552 -10L250 538H1030L726 -10Z" fill="#fff2c0" opacity=".19" />
          <ellipse cx="640" cy="538" rx="393" ry="36" fill="#ffedac" opacity=".72" />
        </g>
      )}
      {A(24).map((i) => (
        <circle
          key={i}
          cx={250 + ((i * 293) % 766) + 11 * sin(t + i)}
          cy={511 - ((i * 77 + t * 34) % 484)}
          r={1.5 + (i % 3)}
          fill={I}
          opacity={0.38 + 0.25 * sin(i + t)}
        />
      ))}
      {[-1, 1].map((q) => (
        <g key={q} transform={`translate(${640 + q * (open * 481 - 10)} 0) scale(${q} 1)`}>
          <path
            d="M-32 -4Q-24 233 52 298Q-23 473 -25 583H754V-5Z"
            fill="url(#sqvelvet)"
            stroke="#691733"
            strokeWidth="8"
          />
          {A(11).map((i) => (
            <path
              key={i}
              d={`M${54 + i * 69} -4Q${5 + i * 64} 190 ${86 + i * 64} 301Q${38 + i * 66} 428 ${33 + i * 64} 577`}
              stroke="#660f38"
              strokeWidth="27"
              opacity=".56"
              fill="none"
            />
          ))}
          <path d="M55 285L287 333" stroke={Y} strokeWidth="27" />
          <circle cx="64" cy="286" r="24" stroke="#b05342" strokeWidth="6" fill={Y} />
        </g>
      ))}
      <path
        d="M-20 -5Q151 198 360 17Q647 119 922 17Q1150 192 1300 -9V-35H-20Z"
        fill="url(#sqvelvet)"
        stroke={Y}
        strokeWidth="7"
      />
    </>
  );
}
function Audience({ t, cough = 0 }: { t: number; cough?: number }) {
  return (
    <>
      <rect width="1280" height="720" fill="url(#sqstage)" />
      {A(3).map((i) => (
        <g key={i} transform={tr(60 - (i % 2) * 106, 147 + 191 * i, 0.87 + i * 0.13)}>
          {A(9).map((j) => (
            <g
              key={j}
              transform={tr(j * 210, 2 * sin(3 * t + j + i) + (i === 0 && j === 5 ? 22 * cough : 0))}
            >
              <rect
                x="-98"
                y="-82"
                width="193"
                height="215"
                rx="67"
                fill="#ad3155"
                stroke="#631943"
                strokeWidth="10"
              />
              <circle
                r="60"
                fill={['#9e83bb', '#db937e', '#7c78aa', '#eeb07c'][(j + i) % 4]}
                stroke={K}
                strokeWidth="8"
              />
              <path d="M-51 -37Q-44 -82 12 -66Q50 -61 58 -24Q15 -23 -19 -42Z" fill={K} />
              <path d="M-21 0v10M21 0v10" stroke={K} strokeWidth="12" />
              <ellipse cy="31" rx="10" ry={i === 0 && j === 5 ? 5 + 12 * cough : 4} fill={K} />
              <path d="M-62 123Q-47 55 0 60Q55 56 62 123" fill={K} />
              {i === 0 && j === 5 && cough > 0.02 && <Rays x={71} y={9} k={cough * 1.4} />}
            </g>
          ))}
        </g>
      ))}
    </>
  );
}
const tapAt = (u: number, b = 0.5) => H((u + 0.26) / 0.26) + H((u - b + 0.26) / 0.26);
function DanceMarks({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={tr(x, y, k)} opacity={k} fill="none" stroke={Y} strokeWidth="6">
      <path d="M-30 -16l-19 -26m10 39l-36 -6m158 -8l21 -29m-13 42l34 -8" />
    </g>
  );
}
type Scene = {
  shot: string;
  t: number;
  u: number;
  p: number;
  cue?: number;
  state: Record<string, string>;
};
export function Shadow({ shot, t, u, p, cue, state }: Scene) {
  const key = shot.slice(7),
    has = (...names: string[]) => names.includes(key);
  const e = u - (cue ?? 1),
    view = (x: number, y: number, z: number) => `translate(640 360) scale(${z}) translate(${-x} ${-y})`;
  const hero = (x: number, opts: Partial<Act> = {}) => <Kid {...{ t, x, ...opts }} />;
  const shade = (x: number, opts: Partial<Act> = {}) => <Kid dark face={-1} {...{ t, x, ...opts }} />;
  let scene: React.ReactNode;
  if (has('quit', 'loose')) {
    const a = key === 'loose' ? E((e + 0.9) / 1.15) : 0;
    const sx = key === 'quit' ? 831 : 473 + 369 * a;
    scene = (
      <>
        <Town t={t} />
        {key === 'quit' && (
          <g transform={tr(349, 256, 0.91 + H(p) * 0.055, -6)} opacity={1 - E((p - 0.85) / 0.15)}>
            {['MY', 'SHADOW', 'QUIT!'].map((word, j) => (
              <g
                key={word}
                transform={tr(0, j === 0 ? -85 : j === 1 ? 14 : 141, 1 + H((u - 0.12 * j) * 2) * 0.06)}
              >
                {[13, 0].map((k) => (
                  <text
                    key={k}
                    y={k}
                    fontFamily="Fredoka"
                    textAnchor="middle"
                    fontSize={[99, 124, 159][j]}
                    fontWeight="600"
                    stroke={K}
                    strokeWidth="17"
                    paintOrder="stroke"
                    fill={k ? K : [I, '#dab6ff', Y][j]}
                  >
                    {word}
                  </text>
                ))}
              </g>
            ))}
            <path d="M-177 175Q-55 153 187 177" fill="none" stroke={R} strokeWidth="14" />
          </g>
        )}
        {shade(sx, {
          flat: 1 - a,
          s: 0.98,
          face: 1,
          arms: H((e + 0.48) / 1.15),
          emotion: 'happy',
          lean: 12 * (1 - a),
        })}
        {hero(key === 'quit' ? 834 : 447, {
          s: key === 'quit' ? 1.13 : 1,
          emotion: e > 0 || a > 0 ? 'wow' : 'ok',
          tilt: 13 * E(e + 0.4),
          arms: 0.28 * H(e + 0.25),
        })}
        {key === 'loose' && state.shadow !== 'free' && (
          <path
            d={`M468 535Q${(468 + sx) / 2} 563 ${sx} 536`}
            stroke="#492e75"
            strokeWidth="11"
            fill="none"
          />
        )}
        {e > -0.15 && (
          <Rays
            x={key === 'quit' ? 932 : 569}
            y={key === 'quit' ? 177 : 286}
            k={1.4 * H((e + 0.15) / 1.15)}
          />
        )}
      </>
    );
  } else if (has('bow', 'chase', 'street', 'taps', 'marquee')) {
    const board = key === 'bow',
      close = has('taps', 'street'),
      marquee = key === 'marquee',
      drive = key === 'chase';
    const bx = board
      ? 914 + 785 * E((u - 3.35) / 1.7)
      : marquee
        ? 600 + 1530 * E((u - 0.38) / 2.83)
        : drive
          ? 874 + 753 * p
          : 720;
    const ride = close ? u * 118 : drive ? u * 209 : 0;
    const entry = E((u - 1.46) / 1.25);
    const step = key === 'taps' ? e : -1;
    const passenger = (
      <>
        {shade(board ? -101 : 10 - 186 * E((step - 1) / 0.76), {
          s: 0.5,
          y: -145,
          face: -1,
          emotion: 'happy',
          tap: tapAt(step),
          slide: H((step - 1) / 0.66),
          arms: step < -0.3 ? 0.38 : 0.55 + 0.24 * sin(6 * t),
          foot: false,
        })}
      </>
    );
    scene = (
      <g transform={close ? view(617, 297, key === 'taps' ? 2.27 : 1.04 + 1.23 * E(p)) : undefined}>
        <Town t={t} offset={ride} />
        {marquee && <Theater t={t} />}
        {marquee &&
          hero(206 + 117 * p, { walk: true, run: (117 * p) / 0.73, s: 0.73, emotion: 'wow', tilt: -13 })}
        <Bus
          x={bx}
          t={t}
          move={ride + bx}
          passenger={!marquee && (!board || entry > 0.9) ? passenger : null}
        />
        {board && (
          <>
            {hero(169, { s: 0.83, emotion: 'wow', reach: E(p * 2) })}
            {entry < 0.91 &&
              shade(441 + 372 * entry, {
                lean: 54 * H((u - 0.25) / 1.36),
                s: 0.92 - entry * 0.4,
                y: 541 - 144 * entry,
                jump: H(entry),
                face: entry > 0.02 ? 1 : -1,
                emotion: 'happy',
                arms: H(entry),
              })}
          </>
        )}
        {drive && hero(120 + 520 * p, { s: 1.03, run: p * 1240, emotion: 'sad' })}
        {key === 'taps' && (
          <DanceMarks x={726} y={394} k={0.5 * (H(step / 0.34) + H((step - 0.5) / 0.34))} />
        )}
      </g>
    );
  } else if (has('lone', 'sun', 'jump')) {
    const up = H((u - 0.24) / 0.91),
      lamp = key === 'sun';
    scene = (
      <>
        <Town t={t} night={lamp ? E((u - 1.89) / 0.42) : key === 'jump' ? 0.12 : 0} lamp={lamp} />
        {hero(645, {
          s: 1.04,
          emotion: key === 'jump' && p < 0.45 ? 'wow' : 'sad',
          tilt: 20 * E(u - 1.6),
          look: cos(u * 3),
          arms: key === 'jump' ? up : 0.32 + 0.33 * H(p),
          tap: key === 'lone' ? H(p * 2) : 0,
          jump: key === 'jump' ? up : 0,
          foot: false,
        })}
        {key === 'lone' && (
          <text
            x="788"
            y={238 + 11 * sin(4 * t)}
            fontSize="140"
            fontFamily="Fredoka"
            stroke={K}
            strokeWidth="8"
            fill={I}
            fontWeight="600"
          >
            ?
          </text>
        )}
        {key === 'jump' && <DanceMarks x={643} y={535} k={1.3 * H((u - 1.15) / 0.72)} />}
      </>
    );
  } else if (has('memory', 'haste', 'lesson', 'dawn', 'stop', 'follow')) {
    const hurry = has('haste', 'lesson'),
      home = key === 'dawn',
      stop = key === 'stop',
      go = key === 'follow';
    const dist = hurry
      ? E((e - 0.02) / 2.65) * 920
      : home
        ? u * 81
        : stop
          ? 150 * E(u / 1.1)
          : go
            ? max(0, e) * 200
            : 0;
    const hx = hurry
      ? 720 + dist * 0.67
      : home
        ? 392 + u * 42
        : stop
          ? 396 + dist
          : go
            ? 536 + max(0, e - 0.82) * 100
            : 824;
    const rise = stop ? E((u - 1.35) / 1.44) : 0;
    const sx = hurry
      ? 405 + E((e - 0.3) / 2.65) * 852
      : home
        ? hx
        : stop
          ? hx + rise * 277
          : go
            ? 814 + max(0, e) * 91
            : 464 - 116 * E(e - 1);
    const sz = home ? 1 : stop ? 1 - rise : 0;
    const dh = go ? max(0, e - 0.82) * 206 : dist;
    scene = (
      <>
        <Town t={t} offset={dist * 0.64} dawn />
        {!home && (
          <g transform={tr(186 - dist * 0.54, 0)}>
            <path d="M0 479V106" stroke={K} strokeWidth="15" />
            <path d="M-113 90h216l53 48 -53 48h-216Z" fill={Y} stroke={K} strokeWidth="7" />
            <text x="-91" y="155" fontFamily="Fredoka" fontWeight="600" fill={K} fontSize="51">
              SCHOOL
            </text>
          </g>
        )}
        {hurry && (
          <path
            d={`M${sx + 4} 447 Q${(hx + sx) / 2} ${530 - 82 * E(e)} ${hx} 448`}
            stroke={K}
            strokeWidth="11"
            fill="none"
          />
        )}
        {shade(sx, {
          flat: sz,
          face: 1,
          reach: hurry || key === 'memory' ? 1 : 0,
          run: home || (go && e > 0) || (hurry && e > 0.35) ? max(0, dist) : undefined,
          walk: !hurry,
          emotion: hurry ? 'sad' : 'happy',
          tap: key === 'memory' ? tapAt(e) : 0,
          arms: go && e < 0.1 ? 0.46 : 0,
        })}
        {hero(hx, {
          run: dh > 0 && (!stop || u < 1.1) ? dh : undefined,
          walk: !hurry,
          tilt: stop ? 9 : 0,
          emotion: hurry ? 'sad' : go ? 'happy' : 'ok',
          arms: stop ? 0.32 * E(u - 1) : 0,
        })}
        {go && (
          <g opacity={E(e - 0.5)}>
            <path d={star} transform={tr(747, 181, 1 + sin(t * 5) * 0.2)} fill={I} />
            <path d={star} transform={tr(797, 132, 0.63)} fill={Y} />
          </g>
        )}
      </>
    );
  } else if (has('poster', 'name')) {
    scene = (
      <>
        <rect width="1280" height="720" fill="#ab4759" />
        {A(12).map((i) => (
          <path
            key={i}
            d={`M0 ${i * 70}H1280m${-100 - (i % 2) * 90} 0v70m-870 -70v70`}
            stroke="#813952"
            strokeWidth="8"
            fill="none"
          />
        ))}
        <Poster t={t} reveal={key === 'name' ? E((u - 0.7) / 1.57) : 0} />
      </>
    );
  } else if (has('seats', 'aisle')) {
    const walk = key === 'aisle',
      x = 161 + 1000 * p;
    scene = (
      <>
        <Audience t={t} cough={walk ? 0 : H(e / 0.47) + 0.7 * H((e - 0.41) / 0.45)} />
        {hero(walk ? x : 445, {
          y: walk ? 567 : 709,
          s: walk ? 0.91 : 1.44,
          run: walk ? 1000 * p : undefined,
          walk: true,
          tilt: -9,
          emotion: 'wow',
          arms: 0,
        })}
        {A(6).map((i) => (
          <g key={i} transform={tr(i * 241 + 42, 673)}>
            <rect
              x="-114"
              y="-111"
              rx="51"
              width="225"
              height="223"
              fill="#702347"
              stroke={K}
              strokeWidth="9"
            />
            <circle r="78" cy="-106" fill={K} />
          </g>
        ))}
        {walk && (
          <g transform={tr(591, 505, 1, 20 * H((e - 0.1) / 0.78))}>
            <path d="M-58 -50L-42 65H42L58 -50Z" stroke={K} strokeWidth="7" fill={I} />
            <path d="M-33 -49L-26 59M0 -49V59M33 -49L26 59" stroke={R} strokeWidth="17" />
            {A(19).map((i) => (
              <circle
                key={i}
                r={14}
                cx={((i * 83) % 100) - 50 + ((i % 3) - 1) * 90 * H((e - 0.18) / 1.1)}
                cy={-47 - (i % 4) * 11 - (76 + i * 7) * H((e - 0.18) / 1.1)}
                fill={I}
                stroke={Y}
                strokeWidth="3"
              />
            ))}
          </g>
        )}
      </>
    );
  } else if (key === 'stage') {
    const v = u + 0.05,
      stairs = E((v - 0.18) / 0.62) + E((v - 1.18) / 0.62) + E((v - 2.18) / 0.62);
    scene = (
      <>
        <Stage t={t} second={1} />
        <path d="M0 554H331V495H545V436H759V377H1280V720H0Z" fill="#722b4b" stroke={Y} strokeWidth="9" />
        {hero(204 + 214 * stairs + max(0, u - 3) * 103, {
          y: 546 - 59 * stairs,
          s: 0.85,
          run: stairs * 210 + max(0, u - 3) * 100,
          walk: true,
          glow: true,
          tilt: -8,
        })}
        {A(3).map((i) => (
          <DanceMarks key={i} x={409 + i * 214} y={481 - 59 * i} k={H((e - i) / 0.54)} />
        ))}
      </>
    );
  } else {
    const door = key === 'door',
      reach = key === 'hand',
      empty = key === 'space',
      shaky = key === 'shake',
      recall = key === 'partner',
      meet = key === 'meet',
      mistake = key === 'misstep',
      laugh = key === 'laugh',
      retry = key === 'retry',
      spin = key === 'duet',
      bow = key === 'ovation';
    const pair = has('meet', 'misstep', 'laugh', 'retry', 'duet', 'ovation'),
      open = E((u - 0.53) / 2.54);
    const beat = key === 'again' ? 0.85 : 0.5,
      step = has('again', 'solo', 'misstep', 'retry', 'duet');
    const slide = step ? E((e - 2 * beat) / 0.68) : 0;
    const rot = spin ? 2 * PI * E((u - 3.08) / 2.61) : 0;
    const linked = spin ? E((u - 2.62) / 0.58) : 0;
    const hands = reach ? E(u / 1.46) : has('space', 'shake', 'partner') ? 1 : meet ? 1 : linked;
    const curve = bow
      ? 41 * H((u - 0.49) / 1.92)
      : laugh
        ? (43 + 7 * sin(u * 15)) * H((u - 0.26) / 3.7)
        : 0;
    const sx = pair
      ? meet
        ? 766
        : mistake
          ? 766 + 184 * slide
          : laugh
            ? 896
            : retry
              ? 937 - 146 * slide
              : spin
                ? 893 - 108 * slide + 126 * (cos(rot) - 1)
                : 780
      : step
        ? 962 - 161 * slide
        : 801;
    const hx = meet
      ? 228 + 286 * E(u / 2.12)
      : mistake
        ? 514 - 184 * slide
        : laugh
          ? 381
          : retry
            ? 506 - 146 * E((e - 1.18) / 0.71)
            : spin
              ? 483 - 102 * slide + 278 * linked - 126 * cos(rot) + 126 * (1 - linked)
              : 500;
    const tap = step ? tapAt(e, beat) : 0;
    const zz = shaky ? 1.53 : reach ? 1.29 : laugh ? 1.14 : 1;
    const join = linked * (1 - 0.89 * abs(sin(rot)) ** 2);
    const kid1 = hero(hx, {
      glow: true,
      grip: linked > 0.99 ? 1 : 0,
      reach: meet ? E((u - 1.24) / 0.89) : join,
      arms: spin
        ? 0.45 * (1 - linked) + 0.65 * linked * abs(sin(rot))
        : bow
          ? 0.9 * (1 - H((u - 0.49) / 1.92))
          : laugh
            ? 0.2
            : 0,
      run: meet && u < 2.1 ? hx : undefined,
      walk: true,
      face: cos(rot) < 0 ? -1 : 1,
      s: 1 - 0.1 * sin(rot),
      y: 537 - 30 * sin(rot),
      lean: bow ? -0.87 * curve : curve * 0.76,
      emotion: mistake && slide > 0.5 ? 'wow' : meet ? 'ok' : 'happy',
      tap: retry ? tapAt(e - 0.18) : tap,
      slide: step ? H((e - 1) / 0.8) : 0,
    });
    const kid2 = shade(sx, {
      grip: linked > 0.99 ? 1 : 0,
      face: cos(rot) < 0 ? 1 : -1,
      reach: spin ? join : hands,
      shake: shaky ? 9 * H(p) : 0,
      y: 537 + 30 * sin(rot),
      s: 1 + 0.1 * sin(rot),
      tap,
      arms: bow
        ? 0.8 * (1 - H((u - 0.49) / 1.92))
        : step
          ? 0.45 * (1 - linked) + 0.65 * linked * abs(sin(rot))
          : 0,
      tilt: shaky ? 13 * E(e) : 0,
      lean: curve,
      slide: step ? H((e - 2 * beat) / 0.75) : 0,
      emotion:
        shaky || empty || key === 'again'
          ? 'sad'
          : mistake && slide > 0.6
            ? 'wow'
            : pair
              ? 'happy'
              : 'ok',
    });
    scene = (
      <g transform={view(shaky ? 713 : reach ? 715 : 640, shaky ? 365 : 360, zz)}>
        <Stage
          t={t}
          open={door ? open : 1}
          second={empty ? E(e * 2.5) : pair || recall || shaky || key === 'again' ? 1 : 0}
          duet={pair ? 1 : 0}
        />
        {door && <g opacity={E((u - 2.52) / 0.7)}>{kid2}</g>}
        {!door && (
          <>
            {pair && sin(rot) >= 0 && kid1}
            {kid2}
            {pair && sin(rot) < 0 && kid1}
          </>
        )}
        {recall && (
          <g opacity={0.67 * E(u / 1.6)}>
            {hero(441, { reach: 1, glow: true, emotion: 'happy' })}
            <path d={star} transform={tr(302, 238, 1.5)} fill={Y} />
          </g>
        )}
        {step && <DanceMarks x={sx} y={523} k={H(e / 0.27) + H((e - beat) / 0.27)} />}
        {mistake && slide > 0.85 && (
          <>
            <Rays x={hx + 89} y={249} />
            <Rays x={sx + 89} y={249} />
          </>
        )}
        {meet && state.partner === 'found' && (
          <path d={star} transform={tr(640, 356, 1.68 * H(e / 0.92))} fill={Y} />
        )}
        {shaky && (
          <g stroke={L} strokeWidth="6" fill="none" transform={tr(657, 352 + 4 * sin(44 * t))}>
            <path d="M-28 -27q-22 33 0 55M-40 -40q-30 42 0 80" />
          </g>
        )}
        {spin && (
          <g opacity={H((u - 3.1) / 2.66)}>
            {A(15).map((i) => (
              <path
                key={i}
                d={star}
                transform={tr(
                  655 + 269 * cos(rot * 2 + i * 2.4),
                  348 + sin(i * 3.77 + rot) * 181,
                  0.22 + 0.45 * abs(sin(i + rot)),
                )}
                fill={I}
              />
            ))}
          </g>
        )}
        {bow && (
          <>
            {A(60).map((i) => (
              <rect
                key={i}
                width="10"
                height="23"
                transform={tr(
                  ((i * 151) % 1240) + 20 * sin(t * 6 + i),
                  ((u * 246 + i * 317) % 842) - 122,
                  1,
                  t * 180 + i * 53,
                )}
                fill={[Y, R, M, L][i % 4]}
              />
            ))}
          </>
        )}
        {has('door', 'ovation', 'space') &&
          A(12).map((i) => (
            <g key={i} transform={tr(i * 116, 673 + sin(i * 36 + t * (bow ? 10 : 2)) * (bow ? 17 : 4))}>
              <circle cy="-30" r="62" fill="#1a1333" />
              {bow && <path d="M-14 12l-60 -104m90 114l61 -122" stroke="#1a1333" strokeWidth="24" />}
            </g>
          ))}
        {door && (
          <g transform={tr(164, 172, 0.76)}>
            {hero(107 + 59 * p, { run: u * 45, walk: true, emotion: 'wow', glow: true })}
          </g>
        )}
      </g>
    );
  }
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <Palette />
      {scene}
    </g>
  );
}

export function ShadowCover() {
  return (
    <svg width="1920" height="1080" viewBox="0 0 1280 720" strokeLinejoin="round" strokeLinecap="round">
      <Palette />
      <Stage t={2.3} duet={1} second={0.27} />
      <path fill="#090a31" opacity=".22" d="M0 0H1280V720H0Z" />
      <path d="M723 -50L498 606H1233L976 -50Z" fill="url(#sqspot)" opacity=".22" />
      <ellipse cx="894" cy="598" rx="323" ry="55" fill="#ffcf76" />
      <ellipse cx="894" cy="597" rx="320" ry="53" fill="url(#sqshine)" />
      <g transform="translate(340 315) rotate(-7)">
        {['MY', 'SHADOW', 'QUIT!'].map((v, i) => (
          <g key={i} transform={tr(i === 2 ? -32 : 0, [-110, 27, 196][i])}>
            {[23, 12, 0].map((y, k) => (
              <text
                key={k}
                fontSize={[148, 133, 193][i]}
                fontFamily="Fredoka"
                fontWeight="600"
                y={y}
                fill={k === 2 ? [I, '#d8c7ff', '#ffcb35'][i] : k === 0 ? '#0d0d30' : '#6c2964'}
                stroke={k === 2 ? '#271636' : '#0d0d30'}
                strokeWidth={k === 2 ? 13 : 22}
                paintOrder="stroke"
                textAnchor="middle"
              >
                {v}
              </text>
            ))}
          </g>
        ))}
        <path d="M-238 253Q-67 206 223 248Q87 245 -238 253" fill={R} stroke="#110c2d" strokeWidth="8" />
        <path d={star} transform={tr(-163, -153, 1.05)} fill={Y} />
        <path d={star} transform={tr(173, -161, 1.6)} fill={Y} />
      </g>
      <Kid x={767} y={590} t={0.61} glow s={1.28} reach={1} emotion="wow" lean={-5} tilt={11} />
      <Kid
        dark
        x={1051}
        y={599}
        t={0.4}
        s={1.38}
        emotion="happy"
        tap={0.9}
        arms={0.93}
        lean={7}
        tilt={-16}
      />
      <Rays x={844} y={193} k={1.3} c={Y} />
      {[
        [1198, 420, 0.86],
        [909, 246, 0.73],
        [899, 505, 0.59],
        [1165, 95, 1],
        [623, 109, 0.55],
      ].map(([x, y, s]) => (
        <path key={x} d={star} transform={tr(x, y, s)} fill={I} />
      ))}
    </svg>
  );
}
