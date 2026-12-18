import { readFileSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compare, MAX_BYTES } from './src/metrics.js';
import { readFrames } from './src/csv.js';
import { samples } from './src/samples.js';

function readCsv(file) {
  if (statSync(file).size > MAX_BYTES) throw new Error('文件不能超过 8 MiB');
  return readFrames(readFileSync(file, 'utf8'));
}

function selectInputs(paths, demo) {
  if (paths.length === 2 && !demo) return paths.map(readCsv);
  if (paths.length || (demo && !['spikes', 'tuned'].includes(demo))) {
    throw new Error('请提供两份 CSV，或指定 --demo spikes / --demo tuned');
  }
  const data = samples();
  return [data.baseline, data[demo ?? 'spikes']];
}

function markdown(report) {
  const { baseline: a, candidate: b, target, failures } = report;
  const row = (name, key) => `| ${name} | ${a[key].toFixed(2)} | ${b[key].toFixed(2)} |`;
  return [
    `## FramePacer · ${target} FPS`, '',
    '| 指标 | A 基准 | B 对照 |', '| --- | ---: | ---: |',
    row('平均 FPS', 'fps'), row('1% Low FPS', 'lowFps'),
    row('P99 (ms)', 'p99Ms'), row('超时帧占比 (%)', 'overPercent'), '',
    failures.length ? '超过回退阈值 · ' + failures.join('，') : '通过回退检查',
  ].join('\n');
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      target: { type: 'string', default: '60' },
      demo: { type: 'string' },
      gate: { type: 'boolean' },
      json: { type: 'boolean' },
    },
  });
  const [a, b] = selectInputs(positionals, values.demo);
  const report = compare(a, b, Number(values.target));
  console.log(values.json ? JSON.stringify(report, null, 2) : markdown(report));
  if (values.gate && report.failures.length) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
