import test from 'node:test';
import assert from 'node:assert/strict';
import { characterize, radiusClass } from '../../docs/js/transit/physics.mjs';
import { close } from './helpers.mjs';
const earth = { period: 365.25, depth: (6378.1 / 695700) ** 2, duration: 0.54 };
test('nominal Earth radius, solar orbit and radiative equilibrium', () => {
  const v = characterize(earth);
  close(v.earth, 1);
  close(v.au, 1, 0.00002);
  close(v.scaled, 215.03, 0.02);
  close(v.temperature, 254.6, 0.3);
  close(v.duty, 0.54 / 365.25);
});
test('nominal Jupiter radius and perfect reflection', () => {
  const v = characterize({ ...earth, depth: (71492 / 695700) ** 2, albedo: 1 });
  close(v.jupiter, 1);
  assert.equal(v.temperature, 0);
  assert.equal(v.label, 'Gas Giant / Hot Jupiter');
});
test('size categories depend on radius alone', () => {
  assert.deepEqual([0.8, 1, 3, 8].map(radiusClass), [
    'Sub-Earth',
    'Super-Earth/Mini-Neptune',
    'Neptune-size',
    'Gas Giant / Hot Jupiter',
  ]);
  assert.throws(() => characterize({ ...earth, albedo: 2 }));
  assert.throws(() => characterize({ ...earth, depth: -0.1 }));
});
