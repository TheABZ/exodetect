import test from 'node:test';
import assert from 'node:assert/strict';
import { phase, mod, roundEven } from '../../docs/js/transit/phase.mjs';
import { simulate, baselineAt } from '../../docs/js/transit/simulate.mjs';
import { fixture, close } from './helpers.mjs';

test('negative offsets and half-period boundaries match Python', () => {
  assert.equal(mod(-1, 5), 4);
  assert.equal(phase(-5, 10, 0), -5);
  assert.equal(phase(5, 10, 0), -5);
  for (const name of ['synthetic-default', 'weighted-box']) {
    const { t, phases, candidate: c } = fixture(name);
    t.forEach((x, i) => close(phase(x, c.period, c.epoch), phases[i], 1e-10));
  }
});
test('ties round to even for box widths and median filters', () => {
  assert.deepEqual([2.5, 3.5, -1.5].map(roundEven), [2, 4, -2]);
});
test('deterministic gaps, errors and Gaussian draws', () => {
  const a = simulate();
  assert.deepEqual(a, simulate());
  assert.notDeepEqual(a.t, simulate({ seed: 1 }).t);
  assert.ok(a.t.length < 1600 && a.t.length > 1200);
  assert.ok(a.e.every((x) => x >= 0.0014 && x <= 0.0026));
  assert.ok(a.f.some((v, i) => v !== a.signal[i]));
});
test('injection is multiplicative with finite width', () => {
  const { signal, t } = simulate({ missing: 0 });
  close(signal[28] / baselineAt(t[28]), 0.988);
  close(signal[32] / baselineAt(t[32]), 1);
  assert.throws(() => simulate({ cadence: 0 }));
});
