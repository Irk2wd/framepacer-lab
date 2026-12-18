import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/metrics.js';

test('100 frames use one slow frame even when all fit the budget', () => {
  const result = analyze([...Array(99).fill(10), 40], 20);
  assert.equal(result.overCount, 0);
  assert.equal(result.tailCount, 1);
  assert.equal(result.lowFps, 25);
});

test('101 frames use two slow frames but only one exceeds the 30 FPS budget', () => {
  const result = analyze([...Array(99).fill(10), 20, 40], 30);
  assert.equal(result.overCount, 1);
  assert.equal(result.tailCount, 2);
  assert.ok(Math.abs(result.lowFps - 2000 / 60) < 1e-12);
});
