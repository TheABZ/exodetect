import test from 'node:test';
import assert from 'node:assert/strict';
import { stellarColor, skyPosition, orbitPoint } from '../../docs/js/transit/orbit-3d.mjs';
import { transitFlux, duration } from '../../docs/js/transit/limb-darkening.mjs';
import { defaults } from '../../docs/js/transit/presets.mjs';
import { close } from './helpers.mjs';

const model = { ...defaults, mode: 'limb' };
test('primary and secondary contact use the same observer projection but different flux', () => {
  const first = skyPosition(0, model);
  const second = skyPosition(model.period / 2, model);
  assert.equal(first.event, 'primary');
  assert.equal(second.event, 'secondary');
  close(first.z, second.z);
  assert.ok(first.flux < 1);
  assert.equal(second.flux, 1);
  const half = duration(model) / 2;
  for (const sign of [-1, 1]) {
    assert.equal(skyPosition(sign * half * 0.99, model).event, 'primary');
    assert.equal(skyPosition(sign * half * 1.01, model).event, '');
    assert.equal(skyPosition((sign * model.period) / 2, { ...model, b: 1.3 }).event, '');
  }
});
test('temperature and camera rotation leave the transit law intact', () => {
  for (const teff of [3000, 5800, 9000]) {
    for (let i = -100; i <= 100; i++) {
      const dt = (i * model.period) / 200;
      close(skyPosition(dt, { ...model, teff }).flux, transitFlux(dt, model));
    }
  }
  const [cool, solar, hot] = [3000, 5800, 9000].map(stellarColor);
  assert.ok(cool[1] < solar[1] && solar[2] < hot[2] && hot[2] > hot[0]);
});
test('projected orbit closes at the seam and responds to inclination', () => {
  const left = orbitPoint(-0.5, model),
    right = orbitPoint(0.5, model);
  for (const k of ['x', 'y', 'depth']) close(left[k], right[k]);
  assert.notEqual(orbitPoint(0, model).y, orbitPoint(0, { ...model, b: 1 }).y);
});
test('box schematic preserves the central chord, depth and far-side baseline', () => {
  const { period, duration, depth } = defaults;
  close(skyPosition(duration / 4, defaults).x, 0.5);
  close(skyPosition(0, defaults).flux, 1 - depth);
  assert.equal(skyPosition(-period / 2, defaults).event, 'secondary');
  assert.equal(skyPosition(-period / 2, defaults).flux, 1);
  assert.equal(skyPosition(0, { ...defaults, depth: 0 }).event, '');
});
test('a wide box retains its original duration across quadrature', () => {
  const wide = { ...defaults, period: 0.5, duration: 0.4 };
  close(skyPosition(0.18, wide).flux, 1 - wide.depth);
  close(skyPosition(0.21, wide).flux, 1);
});
