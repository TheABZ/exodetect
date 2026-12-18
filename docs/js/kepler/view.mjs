import { load, fields } from './observations.mjs';
import { sensitivity } from './robustness.mjs';
import { panel, figure, metrics, box } from '../ui.mjs';
import { plot } from '../plot.mjs';

export async function mountKepler(root) {
  root.textContent = 'Loading archived summaries…';
  const { metrics: m, robust, rows, total, difference } = await load();
  const c = m.candidate;
  const study = sensitivity(robust);
  const { min, max, n } = study.range;
  const pct = (d) => (d * 100).toFixed(6);
  root.innerHTML = `<div class="row"><h2>Kepler-8 b · Quarter 4</h2><span class="badge">Summarized observational dataset · 50 bins</span></div>
 <div class="metrics">${metrics([
   ['Recovered period', c.period, 'd'],
   ['Depth', pct(c.depth), '%'],
   ['Box width', (24 * c.duration).toFixed(4), 'h'],
   ['Retained', m.quality_zero_count],
   ['In box', c.n_in],
   ['Events', c.n_events],
 ])}</div>
 <div class="workbench"><aside class="stack">
 ${panel(
   'provenance',
   '01',
   'Data provenance',
   'The Python pipeline selected quality-zero PDCSAP measurements and divided by a running median, y = F/M. Filtering reduces contamination but can change depth. Only summaries are bundled here. The full time series cannot be searched in this lab.',
   `<dl><dt>Source</dt><dd>${m.target} · Q${m.quarter}</dd>
 <dt>Baseline & cadence</dt><dd>${robust.baseline_days.toFixed(6)} d · ${(1440 * robust.median_cadence_days).toFixed(4)} min</dd>
 <dt>Time reference</dt><dd>BJD − ${m.bjd_reference}</dd>
 <dt>FITS SHA-256</dt><dd><code>${m.sha256}</code></dd>
 <dt>Original product</dt><dd><a href="${m.url}">Kepler archive · FITS ↗</a></dd></dl>`,
 )}
 ${panel(
   'catalog',
   '02',
   'Catalog comparison',
   'The archive search compared the winning period with the catalog after fitting. A small |P̂ − P| indicates agreement at this resolution. The local grid spacing is <b>0.0005 d = 43.2 s</b>. The difference is not a timing uncertainty.',
   `<dl><dt>Catalog period</dt><dd>${m.catalog_period_days} d</dd><dt>Absolute difference</dt><dd>${difference.toFixed(6)} s</dd><dt>Reference</dt><dd><a href="${m.catalog_source}">NASA Exoplanet Archive ↗</a></dd></dl>`,
 )}
 </aside><div class="stack">
 ${figure(
   'kepler-fold',
   '03',
   'Observed folded transit',
   'Each point gives the median normalized flux in a 0.01 d interval of folded time φ. Lower values mark deeper dimming. The box shows the recorded depth relative to unity. These medians omit individual uncertainties and the rest of the orbit.',
   `<div class="row"><label><input type="checkbox" id="overlay" checked> Show recorded box</label><span>${total} samples near transit · 50 bins</span></div>`,
 )}
 ${figure(
   'sensitivity',
   '04',
   'Phase resolution sensitivity',
   'Changing the bin count B changes the width P/B of a phase interval. The fitted depth and period can move as points switch bins. Three archived resolutions describe sensitivity, without estimating statistical uncertainty.',
   `<div class="row"><label>Quantity <select id="quantity"><option>Depth (%)</option><option>Period (d)</option><option>Duration (h)</option></select></label><span>100 · 200 · 400 phase bins</span></div>`,
 )}
 ${panel(
   'leverage',
   '05',
   'Event leverage & split searches',
   'Remove one event at a time and recompute δ = μₒᵤₜ − μᵢₙ with fixed timing and out-of-box mean. A narrow range suggests limited leverage from any one event. Only extrema were retained. Both time segments share the original normalization.',
   `<div class="metrics">${metrics([
     ['Events omitted in turn', n],
     ['Minimum depth', pct(min), '%'],
     ['Maximum depth', pct(max), '%'],
   ])}</div>
 <div class="scroll"><table><thead><tr><th>Time segment</th><th>Period (d)</th><th>Depth (%)</th><th>Events</th></tr></thead><tbody>
 ${[
   ['First', robust.split.first],
   ['Second', robust.split.second],
   ['Full', c],
 ]
   .map(
     ([name, fit]) =>
       `<tr><td>${name}</td><td>${fit.period.toFixed(4)}</td><td>${pct(fit.depth)}</td><td>${fit.n_events}</td></tr>`,
   )
   .join('')}
 </tbody></table></div>`,
 )}
 </div></div>`;
  const overlay = root.querySelector('#overlay');
  function folded() {
    const series = [
      {
        name: 'Observed medians',
        type: 'dots',
        color: 'blue',
        data: rows.map(([x, , y]) => [x, y]),
      },
    ];
    if (overlay.checked)
      series.push({ name: 'Recorded box', color: 'green', data: box(c.duration, c.depth, 0.25) });
    plot('kepler-fold', {
      title: 'Kepler-8 b · Q4 folded medians',
      x: 'Time from fitted center (d)',
      y: 'Normalized PDCSAP flux',
      series,
      table: { fields, rows },
    });
  }
  const select = root.querySelector('#quantity');
  function resolution() {
    const values = study.rows.map(([b, p, d, w]) => [
      b,
      [100 * d, p, 24 * w][select.selectedIndex],
    ]);
    plot('sensitivity', {
      title: 'Kepler-8 b · Q4 phase resolution',
      x: 'Phase bins',
      y: select.value,
      labels: { 100: '100', 200: '200', 400: '400' },
      domain: [70, 430],
      series: [{ name: 'Recorded fits', color: 'purple', type: 'dots', data: values }],
      table: { fields: ['bins', 'period_d', 'depth', 'duration_d'], rows: study.rows },
    });
  }
  select.onchange = resolution;
  overlay.onchange = folded;
  folded();
  resolution();
}
