import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, compare } from '../src/metrics.js';
import { samples } from '../src/samples.js';

test('average FPS weights intervals by elapsed time', () => {
  assert.equal(analyze([10, 30]).fps, 50);
  assert.equal(analyze([10, 10, 20]).fps, 75);
  assert.equal(analyze([20, 20]).fps, 50);
});

test('nearest-rank P99 and slow-tail FPS remain distinct', () => {
  const values = Array.from({length: 200}, (_, i) => i + 1).reverse();
  const result = analyze(values);
  assert.equal(result.p99Ms, 198);
  assert.equal(result.tailCount, 2);
  assert.equal(result.lowFps, 2000 / 399);
  assert.equal(values[0], 200);
});

test('exact budget separates spans, worst cumulative excess ranks first', () => {
  const result = analyze([11, 10, 17, 17, 8, 20], 100);
  assert.equal(result.overCount, 4);
  assert.deepEqual(result.spans, [
    {first: 3, last: 4, peakFrame: 3, peakMs: 17, excessMs: 14},
    {first: 6, last: 6, peakFrame: 6, peakMs: 20, excessMs: 10},
    {first: 1, last: 1, peakFrame: 1, peakMs: 11, excessMs: 1},
  ]);
  assert.equal(analyze([10, 10], 100).spans.length, 0);
});

test('invalid frame times and targets are rejected', () => {
  for (const input of [[], [Infinity], [0], [-1], [NaN], [60001]]) {
    assert.throws(() => analyze(input), RangeError);
  }
  for (const hz of [NaN, 0, 1001]) assert.throws(() => analyze([10], hz), RangeError);
});

test('fixed scenarios cover both outcomes of the regression gate', () => {
  const {baseline, spikes, tuned} = samples();
  const report = compare(baseline, spikes);
  assert.ok(report.fpsChange > 0);
  assert.ok(report.p99Change > 10);
  assert.deepEqual(report.failures, ['P99 帧时间增幅超过 10%']);
  assert.deepEqual(compare(baseline, tuned).failures, []);
  assert.equal(compare([10], [12]).failures.length, 2);
});
