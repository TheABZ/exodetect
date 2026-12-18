import test from 'node:test';
import assert from 'node:assert/strict';
import { fluxAtSeparation, transitFlux, duration } from '../../docs/js/transit/limb-darkening.mjs';
import { close } from './helpers.mjs';

const orbit = { period: 4, a: 10, p: 0.16, b: 0, u1: 0.42, u2: 0.18 };
test('central uniform occultation has exactly the planet area, with no far-side eclipse', () => {
  for (const p of [0, 0.01, 0.1, 0.3, 1]) {
    assert.equal(transitFlux(0, { ...orbit, p, u1: 0, u2: 0 }), 1 - p * p);
    assert.equal(transitFlux(2, { ...orbit, p }), 1);
  }
});
test('uniform ingress matches the analytic circle lens area', () => {
  const p = 0.16;
  for (const z of [0.85, 0.94, 1, 1.13]) {
    const a = Math.acos((z * z + 1 - p * p) / (2 * z)),
      b = Math.acos((z * z + p * p - 1) / (2 * z * p));
    const area = a + p * p * b - z * Math.sin(a);
    close(fluxAtSeparation(z, p), 1 - area / Math.PI, 1e-11);
  }
});
test('quadratic blocked flux agrees with split adaptive SciPy quadrature', () => {
  // scipy.integrate.quad, partitioned at |z-p| and min(z+p,1), epsabs 1e-14.
  for (const [z, F] of [
    [0.003, 0.969240256528875],
    [0.16, 0.9694121483579575],
    [0.65, 0.9727988374678764],
    [0.84, 0.9769283699862962],
    [0.92, 0.9831161181585596],
    [1.05, 0.994626930654359],
    [1.159, 0.9999964320515733],
  ]) {
    close(fluxAtSeparation(z, 0.16, 0.42, 0.18), F, 1e-10);
  }
});
test('flux is bounded, symmetric and darkest at the center', () => {
  let prev = 0;
  for (let i = 0; i < 200; i++) {
    const f = transitFlux(i / 1000, orbit);
    assert.ok(f >= prev - 1e-13 && f >= 0 && f <= 1);
    close(f, transitFlux(-i / 1000, orbit));
    prev = f;
  }
  assert.ok(transitFlux(0, orbit) < 1 - orbit.p ** 2);
});
test('grazing durations shrink continuously to zero', () => {
  const grazing = { ...orbit, b: 1.05 },
    miss = { ...orbit, b: 1.16 };
  assert.ok(duration(grazing) > 0 && duration(grazing) < duration(orbit));
  assert.ok(transitFlux(0, grazing) > transitFlux(0, orbit) && transitFlux(0, grazing) < 1);
  close(transitFlux(duration(grazing) / 2, grazing), 1);
  assert.equal(duration(miss), 0);
  assert.equal(transitFlux(0, miss), 1);
  assert.throws(() => fluxAtSeparation(0.5, 0.1, 0.9, 0.9));
});
