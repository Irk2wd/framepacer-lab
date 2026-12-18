// Synthetic traces, independent of host hardware. Same seed for every run.
export function samples() {
  let seed = 8192;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32 - 0.5;
  };
  const trace = (base, surge, jitter) => Array.from({ length: 480 }, (_, i) => {
    const terrain = Math.sin(i / 24) + 0.5 * Math.sin(i / 7);
    const ms = base + terrain * 1.35 + noise() * jitter + surge(i);
    return Number(ms.toFixed(2));
  });
  const spike = (i, center, width) => Math.max(0, 1 - Math.abs(i - center) / width);
  return {
    baseline: trace(15.6, i => 7 * spike(i, 114, 7) + 8 * spike(i, 344, 6), 3.0),
    spikes: trace(12.1, i => 18 * spike(i, 83, 5) + 35 * spike(i, 241, 8) + 22 * spike(i, 395, 4), 2.6),
    tuned: trace(12.7, i => 5 * spike(i, 83, 7) + 7 * spike(i, 241, 10) + 5 * spike(i, 395, 6), 1.8),
  };
}
