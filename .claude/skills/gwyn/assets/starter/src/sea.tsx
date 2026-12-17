import React from 'react';

export const ink = '#0c1b32';
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const flash = (t: number) =>
  t < 0 || t >= 1.89 ? 0 : Math.sin(Math.PI * clamp((t % 0.63) / 0.43)) ** 0.6;

export const Paint = () => (
  <defs>
    {Object.entries({
      sky: ['#101539', '#264374', '#ea8277'],
      rough: ['#10152d', '#1d3957', '#668e9e'],
      dawn: ['#8e81bd', '#ff997e', '#ffdf99'],
      sea: ['#2b6483', '#123857', '#08172f'],
      morning: ['#ffb184', '#64859c', '#244763'],
      paint: ['#fff1c4', '#e4caa6', '#887f93'],
      wall: ['#10213b', '#194057', '#102238'],
      floor: ['#bc7658', '#754b4c', '#2e2b40'],
      red: ['#ff8050', '#ef4b38', '#95384a'],
      bronze: ['#ffda7b', '#d97f3b', '#85412b'],
    }).map(([id, colors]) => (
      <linearGradient
        key={id}
        id={id}
        x1="0"
        y1="0"
        x2={['paint', 'red', 'bronze'].includes(id) ? 1 : 0}
        y2={['paint', 'red', 'bronze'].includes(id) ? 0 : 1}
      >
        {colors.map((c, i) => (
          <stop key={i} offset={i * 0.5} stopColor={c} />
        ))}
      </linearGradient>
    ))}
    <linearGradient id="beam">
      <stop stopColor="#fff7a5" stopOpacity="0.94" />
      <stop offset="1" stopColor="#ffc24d" stopOpacity="0" />
    </linearGradient>
    <radialGradient id="light">
      <stop stopColor="#fffdd1" />
      <stop offset="0.14" stopColor="#ffe682" stopOpacity=".83" />
      <stop offset="0.46" stopColor="#ffb331" stopOpacity=".26" />
      <stop offset="1" stopColor="#ff9749" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="shade" r="70%">
      <stop offset="0.50" stopColor={ink} stopOpacity="0" />
      <stop offset="1" stopColor="#050a24" stopOpacity=".42" />
    </radialGradient>
    <path id="star" d="M0 -13 Q1 -1 10 0 Q1 1 0 13 Q-1 1 -10 0 Q-1 -1 0 -13" fill="#ffefbf" />
    <path
      id="cloud"
      d="M0 0Q0 -12 50 -13Q61 -46 128 -34Q164 -92 235 -69Q271 -61 283 -31Q353 -38 380 -10L447 0Z"
    />
    <path id="rock" d="M-103 0L-68 -39L-47 -37L0 -108L27 -88L62 -29L104 0Z" fill="#11263f" />
    <pattern id="rain" width="169" height="149" patternUnits="userSpaceOnUse">
      <path
        d="M2 66l-2 6M14 30l-10 30M61 3l-18 54M82 66l-11 33M121 90l-17 51M151 32l-6 18M43 97l-7 21M14 117l-9 27M164 81l-6 18"
        stroke="#bbeced"
        strokeWidth="1.6"
        opacity=".42"
      />
    </pattern>
  </defs>
);

export function Rain({ t }: { t: number }) {
  return (
    <rect
      x={-169 - ((t * 220) % 169)}
      y={-149 + ((t * 660) % 149)}
      width={1790}
      height={1018}
      fill="url(#rain)"
    />
  );
}
export function Water({ t, top = 444, dawn = false }: { t: number; top?: number; dawn?: boolean }) {
  return (
    <g>
      <rect
        x="-150"
        y={top}
        width="1600"
        height={850 - top}
        fill={dawn ? 'url(#morning)' : 'url(#sea)'}
      />
      {range(100).map((i) => {
        const y = top + 3 + ((i * 47) % 317);
        const x = ((i * 131) % 1390) - 70;
        return (
          <path
            key={i}
            d={`M${x + Math.sin(t + i) * 17} ${y + 4 * Math.sin(i + t * 2)}l${12 + ((i * 73) % 130)} 0`}
            stroke={dawn || Math.abs(x - 295) < 95 ? '#ffe6aa' : '#90dfec'}
            opacity={0.1 + (i % 4) * 0.074}
            strokeWidth={1 + (y - top) / 80}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}
export function Sky({ t, rough = false, dawn = false }: { t: number; rough?: boolean; dawn?: boolean }) {
  const sun = dawn ? 890 : 293;
  return (
    <g>
      <rect
        x="-200"
        y="-150"
        width="1770"
        height="880"
        fill={dawn ? 'url(#dawn)' : rough ? 'url(#rough)' : 'url(#sky)'}
      />
      {!dawn &&
        !rough &&
        range(58).map((i) => (
          <use
            key={i}
            href="#star"
            opacity={0.64 + 0.3 * Math.sin(i + t * 2)}
            transform={`translate(${(i * 223) % 1280},${18 + ((i * 61) % 310)}) scale(${i % 8 === 0 ? 0.69 : 0.24})`}
          />
        ))}
      {!rough && (
        <g transform={`translate(${sun} ${dawn ? 315 : 147})`}>
          <circle r="210" fill="url(#light)" opacity=".41" />
          <circle r={dawn ? 107 : 47} fill="#fff1be" />
          {!dawn && <circle r="41" cx="18" cy="-11" fill="#26365e" />}
        </g>
      )}
      {range(8).map((i) => (
        <use
          key={i}
          href="#cloud"
          fill={rough ? '#08152d' : dawn ? '#ffe7bd' : '#7284b3'}
          opacity={rough ? 0.43 : 0.24}
          transform={`translate(${((i * 331 + 2000 - t * (rough ? 44 : 10)) % 2000) - 542} ${90 + i * 42}) scale(${rough ? 1.9 : 1.16})`}
        />
      ))}
      <path
        d="M-80 449L-65 372 88 413 176 426 260 401 354 418 405 419 541 433 588 413 672 429 782 405 935 370 1010 391 1170 330 1330 347V466H-80Z"
        fill={dawn ? '#ac7585' : '#263961'}
      />
      <Water t={t} dawn={dawn} />
    </g>
  );
}

export function Waves({
  t,
  y,
  color = '#092640',
  amp = 17,
}: {
  t: number;
  y: number;
  color?: string;
  amp?: number;
}) {
  const points = range(22).map((i) => [
    i * 84 - 208,
    y + amp * Math.sin(i * 1.7 + t * 2.8) + amp * 0.55 * Math.cos(i * 0.83 - t * 2),
  ]);
  let d = `M${points[0].join(' ')}`;
  for (let i = 1; i < points.length; i++) {
    const [x, cy] = points[i];
    d += ` Q${x - 58} ${cy - amp} ${x} ${cy}`;
  }
  return (
    <g>
      <path d={d + 'V850H-200Z'} fill={color} />
      <path
        d={d}
        stroke="#88dcd9"
        strokeWidth="4"
        strokeDasharray="58 22 8 55"
        fill="none"
        opacity=".54"
      />
    </g>
  );
}

export function Boat({
  t,
  x,
  y,
  size = 1,
  signal = 0,
  variant = 0,
}: {
  t: number;
  x: number;
  y: number;
  size?: number;
  signal?: number;
  variant?: number;
}) {
  const rock = t * 2.7 + variant;
  return (
    <g
      transform={`translate(${x} ${y + 9 * size * Math.sin(rock)}) rotate(${5 * Math.sin(rock + 0.7)}) scale(${size})`}
    >
      <g stroke={ink} strokeWidth="5" strokeLinejoin="round">
        <path d="M-64 -57L-45 -110H48L58 -57Z" fill="#f9d99c" />
        <path d="M-80 -107H53L42 -124H-66Z" fill="#29445b" />
        <path d="M-38 -125V-177M-53 -151H-17M17 -122V-141M63 -53V-78H91V-51" fill="none" />
        <path d={`M-36 -176l${48 + 6 * Math.sin(t * 7)} 6 -48 13Z`} fill="#ff6e49" strokeWidth="3" />
        {[-39, -10, 19].map((v) => (
          <rect key={v} x={v} y="-98" width="21" height="28" rx="3" fill="#ffbe55" />
        ))}
        <path
          d="M-137 -76Q-25 -50 124 -58L97 -5Q27 9 -81 1Z"
          fill={['#eb5545', '#0ba395', '#9882ce'][variant % 3]}
        />
        <path d="M-126 -59Q-24 -35 116 -44" fill="none" stroke="#ffe5b4" strokeWidth="9" />
        <circle r="14" cx="53" cy="-18" fill="#fff1c1" />
        <circle r="6" cx="53" cy="-18" fill={ink} />
        <circle r="8" cx="-38" cy="-177" fill="#ffac40" />
      </g>
      <path
        d="M-128 -12Q-79 4 -38 -3T50 1T152 -6"
        fill="none"
        stroke="#9ce3e0"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g transform="translate(-38 -177)" opacity={signal}>
        <circle r="130" fill="url(#light)" />
        <use href="#star" transform="scale(3.8)" />
      </g>
    </g>
  );
}

export function Lighthouse({ t, lit = 1 }: { t: number; lit?: number }) {
  return (
    <g transform="translate(933 177)">
      <path d="M-236 337L-142 301 -88 288 88 288 127 324 190 310 278 363 476 448H-446Z" fill="#11233b" />
      <path
        d="M-236 337L-142 301 -88 288 88 288 127 324 190 310 278 363 130 335 86 355 -53 326 -183 365Z"
        fill="#29425a"
      />
      <g stroke={ink} strokeWidth="6" strokeLinejoin="round">
        <path d="M-51 49H51L92 301H-92Z" fill="url(#paint)" />
        <path d="M-64 129H64L76 204H-76Z" fill="url(#red)" />
        <path d="M-19 301v-40a19 19 0 0 1 38 0v40" fill="#352c44" />
        {[80, 158].map((y) => (
          <rect
            key={y}
            x="-12"
            y={y}
            rx="9"
            width="24"
            height="33"
            fill={lit > 0 ? '#ffd572' : '#233952'}
          />
        ))}
        <path d="M-44 33V-34H44V33Z" fill="#284357" />
        <path d="M-15 33V-34H15V33Z" fill="#446579" />
        <path d="M0 -67V-105" strokeLinecap="round" />
        <circle cy="-105" r="6" fill="#ff9054" />
        <path d="M-63 -36L0 -83 63 -36Z" fill="url(#red)" />
        <path d="M-80 34V6H80V34M-59 6V34M59 6V34" fill="none" strokeWidth="4" />
        <path d="M-86 34H86V52H-86Z" fill="#345365" />
      </g>
      <g opacity={lit}>
        <path
          d="M0 -10L1300 -179V190L0 10Z"
          fill="url(#beam)"
          transform={`rotate(${169 + 9 * Math.sin(t * 1.9)})`}
          opacity=".73"
        />
        <circle r="168" fill="url(#light)" />
        <circle r="19" fill="#fffedf" />
      </g>
    </g>
  );
}
