import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sde,
  secondaryEclipse,
  maskCandidate,
  vetting,
} from '../../docs/js/detection/diagnostics.mjs';
import { grid, search } from '../../docs/js/detection/bls.mjs';
import { phase, inside } from '../../docs/js/transit/phase.mjs';
import { transitFlux, duration } from '../../docs/js/transit/limb-darkening.mjs';
import { fitShape } from '../../docs/js/detection/shape.mjs';
import { close } from './helpers.mjs';
import { prepare } from '../../docs/js/upload.mjs';
import { defaults } from '../../docs/js/transit/presets.mjs';

const t = Float64Array.from({ length: 2300 }, (_, i) => 0.025 * i + 0.003 * Math.sin(i)),
  e = t.map(() => 0.001);
const dip = (x, p, epoch) => Math.abs(phase(x, p, epoch)) < 0.08;
test('SDE uses finite scores and population variance', () => {
  close(sde([1, 2, 3, NaN]), Math.sqrt(1.5));
  assert.equal(sde([2, 2]), null);
});
test('matching secondary recovers eclipsing binary depth excluding primary', () => {
  const data = { t, f: t.map((x) => 1 - 0.03 * dip(x, 3.2, 0.7) - 0.009 * dip(x, 3.2, 2.3)), e };
  const { candidate, diagnostics } = search(data, { periods: [3.2], durations: [0.16] });
  const secondary = secondaryEclipse(data, candidate);
  close(secondary.depth, 0.009, 0.0003);
  assert.ok(secondary.snr > 5);
  assert.equal(vetting(diagnostics, null)[1][2], 'Warning');
  assert.equal(vetting(diagnostics, null, false)[1][2], 'Inspect');
});
test('successive masks remove exact fitted samples and recover planet c', () => {
  const data = { t, f: t.map((x) => 1 - 0.025 * dip(x, 3.2, 0.7) - 0.008 * dip(x, 4.7, 1.1)), e };
  const options = { periods: grid(1, 6, 0.01), durations: [0.16] };
  const b = search(data, options).candidate;
  close(b.period, 3.2);
  const residual = maskCandidate(data, b);
  assert.equal(residual.t.length, t.length - b.n_in);
  assert.ok(residual.t.every((x) => !inside(x, b)));
  close(search(residual, options).candidate.period, 4.7, 0.01);
});
test('template fit distinguishes central and grazing profiles', () => {
  const dt = t.map((x) => phase(x, 3.2, 0.7));
  for (const [b, label] of [
    [0, 'U-shaped'],
    [1.04, 'V-shaped'],
  ]) {
    const m = { p: 0.1, b, a: 7, u1: 0.42, u2: 0.2, period: 3.2 };
    const f = dt.map((x) => transitFlux(x, m));
    const shape = fitShape(
      dt,
      { f, e },
      { period: m.period, duration: duration(m), depth: 0.01, n_in: 100 },
      m,
    );
    assert.equal(shape.label, label);
  }
});

test('sub-bin timing refinement avoids a false grazing flag at sparse cadence', () => {
  const model = { ...defaults, mode: 'limb', u1: 0.5, u2: 0.15, p: 0.12, a: 9, b: 0.4 };
  const data = prepare(model);
  const c = search(data, { periods: [model.period] }).candidate;
  const dt = data.t.map((x) => phase(x, c.period, c.epoch));
  const shape = fitShape(dt, data, c, model);
  assert.equal(shape.label, 'U-shaped');
  close(c.epoch + shape.shift, model.epoch, 1e-6);
  assert.ok(Math.abs(shape.shift) <= c.period / c.bins);
});
