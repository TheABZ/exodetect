import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, detrend } from '../../docs/js/transit/detrend.mjs';
import { fixture, close } from './helpers.mjs';
test('trend and normalized samples match SciPy', () => {
  const a = fixture('synthetic-default'),
    result = detrend(a);
  a.t.forEach((t, i) => {
    close(result.trend[i], a.trend[i]);
    close(result.f[i], a.normalized[i]);
    close(result.e[i], a.errors[i]);
  });
});
test('separate baselines across gaps including a singleton', () => {
  const t = Array.from({ length: 31 }, (_, i) => (i < 15 ? i : i < 30 ? i + 100 : 300));
  const f = t.map((x) => (x < 100 ? 2 : 4));
  const result = detrend({ t, f, e: t.map(() => 0.02) }, 12);
  assert.ok(result.f.every((x) => x === 1));
  assert.equal(result.e[0], 0.01);
  assert.equal(result.e.at(-1), 0.005);
});
test('clean sorts paired values and drops invalid rows', () => {
  const t = Array.from({ length: 22 }, (_, i) => 21 - i);
  const f = t.map((x) => (x === 20 ? NaN : x * 2)),
    e = t.map((x) => (x === 21 ? 0 : 1));
  const a = clean({ t, f, e });
  assert.equal(a.t.length, 20);
  assert.equal(a.f[19], 38);
  assert.throws(() => clean({ t, f: [], e }));
  assert.throws(() => clean({ t: t.map(() => 0), f, e }));
  assert.throws(() => detrend({ t, f: f.map(() => 0), e }));
});
