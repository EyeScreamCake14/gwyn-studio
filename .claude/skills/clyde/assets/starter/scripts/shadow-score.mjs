// A syncopated two-note theme in a four-beat meter. The two-note figure waits for an answer.
export function theaterScore(mix, noise) {
  const tau = 2 * Math.PI;
  function key(at, n, vol, d = 1.35, soft = false) {
    const w = tau * 440 * 2 ** ((n - 69) / 12);
    mix(at, d, (t) => {
      const a = w * t;
      return (
        vol *
        (Math.sin(a) +
          0.32 * Math.sin(2.002 * a) +
          0.12 * Math.sin(3.996 * a) * Math.exp(-5 * t) +
          0.16 * Math.sin(a * 1.003)) *
        Math.exp((-t * (soft ? 2.1 : 4.4)) / d) *
        Math.min(t * (soft ? 8 : 115), 1)
      );
    });
  }
  const notes = [
    [48, 60, 64, 67, 71],
    [45, 60, 64, 67, 69],
    [41, 57, 60, 64, 67],
    [43, 59, 62, 65, 69],
    [40, 55, 59, 62, 67],
    [38, 53, 57, 60, 64],
    [41, 56, 60, 63, 68],
    [43, 55, 59, 62, 67],
  ];
  const sections = [
    [0, 4, 2, 3, 0, 4, 1, 2],
    [0, 1, 2, 3, 4, 1, 5, 3],
    [0, 4, 1, 2, 5, 4, 2, 3],
    [0, 4, 1, 3, 2, 6, 0, 7],
    [1, 4, 2, 5, 1, 4, 2, 6],
    [1, 4, 2, 3, 4, 1, 5, 3],
    [2, 4, 5, 3, 0, 1, 2, 7],
    [0, 3, 4, 1, 2, 3, 0, 7],
    [0, 4, 2, 0, 0, 4, 2, 3],
    [0, 4, 0],
  ];
  for (let b = 0; b < 75; b++) {
    const at = b * 2,
      ns = notes[sections[Math.floor(b / 8)][b % 8]];
    const quiet = (at >= 66 && at < 98) || at >= 136,
      fast = (at >= 24 && at < 44) || (at >= 98 && at < 134);
    key(at, ns[0], 0.085, 1.8);
    for (let i = 1; i <= 4; i++) key(at + i * 0.045, ns[i], quiet ? 0.026 : 0.021, 2.4, true);
    if (quiet) {
      if (b % 2 === 0) {
        key(at + 0.35, ns[4] + 12, 0.047, 2);
        key(at + 1, ns[3] + 12, 0.043, 1.6);
      }
      continue;
    }
    if (fast) key(at + 1, ns[0] + 7, 0.065, 0.94);
    const line = [
      [3, 4, 2, -1],
      [1, -1, 2, 3],
      [4, 3, 2, 1],
      [2, -1, -1, -1],
    ][b % 4];
    line.forEach((v, i) => {
      if (v > 0) key(at + i * 0.5, ns[v] + (at >= 126 ? 12 : 0), 0.052, 0.75);
    });
    for (let i = 0; i < 4; i++) {
      mix(at + i * 0.5, 0.18, (t) => 0.055 * Math.sin(tau * (87 * t - 117 * t * t)) * Math.exp(-22 * t));
      mix(at + i * 0.5 + 0.28, 0.12, (t) => noise() * 0.019 * Math.exp(-34 * t));
      if (fast && i % 2) for (const n of ns.slice(1, 4)) key(at + i * 0.5, n + 12, 0.019, 0.32);
    }
  }
  for (const n of [48, 60, 64, 67, 72, 79]) key(148.5, n, 0.045, 1.5, true);
}
export function shadowFX(mix, noise, event) {
  const at = event.frame / 24,
    tau = 2 * Math.PI;
  if (event.value === 'clap') {
    for (let i = 0; i < 520; i++) {
      const offset = (noise() + 1) * 1.87,
        gain = (0.075 + 0.02 * noise()) * (1 - offset / 4);
      let x = 0;
      mix(at + offset, 0.108, (t) => {
        x = x * 0.56 + noise() * 0.44;
        return x * gain * Math.exp(-37 * t);
      });
    }
  }
  if (event.value === 'squeak') {
    mix(
      at,
      0.27,
      (t) =>
        (0.035 * Math.sin(tau * (650 * t + 2600 * t * t - 5700 * t ** 3)) + 0.019 * noise()) *
        Math.sin((Math.PI * t) / 0.27) ** 2,
    );
  }
  if (event.value === 'cough') {
    for (const offset of [0, 0.23]) {
      let x = 0;
      mix(at + offset, 0.18, (t) => {
        x = x * 0.64 + noise() * 0.36;
        return (
          (0.15 * x + 0.048 * Math.sin(tau * (164 * t - 176 * t * t))) *
          Math.sin((Math.PI * t) / 0.18) ** 2
        );
      });
    }
  }
}
