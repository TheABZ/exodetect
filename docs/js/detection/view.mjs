import { panel, figure, metrics, controls, points, box } from '../ui.mjs';
import { plot } from '../plot.mjs';
import { simulate } from '../transit/simulate.mjs';
import { detrend } from '../transit/detrend.mjs';
import { phase, inside } from '../transit/phase.mjs';
import { grid, search } from './bls.mjs';
import { depths } from './recovery.mjs';
import { parseCSV } from '../csv.mjs';

const fields = [
  'injected_depth',
  'seed',
  'recovered_period',
  'recovered_depth',
  'delta_chi2',
  'period_recovered',
];
const percent = (x) => (x === null ? '—' : (100 * x).toFixed(4));
export async function mountDetection(root, state) {
  root.innerHTML = `<div class="metrics" hidden></div><div class="workbench"><aside class="stack">
 ${panel(
   'grid',
   '01',
   'Search grid',
   'The search tries periods <b>P = Pₘᵢₙ + j ΔP</b>. Smaller steps sample more periods. Each duration rounds to whole phase bins and needs at least five measurements inside and outside. Narrow or poorly sampled events may be missed.',
   '<p id="source"></p><div class="fields"></div><span class="note" id="work"></span><div class="actions"><button id="run" class="primary">Run search</button><button id="cancel" disabled>Cancel</button></div><p class="note" id="status" role="status"></p>',
 )}
 ${panel(
   'fit',
   '02',
   'Box diagnostics',
   'Fit a depth δ equal to the difference between weighted means outside and inside the box. <b>σδ² = 1/Wᵢₙ + 1/Wₒᵤₜ</b> uses summed inverse variances. Higher δ/σδ means a better resolved depth under independent noise. It ignores baseline and search uncertainty.',
   '<div id="stats"></div>',
 )}
 </aside><div class="stack">
 <div class="stack" id="results" hidden>
 ${figure(
   'periodogram',
   '03',
   'Weighted periodogram',
   'Each trial retains its strongest dimming. <b>Δχ² = max(δ, 0)² / σδ²</b> measures improvement over constant light. Click a peak to inspect it. Harmonics can produce other peaks, and power is uncalibrated for false alarms.',
   '<div class="row"><button id="best">Best peak</button><label class="picker">Trial period (d) <input type="number" id="pick"></label></div>',
 )}
 ${figure(
   'candidate',
   '04',
   'Phase-folded candidate',
   'Folding around the fitted center stacks repeated events. The green box spans <b>D = kP/B</b> for k of B phase bins. More bins refine its edges but do not recover missing observations. The in-box sample is selected by the same half-open bins as the fit.',
 )}
 ${figure(
   'parity',
   '05',
   'Odd and even events',
   'Cycle zero is <b>Event 1</b>. Even cycle indices are odd events. Compare the weighted depths using |δₒ − δₑ| and one shared baseline. A mismatch can suggest an eclipsing binary. Agreement cannot confirm a planet.',
   '<p class="note" id="difference"></p>',
 )}
 </div>
 ${figure(
   'recovery',
   '06',
   'Injection recovery',
   'Repeat the fixed 3.2 d experiment at three depths with seeds 0–4. A trial succeeds when <b>|P̂ − 3.2 d| &lt; 0.03 d</b>. The fraction recovered out of five is specific to this simulation. Browser runs use a separate random stream and the default grid.',
   '<div class="row"><select id="trial-source" aria-label="Trial dataset"><option>Python reference</option><option disabled>Browser simulation</option></select><button id="recover">Run 15 trials</button></div><button id="stop-recovery" hidden>Cancel trials</button><div id="progress" class="note" role="status"></div>',
 )}
 <div class="panel"><h2>Trial results</h2><div class="scroll"><table><thead><tr><th>Depth (%)</th><th>Seed</th><th>Period (d)</th><th>Fit (%)</th><th>Δχ²</th><th>Recovered</th></tr></thead><tbody></tbody></table></div></div>
 </div></div>`;
  const el = (s) => root.querySelector(s);
  const reference = parseCSV(await (await fetch('./data/injection_recovery.csv')).text(), fields);
  let computed, worker, input, signature, options, result;
  const params = { min: 1, max: 6, step: 0.005, bins: 200, d1: 0.1, d2: 0.16, d3: 0.22 };
  function updateGrid() {
    const { min, max, step } = params;
    try {
      const periods = grid(min, max, step);
      el('#work').textContent = periods.length.toLocaleString('en-US') + ' periods × 3 durations';
    } catch (err) {
      el('#work').textContent = err.message;
    }
  }
  controls(
    el('#grid .fields'),
    [
      ['min', 'Min period', 'd', 0.1, 10, 0.01],
      ['max', 'Max period', 'd', 0.2, 15, 0.01],
      ['step', 'Spacing', 'd', 0.001, 0.05, 0.001],
      ['bins', 'Phase bins', '', 20, 500, 10],
      ...[1, 2, 3].map((i) => ['d' + i, 'Duration ' + i, 'd', 0.02, 0.4, 0.01]),
    ],
    params,
    () => {
      updateGrid();
      el('#status').textContent = 'Run search to apply grid changes.';
    },
  );
  updateGrid();

  function candidate({ candidate: c, diagnostics: d }) {
    el('#pick').value = +c.period.toPrecision(12);
    const cards = el('.metrics');
    cards.hidden = false;
    cards.innerHTML = metrics([
      ['Selected period', c.period.toFixed(4), 'd'],
      ['Box depth', percent(c.depth), '%'],
      ['Duration', (24 * c.duration).toFixed(3), 'h'],
      ['Δχ²', c.delta_chi2.toFixed(2)],
      ['Events', c.n_events],
      ['Formal SNR', d.formal_depth_snr.toFixed(2)],
    ]);
    el('#stats').innerHTML =
      `<dl><dt>Center epoch</dt><dd>${c.epoch.toFixed(6)} d</dd><dt>Depth ± formal error</dt><dd>${percent(c.depth)} ± ${percent(c.depth_error)}%</dd>
   <dt>Effective window</dt><dd>${c.width_bins} of ${c.bins} bins · ${c.duration.toFixed(5)} d</dd>
   <dt>Coverage</dt><dd>${c.n_in} in-box samples · ${c.n_events} events</dd></dl><p class="warn">${d.warnings.join(' ')}</p>`;
    const { periods, scores } = result;
    const power = points(periods, scores);
    plot('periodogram', {
      x: 'Trial period (d)',
      y: 'Δχ²',
      marker: c.period,
      series: [
        { name: 'Weighted search', color: 'blue', data: power },
        { name: 'Selected period', type: 'dots', color: 'gold', data: [[c.period, c.delta_chi2]] },
      ],
      table: { fields: ['period_d', 'delta_chi2'], rows: power },
      select,
    });
    const offsets = input.t.map((t) => phase(t, c.period, c.epoch));
    plot('candidate', {
      x: 'Time from fitted center (d)',
      y: 'Normalized flux',
      series: [
        { name: 'Folded samples', color: 'blue', type: 'dots', data: points(offsets, input.f) },
        {
          name: 'Weighted box',
          color: 'green',
          data: box(c.duration, c.depth, c.period / 2, d.baseline),
        },
      ],
      table: {
        fields: ['time_d', 'phase_d', 'normalized_flux', 'normalized_error', 'in_box'],
        rows: Array.from(offsets, (x, i) => [
          input.t[i],
          x,
          input.f[i],
          input.e[i],
          +inside(input.t[i], c),
        ]),
      },
    });
    const parity = [d.odd_depth, d.even_depth].map((x, i) => [i + 1, x === null ? null : 100 * x]);
    el('#difference').textContent =
      'Odd ' +
      percent(d.odd_depth) +
      '% · Even ' +
      percent(d.even_depth) +
      '% · Difference ' +
      percent(d.odd_even_difference) +
      '%';
    plot('parity', {
      x: 'Event group',
      y: 'Depth (%)',
      zero: true,
      domain: [0.4, 2.6],
      labels: { 1: 'Odd', 2: 'Even' },
      series: [{ name: 'Weighted depth', color: 'green', type: 'bars', data: parity }],
      table: { fields: ['event_group_1_odd_2_even', 'depth_percent'], rows: parity },
    });
  }
  function select(period) {
    if (!Number.isFinite(period)) return;
    let nearest = result.candidate.period;
    for (let i = 0; i < result.periods.length; i++) {
      const p = result.periods[i];
      if (Number.isFinite(result.scores[i]) && Math.abs(p - period) < Math.abs(nearest - period))
        nearest = p;
    }
    candidate(search(input, { ...options, periods: [nearest] }));
  }
  el('#pick').onchange = (e) => select(e.target.valueAsNumber);
  el('#best').onclick = () => candidate(result);

  function recovery(rows) {
    const counts = depths.map((d, i) => [i + 1, rows.filter((r) => r[0] === d && r[5]).length]);
    plot('recovery', {
      x: 'Injected depth (%)',
      y: 'Recovered trials (of 5)',
      domain: [0.5, 3.5],
      range: [0, 5.5],
      labels: { 1: '0.3', 2: '0.6', 3: '1.2' },
      series: [
        {
          name: rows === reference ? 'Python reference' : 'Browser simulation',
          color: 'purple',
          type: 'bars',
          data: counts,
        },
      ],
      table: { fields, rows },
    });
    el('tbody').innerHTML = rows
      .map(
        ([d, s, p, f, power, ok]) =>
          `<tr><td>${percent(d)}</td><td>${s}</td><td>${p.toFixed(4)}</td><td>${percent(f)}</td><td>${power.toFixed(3)}</td><td>${ok ? 'Yes' : 'No'}</td></tr>`,
      )
      .join('');
  }
  recovery(reference);
  el('#trial-source').onchange = (e) => {
    el('#progress').textContent = '';
    recovery(e.target.selectedIndex ? computed : reference);
  };
  function stop() {
    worker?.terminate();
    worker = null;
    el('#cancel').disabled = true;
    el('#stop-recovery').hidden = true;
    el('#run').disabled = el('#recover').disabled = false;
  }
  function start(job) {
    if (worker) el('#progress').textContent = '';
    stop();
    const scanning = job === 'search';
    const status = el(scanning ? '#status' : '#progress');
    if (scanning) {
      el('.metrics').hidden = el('#results').hidden = true;
      el('#stats').textContent = '';
      el('#source').textContent =
        `Transit model · ${state.period} d · ${percent(state.depth)}% · Seed ${state.seed}`;
      signature = JSON.stringify(state);
      try {
        input = detrend(simulate(state), state.window);
        const { min, max, step, bins, d1, d2, d3 } = params;
        options = { periods: grid(min, max, step), durations: [d1, d2, d3], bins };
      } catch (err) {
        status.textContent = err.message;
        return;
      }
    }
    worker = new Worker(new URL('./search.worker.mjs', import.meta.url), { type: 'module' });
    el('#cancel').disabled = !scanning;
    el('#stop-recovery').hidden = scanning;
    el('#recover').disabled = el('#run').disabled = true;
    el('#stop-recovery').onclick = el('#cancel').onclick = () => {
      stop();
      status.textContent = 'Canceled.';
    };
    status.textContent = 'Starting…';
    worker.onerror = (e) => {
      stop();
      status.textContent = e.message || 'Worker failed to start.';
    };
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) {
        status.textContent = Math.round(data.progress * 100) + '% complete';
        return;
      }
      stop();
      if (data.error) {
        status.textContent = data.error;
        return;
      }
      if (scanning) {
        result = data.result;
        el('#results').hidden = false;
        const picker = el('#pick');
        picker.min = result.periods[0];
        picker.max = result.periods.at(-1);
        picker.step = +(result.periods[1] - result.periods[0]).toPrecision(10);
        candidate(result);
        status.textContent =
          'Best period ' +
          result.candidate.period.toFixed(4) +
          ' d · ' +
          result.periods.length +
          ' trials';
      } else {
        computed = data.result;
        el('#trial-source').options[1].disabled = false;
        el('#trial-source').selectedIndex = 1;
        recovery(computed);
        status.textContent = computed.filter((row) => row[5]).length + ' / 15 periods recovered';
      }
    };
    worker.postMessage(scanning ? { job, data: input, options } : { job });
  }
  el('#run').onclick = () => start('search');
  el('#recover').onclick = () => start('recover');
  root.addEventListener('activate', () => {
    if (signature !== JSON.stringify(state)) start('search');
  });
}
