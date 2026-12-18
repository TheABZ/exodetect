import { parseCSV } from '../csv.mjs';
export const fields = ['phase_center_days', 'n_samples', 'median_normalized_flux'];
export function summarize(metrics, text) {
  const rows = parseCSV(text, fields);
  if (rows.length !== 50 || !metrics.target.includes('6922244') || metrics.quarter !== 4)
    throw Error('Unexpected Kepler summary');
  return {
    rows,
    total: rows.reduce((n, r) => n + r[1], 0),
    difference: Math.abs(metrics.candidate.period - metrics.catalog_period_days) * 86400,
  };
}
export async function load() {
  const [metrics, text, robust] = await Promise.all(
    ['observed_metrics.json', 'observed_folded_bins.csv', 'robustness.json'].map(async (path) => {
      const response = await fetch('./data/' + path);
      if (!response.ok) throw Error('Could not load ' + path);
      return path.endsWith('csv') ? response.text() : response.json();
    }),
  );
  return { metrics, robust, ...summarize(metrics, text) };
}
