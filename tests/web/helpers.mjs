import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
export const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
export const fixture = (name) => JSON.parse(read('./fixtures/' + name + '.json'));
export function close(actual, expected, tolerance = 1e-12) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `${actual} differs from ${expected} by more than ${tolerance}`,
  );
}
