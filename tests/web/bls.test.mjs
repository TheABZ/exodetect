import test from 'node:test';
import assert from 'node:assert/strict';
import { grid, search } from '../../docs/js/detection/bls.mjs';
import { detrend } from '../../docs/js/transit/detrend.mjs';
import { fixture, close } from './helpers.mjs';

for (const name of ['synthetic-default', 'weighted-box', 'boundary-case']) {
  test('Python search parity for ' + name, () => {
    const a = fixture(name);
    const { candidate: c, scores } = search(a.normalized ? detrend(a) : a, a);
    for (const key of ['period', 'n_in', 'n_events', 'bins', 'start_bin', 'width_bins'])
      assert.equal(c[key], a.candidate[key]);
    for (const key of ['epoch', 'duration', 'depth']) close(c[key], a.candidate[key]);
    close(c.depth_error, a.candidate.depth_error, a.candidate.depth_error * 1e-9);
    close(c.delta_chi2, a.candidate.delta_chi2, a.candidate.delta_chi2 * 1e-8);
    assert.equal(scores.length, a.scores.length);
    scores.forEach((v, i) => close(v, a.scores[i], Math.max(1e-10, a.scores[i] * 1e-8)));
  });
}
test('wraparound box and doubled errors', () => {
  const a = fixture('weighted-box');
  const c = search({ ...a, e: a.e.map((x) => 2 * x) }, a).candidate;
  assert.equal(c.start_bin, 19);
  close(c.depth, 0.015);
  close(c.delta_chi2, a.candidate.delta_chi2 / 4, 1e-10);
  close(c.depth_error, 2 * a.candidate.depth_error);
});
test('grids, flat flux and invalid windows', () => {
  assert.equal(grid().length, 1001);
  assert.throws(() => grid(1, 6, 0));
  const a = fixture('weighted-box');
  assert.throws(() => search(a, { periods: [0] }));
  assert.throws(() => search(a, { durations: [] }));
  assert.throws(() => search(a, { periods: [1], durations: [0.8] }));
  const flat = search({ ...a, f: a.f.map(() => 1) }, a);
  assert.equal(flat.candidate.delta_chi2, 0);
  assert.match(flat.diagnostics.warnings.join(' '), /No dimming/);
});
