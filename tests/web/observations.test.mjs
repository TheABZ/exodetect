import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../../docs/js/kepler/observations.mjs';
import { sensitivity } from '../../docs/js/kepler/robustness.mjs';
import { csv, parseCSV } from '../../docs/js/csv.mjs';
import { fixture, read, close } from './helpers.mjs';
const data = (name) => read('../../docs/data/' + name);
test('bundled summaries preserve committed inputs byte for byte', () => {
  for (const file of [
    'observed_metrics.json',
    'observed_folded_bins.csv',
    'robustness.json',
    'injection_recovery.csv',
  ])
    assert.equal(data(file), read('../../examples/' + file));
});
test('50 median bins and reported sensitivity reproduce the archival summary', () => {
  const a = fixture('kepler-summary');
  const m = JSON.parse(data('observed_metrics.json'));
  const summary = summarize(m, data('observed_folded_bins.csv'));
  assert.deepEqual(summary.rows, a.rows);
  assert.equal(summary.total, 552);
  assert.equal(m.candidate.period, a.period);
  close(summary.difference, a.difference_s);
  const s = sensitivity(JSON.parse(data('robustness.json')));
  assert.deepEqual(
    s.rows.map((r) => r[2]),
    a.depths,
  );
  assert.deepEqual(s.range, a.range);
});
test('numeric CSV round trip and missing value rejection', () => {
  const fields = ['time', 'flux'],
    rows = [[-0.5, 0.1234567890123456]];
  assert.deepEqual(parseCSV(csv({ fields, rows }), fields), rows);
  assert.throws(() => parseCSV('time,flux\n1,', fields));
  assert.throws(() => parseCSV('time\n1', fields));
});
