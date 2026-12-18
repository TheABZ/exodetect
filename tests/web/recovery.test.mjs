import test from 'node:test';
import assert from 'node:assert/strict';
import { recover } from '../../docs/js/detection/recovery.mjs';
import { read } from './helpers.mjs';
test('15 deterministic browser injections match the reference recovery outcomes', () => {
  const progress = [];
  const rows = recover((p) => progress.push(p));
  assert.equal(rows.length, 15);
  assert.equal(progress.at(-1), 1);
  const reference = read('../../examples/injection_recovery.csv').trim().split('\n').slice(1);
  rows.forEach(([d, seed, p, depth, power, ok], i) => {
    const ref = reference[i].split(',').map(Number);
    assert.deepEqual([d, seed, ok], [ref[0], ref[1], ref[5]]);
    assert.ok(Math.abs(p - 3.2) < 0.03 && power > 0 && depth > 0);
  });
});
