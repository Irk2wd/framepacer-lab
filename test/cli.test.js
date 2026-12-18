import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

function cli(...args) {
  return spawnSync(process.execPath, ['cli.js', ...args], {encoding: 'utf8'});
}

test('exit 1 only when a regression is gated', () => {
  assert.equal(cli('--demo', 'spikes').status, 0);
  assert.equal(cli('--demo', 'spikes', '--gate').status, 1);
  assert.equal(cli('--demo', 'tuned', '--gate').status, 0);
});

test('machine-readable output keeps full precision', () => {
  const result = cli('--json', '--target', '120');
  assert.equal(result.status, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output.budgetMs, 1000 / 120);
  assert.equal(output.candidate.frames, 480);
});

test('invalid input is a usage error, not a regression', () => {
  assert.equal(cli('--target', '0').status, 2);
  assert.equal(cli('missing.csv').status, 2);
  assert.equal(cli('--demo', 'missing').status, 2);
});
