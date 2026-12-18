import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLightCurve, prepare } from '../../docs/js/upload.mjs';
import { restore, shareLink } from '../../docs/js/state.mjs';
import { defaults } from '../../docs/js/transit/presets.mjs';
import { close } from './helpers.mjs';
const rows = Array.from({ length: 30 }, (_, i) => [29 - i, 3 + i * 0.01]);
const two = rows.join('\n'),
  three = rows.map((row) => [...row, 1e-3]).join('\r\n');
test('accepts optional header and sorts uploaded triples', () => {
  for (const header of ['', ' time, flux, flux_err\n', 'TIME,FLUX,FLUX_ERROR\n']) {
    const d = parseLightCurve(header + three);
    assert.equal(d.t[0], 0);
    close(d.f[0], 3.29);
    assert.equal(d.e.at(-1), 0.001);
    assert.equal(d.weighted, true);
  }
});
test('two columns preserve unit weights with either normalization option', () => {
  for (const header of ['', 'time,flux\n'])
    for (const normalize of [true, false]) {
      const custom = { ...parseLightCurve(header + two), normalize };
      assert.equal(custom.weighted, false);
      const data = prepare({ custom, window: 3 });
      assert.ok(data.e.every((x) => x === 1));
      if (!normalize) close(data.trend[0], 3.145);
    }
});
test('malformed, nonfinite, short and mismatched rows are rejected', () => {
  for (const line of ['a,b', '1,NaN', '1,', '2,Infinity', '2,3,4', '1,0xA'])
    assert.throws(() => parseLightCurve(two + '\n' + line));
  for (const line of ['1,1,0', '1,1,-.01', '1,1'])
    assert.throws(() => parseLightCurve(three + '\n' + line));
  assert.throws(() => parseLightCurve('time,flux\n0,1'));
  assert.throws(() => parseLightCurve('1,2\n'.repeat(20)));
});
test('links restore bounded model parameters and exclude uploaded data', () => {
  const state = { ...defaults, mode: 'limb', b: 1.02, p: 0.17, starMass: 2, cadence: 31 / 1440 };
  const link = shareLink(
    'https://example.org/exodetect/#detection',
    { ...state, custom: { private: 'secret' } },
    'light',
  );
  assert.ok(!link.includes('secret'));
  assert.ok(link.endsWith('theme=light#detection'));
  const restored = restore(link);
  for (const key in state)
    if (key === 'mode') assert.equal(restored.mode, 'limb');
    else close(restored[key], state[key]);
  assert.deepEqual(restore('https://example.org/?a=0&b=NaN&seed=-10&mode=foo'), defaults);
});
