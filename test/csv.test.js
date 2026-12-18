import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFrames, toCsv } from '../src/csv.js';

test('read a numeric column with or without header and ignore blank lines', () => {
  assert.deepEqual(readFrames('\uFEFFframe_ms\r\n10\r\n\n30'), [10, 30]);
  assert.deepEqual(readFrames('10\n30'), [10, 30]);
  assert.deepEqual(readFrames(toCsv([12.3, 0.042])), [12.3, 0.042]);
});

test('select the named column and preserve delimited labels', () => {
  assert.deepEqual(readFrames('Process,MsBetweenPresents\n"trace, ""A""",13.2'), [13.2]);
  assert.deepEqual(readFrames('frame;Frametime\n3;15'), [15]);
  assert.deepEqual(readFrames('frame\tframetime_ms\n1\t11.2'), [11.2]);
});

test('bad rows are identified, not silently dropped', () => {
  for (const value of ['-2', '0', 'abc', '1e309', '0x10', '10 ms', '"15']) {
    assert.throws(() => readFrames('frame_ms\n5\n' + value), /第 3 行/);
  }
  assert.throws(() => readFrames('id,frame_ms\n1,'), /第 2 行/);
  assert.throws(() => readFrames('id,frame_ms\n10'), /列数/);
  assert.throws(() => readFrames('fps\n60'), /找不到/);
  assert.throws(() => readFrames('frame_ms\n'), /没有帧数据/);
  assert.throws(() => readFrames(''), /为空/);
});

test('large inputs hit an explicit limit', () => {
  assert.throws(() => readFrames('10\n'.repeat(120001)), /120000/);
  assert.throws(() => readFrames(' '.repeat(8 * 1024 ** 2 + 1)), /8 MiB/);
});
