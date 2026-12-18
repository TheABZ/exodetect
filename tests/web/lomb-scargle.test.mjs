import test from 'node:test';
import assert from 'node:assert/strict';
import { gls } from '../../docs/js/detection/lomb-scargle.mjs';
import { grid } from '../../docs/js/detection/bls.mjs';
import { close } from './helpers.mjs';
const t = Float64Array.from({ length: 300 }, (_, i) => i * 0.135 + 0.04 * Math.sin(i)),
  e = t.map((_, i) => 0.1 + 0.03 * (i % 4));
const f = t.map((x) => 34 + 0.2 * Math.sin((2 * Math.PI * x) / 2.75 + 0.43));
test('generalized periodogram recovers irregular floating-mean sinusoid', () => {
  const p = grid(1, 5, 0.01),
    power = gls({ t, f, e }, p);
  assert.ok(power instanceof Float64Array);
  assert.ok(power.every((v) => v >= 0 && v <= 1));
  assert.equal(p[power.indexOf(Math.max(...power))], 2.75);
  close(Math.max(...power), 1, 1e-11);
});
test('constant data and degenerate trial phases remain finite', () => {
  assert.deepEqual([...gls({ t, f: t.map(() => 1), e }, [1, 2])], [0, 0]);
  assert.equal(gls({ t: [0, 1, 2], f: [0, 1, 2], e: [1, 1, 1] }, [1])[0], 0);
  assert.throws(() => gls({ t, f, e }, [0]));
});
test('weighted GLS suppresses a very uncertain outlier', () => {
  const values = f.slice(),
    errors = e.slice();
  values[10] += 1e3;
  errors[10] = 1e8;
  close(gls({ t, f: values, e: errors }, [2.75])[0], 1, 1e-9);
});
