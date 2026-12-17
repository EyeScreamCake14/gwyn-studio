import React from 'react';
import { cameraAt, type Direction } from './motion';

export function ShotCamera({
  frame,
  cut,
  scene,
  children,
}: {
  frame: number;
  cut: number;
  scene: Direction;
  children: React.ReactNode;
}) {
  const { transform } = cameraAt(scene.view, frame);
  const mode = scene.transitionIn ?? 'cut';
  return (
    <>
      <g transform={transform}>
        {children}
        {scene.events?.map((e, i) => {
          if (e.type !== 'effect' || frame < e.frame || frame >= e.frame + (e.duration ?? 24))
            return null;
          const p = (frame - e.frame) / (e.duration ?? 24);
          if (e.value === 'trace') {
            const q = (frame - e.frame) / ((e.duration ?? 24) - 1);
            const dx = e.x2! - e.x!, dy = e.y2! - e.y!;
            const tail = Math.max(0, q - 0.26);
            return (
              <g key={i} transform={`translate(${e.x} ${e.y})`} strokeLinecap="round">
                {[22, 9, 3].map((size, n) => (
                  <line key={size} x1={tail * dx} y1={tail * dy} x2={dx * q} y2={dy * q}
                    stroke={['#ff6738', '#ffc644', '#fffddd'][n]} strokeWidth={size}
                    opacity={[0.28, 0.76, 1][n]} />
                ))}
                <circle cx={dx * q} cy={dy * q} r="5" fill="#fffddd" />
              </g>
            );
          }
          if (e.value === 'steam') {
            return (
              <g key={i} transform={`translate(${e.x} ${e.y})`} opacity={1 - p * p}>
                {[-1, 1].map(side => (
                  <g key={side} transform={`translate(${side * (8 + 38 * p)} ${-53 * p}) scale(${0.25 + 0.85 * p})`}>
                    <path d="M-11 8Q-26 10 -20 -5Q-17 -15 -10 -11Q-2 -25 10 -13Q28 -13 20 2Q19 15 5 9Q-2 18 -11 8Z"
                      stroke="#392940" strokeWidth="2" fill="#fffdf1" />
                    <circle cy="21" r="4" fill="#fffdf1" />
                  </g>
                ))}
              </g>
            );
          }
          const radius = 12 + 62 * (1 - (1 - p) ** 2);
          return (
            <g key={i} transform={`translate(${e.x} ${e.y})`} opacity={(1 - p) ** 1.6}>
              {e.value === 'pulse' ? (
                <circle r={radius} fill="none" stroke="#ffe487" strokeWidth={5} />
              ) : (
                Array.from({ length: 8 }, (_, j) => (
                  <g key={j} transform={`rotate(${j * 45 + 8 * p})`}>
                    {e.value === 'spark' ? (
                      <path
                        d={`M0 ${radius * 0.5}V${radius}`}
                        stroke="#fff3a2"
                        strokeLinecap="round"
                        strokeWidth={5}
                      />
                    ) : (
                      <circle cy={radius * (0.65 + (j % 3) * 0.12)} r={4 + 6 * p} fill="#ffedc9" />
                    )}
                  </g>
                ))
              )}
            </g>
          );
        })}
      </g>
      {(mode === 'dip' || mode === 'light') && frame - cut < 9 && (
        <rect
          width="1280"
          height="720"
          opacity={(1 - (frame - cut) / 9) ** 2}
          fill={mode === 'light' ? '#fff0c7' : '#09162d'}
        />
      )}
    </>
  );
}
