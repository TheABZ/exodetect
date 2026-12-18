import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnostics } from '../../docs/js/detection/diagnostics.mjs';
import { inside } from '../../docs/js/transit/phase.mjs';
import { fixture, close } from './helpers.mjs';

test('half-open edges retain all six events', () => {
  const a = fixture('boundary-case');
  assert.deepEqual(
    a.t.filter((x) => inside(x, a.candidate)),
    [0, 20, 40, 60, 80, 100],
  );
  const d = diagnostics(a, a.candidate);
  assert.equal(d.events_sampled, 6);
  close(d.odd_depth, 0.02);
  close(d.even_depth, 0.02);
});
test('cycle zero is odd event 1, with a common out-of-box mean', () => {
  const a = fixture('boundary-case');
  a.f = a.t.map((x) => (x % 40 === 0 ? 0.98 : x % 20 === 0 ? 0.99 : 1));
  const d = diagnostics(a, a.candidate);
  close(d.odd_depth, 0.02);
  close(d.even_depth, 0.01);
  close(d.odd_even_difference, 0.01);
});
test('formal SNR and diagnostics agree with Python', () => {
  const a = fixture('synthetic-default');
  const d = diagnostics({ t: a.t, f: a.normalized, e: a.errors }, a.candidate);
  for (const key of Object.keys(a.diagnostics)) close(d[key], a.diagnostics[key], 1e-10);
});
test('sparse coverage produces warnings and missing comparisons', () => {
  const a = fixture('boundary-case');
  const d = diagnostics({ ...a, t: a.t.slice(0, 20) }, a.candidate);
  assert.equal(d.events_sampled, 1);
  assert.equal(d.odd_even_difference, null);
  assert.equal(d.warnings.length, 2);
});
