export const MAX_FRAMES = 120_000;
export const MAX_BYTES = 8 * 1024 * 1024;

function findSpans(frames, budget) {
  const spans = [];
  for (let i = 0; i < frames.length;) {
    if (frames[i] <= budget) {
      i++;
      continue;
    }
    const start = i;
    let peak = i;
    let excessMs = 0;
    while (i < frames.length && frames[i] > budget) {
      if (frames[i] > frames[peak]) peak = i;
      excessMs += frames[i] - budget;
      i++;
    }
    // Public frame numbers are one-based and inclusive.
    spans.push({ first: start + 1, last: i, peakFrame: peak + 1, peakMs: frames[peak], excessMs });
  }
  return spans.sort((a, b) => b.excessMs - a.excessMs || a.first - b.first);
}

function fps(frames) {
  return 1000 * frames.length / frames.reduce((total, ms) => total + ms, 0);
}

export function analyze(frames, target = 60) {
  if (!Number.isFinite(target) || target < 1 || target > 1000) {
    throw new RangeError('目标帧率应在 1 到 1000 FPS 之间');
  }
  if (!frames.length || frames.length > MAX_FRAMES) throw new RangeError('需要 1 至 120000 帧');
  if (frames.some(ms => !Number.isFinite(ms) || ms < 0.001 || ms > 60000)) {
    throw new RangeError('单帧耗时应在 0.001 至 60000 ms 之间');
  }

  const sorted = [...frames].sort((a, b) => a - b);
  const budgetMs = 1000 / target;
  const spans = findSpans(frames, budgetMs);
  const overCount = spans.reduce((n, span) => n + span.last - span.first + 1, 0);
  const tailCount = Math.ceil(frames.length / 100);
  return {
    frames: frames.length,
    fps: fps(frames),
    p99Ms: sorted[Math.ceil(99 * frames.length / 100) - 1],
    lowFps: fps(sorted.slice(-tailCount)),
    tailCount,
    overCount,
    overPercent: 100 * overCount / frames.length,
    spans,
  };
}

// One report format for the web view, downloads and the command line.
export function compare(a, b, target = 60) {
  const baseline = analyze(a, target);
  const candidate = analyze(b, target);
  const fpsChange = 100 * (candidate.fps / baseline.fps - 1);
  const p99Change = 100 * (candidate.p99Ms / baseline.p99Ms - 1);
  const failures = [];
  if (candidate.fps < baseline.fps * 0.95) failures.push('平均 FPS 降幅超过 5%');
  if (candidate.p99Ms > baseline.p99Ms * 1.10) failures.push('P99 帧时间增幅超过 10%');
  return { target, budgetMs: 1000 / target, baseline, candidate, fpsChange, p99Change, failures };
}
