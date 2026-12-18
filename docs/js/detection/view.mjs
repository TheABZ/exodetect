import { alignment, scanner } from './motion.mjs';
import { panel, figure, metrics, controls, points, box } from '../ui.mjs';
import { plot } from '../plot.mjs';
import { prepare } from '../upload.mjs';
import { maskCandidate, sde, vetting } from './vetting.mjs';
import { fitShape } from './shape.mjs';
import { characterizationPanel, showCharacterization } from '../transit/characterization.mjs';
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
 ${panel(
   'masks',
   '03',
   'Candidate masks',
   'Remove samples in the strongest BLS window, then search the remaining points. Each pass retains <b>N′ = N − Nᵢₙ</b>. Overlapping events may be lost and aliases may persist. Letters identify search order, not confirmed planets.',
   '<div id="history"></div><button id="mask" disabled>Mask Candidate &amp; Search Residuals</button><button id="clear-masks" disabled>Clear Masks / Reset</button>',
 )}
 </aside><div class="stack">
 <div class="stack" id="results" hidden>
 ${figure(
   'periodogram',
   '04',
   'Weighted periodogram',
   'BLS scores dimming by <b>Δχ² = max(δ, 0)² / σδ²</b>. SDE = (peak − mean) / σ uses finite grid scores. Larger values indicate contrast, not false-alarm probability. GLS fits an offset plus sine and cosine at each 1/P. Its power 1 − χ²/χ²₀ measures sinusoidal variability. The overlay divides BLS by its peak for comparison.',
   '<div class="row"><label><input type="checkbox" id="gls"> Overlay Lomb–Scargle</label><strong id="sde"></strong></div><div class="row"><button id="best">Best peak</button><label class="picker">Trial period (d) <input type="number" id="pick"></label></div>',
 )}
 ${panel(
   'vetting',
   '05',
   'Vetting summary',
   'Compare odd and even depths and check a second dip half a period away. The secondary depth is <b>μₒᵤₜ − μₛₑ꜀</b> with both windows excluded from the baseline. Inspect at 3σ and warn at 5σ, or below three and two events respectively. A grazing limb template suggests a V shape. These checks cannot rule out binaries.',
   '<div id="badges"></div><p id="secondary" class="note"></p><label class="row"><input id="shape" type="checkbox"> Fit limb-darkened templates</label><p id="shape-note"></p>',
 )}
 ${figure(
   'candidate',
   '06',
   'Phase-folded candidate',
   'Folding around the fitted center stacks repeated events. The green box spans <b>D = kP/B</b> for k of B phase bins. More bins refine its edges but do not recover missing observations. The in-box sample is selected by the same half-open bins as the fit. Sweep to Candidate starts with an offset period and folds each point again as the period approaches the fitted value. Exports retain the fitted data.',
   '<div class="row"><button id="sweep" aria-pressed="false">Sweep to Candidate</button><span id="sweep-period"></span></div>',
 )}
 ${figure(
   'residuals',
   '07',
   'Data − model',
   'Residuals equal <b>10⁶ × (normalized flux − model)</b> in ppm. Structure near the edges can reveal a shape mismatch or time-correlated noise. BLS uses the exact fitted bins. A limb template keeps the period and refines the center by up to one phase bin before fitting shape and amplitude.',
 )}
 ${figure(
   'parity',
   '08',
   'Odd and even events',
   'Cycle zero is <b>Event 1</b>. Even cycle indices are odd events. Compare the weighted depths using |δₒ − δₑ| and one shared baseline. A mismatch can suggest an eclipsing binary. Agreement cannot confirm a planet.',
   '<p class="note" id="difference"></p>',
 )}
 ${characterizationPanel('recovered', '09', 'Selected candidate · depth estimate')}
 </div>
 ${figure(
   'recovery',
   '10',
   'Injection recovery',
   'Repeat the fixed 3.2 d experiment at three depths with seeds 0–4. A trial succeeds when <b>|P̂ − 3.2 d| &lt; 0.03 d</b>. The fraction recovered out of five is specific to this simulation. Browser runs use a separate random stream and the default grid.',
   '<div class="row"><select id="trial-source" aria-label="Trial dataset"><option>Python reference</option><option disabled>Browser simulation</option></select><button id="recover">Run 15 trials</button></div><button id="stop-recovery" hidden>Cancel trials</button><div id="progress" class="note" role="status"></div>',
 )}
 <div class="panel"><h2>Trial results</h2><div class="scroll"><table><thead><tr><th>Depth (%)</th><th>Seed</th><th>Period (d)</th><th>Fit (%)</th><th>Δχ²</th><th>Recovered</th></tr></thead><tbody></tbody></table></div></div>
 </div></div>`;
  const el = (s) => root.querySelector(s);
  const scan = scanner(root),
    sweep = alignment(root);
  const reference = parseCSV(await (await fetch('./data/injection_recovery.csv')).text(), fields);
  let computed, worker, input, signature, options, result, selected, source;
  const masks = [];
  const modelKey = () => JSON.stringify({ ...state, custom: undefined });
  const weighted = () => source?.weighted !== false;
  function updateMasks() {
    el('#mask').disabled =
      !!worker ||
      !result ||
      result.candidate.delta_chi2 <= 0 ||
      input.t.length - result.candidate.n_in < 20 ||
      masks.length >= 25;
    el('#clear-masks').disabled = !!worker || masks.length === 0;
    el('#history').innerHTML =
      masks
        .map(
          (m, i) =>
            `<p><b>${String.fromCharCode(98 + i)} · ${m.period.toFixed(5)} d</b> · ${percent(m.depth)}% · ${m.n_in} removed</p>`,
        )
        .join('') +
      (result
        ? `<p class="note">Strongest peak · ${result.candidate.period.toFixed(5)} d</p>`
        : '');
  }
  el('#mask').onclick = () => {
    masks.push(result.candidate);
    start('search');
  };
  el('#clear-masks').onclick = () => {
    masks.length = 0;
    start('search');
  };
  el('#gls').onchange = () => drawPower(selected.candidate);
  el('#shape').onchange = () => candidate(selected);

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

  function drawPower(c) {
    const { periods, scores, gls } = result;
    const overlay = el('#gls').checked;
    const peak = result.candidate.delta_chi2 || 1;
    const scale = overlay ? peak : 1;
    const series = [
      {
        name: overlay ? 'BLS / peak' : 'Weighted search',
        color: 'blue',
        data: points(
          periods,
          scores.map((v) => v / scale),
        ),
      },
    ];
    if (overlay) series.push({ name: 'GLS power', color: 'purple', data: points(periods, gls) });
    series.push({
      name: 'Selected period',
      type: 'dots',
      color: 'gold',
      data: [[c.period, c.delta_chi2 / scale]],
    });
    el('#sde').textContent = 'Peak SDE · ' + (sde(scores)?.toFixed(2) ?? '—');
    plot('periodogram', {
      x: 'Trial period (d)',
      y: overlay ? 'Relative power' : weighted() ? 'Δχ²' : 'Box score',
      marker: c.period,
      series,
      table: {
        fields: ['period_d', weighted() ? 'delta_chi2' : 'box_score', 'gls_power'],
        rows: Array.from(periods, (p, i) => [p, scores[i], gls[i]]),
      },
      select,
    });
  }
  function candidate(selection) {
    selected = selection;
    sweep.set(input, selection.candidate);
    const { candidate: c, diagnostics: d } = selection;
    el('#pick').value = +c.period.toPrecision(12);
    el('.metrics').hidden = false;
    el('.metrics').innerHTML = metrics([
      ['Selected period', c.period.toFixed(4), 'd'],
      ['Box depth', percent(c.depth), '%'],
      ['Duration', (24 * c.duration).toFixed(3), 'h'],
      [weighted() ? 'Δχ²' : 'Box score', +c.delta_chi2.toPrecision(6)],
      ['Events', c.n_events],
      ['Formal SNR', weighted() ? d.formal_depth_snr.toFixed(2) : '—'],
    ]);
    el('#stats').innerHTML =
      `<dl><dt>Center epoch</dt><dd>${c.epoch.toFixed(6)} d</dd><dt>Box depth</dt><dd>${percent(c.depth)}% ${weighted() ? '± ' + percent(c.depth_error) + '%' : '· errors unavailable'}</dd>
     <dt>Effective window</dt><dd>${c.width_bins} of ${c.bins} bins · ${c.duration.toFixed(5)} d</dd>
     <dt>Coverage</dt><dd>${c.n_in} in-box samples · ${c.n_events} events</dd></dl><p class="warn">${d.warnings.join(' ')}</p>`;
    drawPower(c);
    const offsets = input.t.map((t) => phase(t, c.period, c.epoch));
    const shape = el('#shape').checked ? fitShape(offsets, input, c, state) : null;
    el('#badges').innerHTML = vetting(d, shape, weighted())
      .map(
        ([label, value, status]) =>
          `<div><span>${label}</span><strong>${value}</strong><span class="status ${status}">${status}</span></div>`,
      )
      .join('');
    el('#secondary').textContent = d.secondary
      ? 'Secondary depth ' +
        percent(d.secondary.depth) +
        '% · ' +
        d.secondary.n +
        ' samples at phase 0.5'
      : 'Not enough samples for a secondary comparison.';
    el('#shape-note').textContent = shape
      ? `Best template b = ${shape.b.toFixed(2)}, D = ${shape.D.toFixed(4)} d. Center shift = ${(shape.shift * 1440).toFixed(1)} min from BLS, p ≈ √δ and Lab 01 coefficients. Fitted scale and offset describe shape only.`
      : el('#shape').checked
        ? 'Insufficient evidence for a positive template fit. Using the BLS box.'
        : 'Enable to compare U and V templates at the fitted period.';
    const model = input.t.map((t, i) =>
      shape ? shape.predict(offsets[i]) : d.baseline - (inside(t, c) ? c.depth : 0),
    );
    const rows = Array.from(offsets, (x, i) => [
      input.t[i],
      x,
      input.f[i],
      weighted() ? input.e[i] : null,
      +inside(input.t[i], c),
      model[i],
    ]);
    const curve = shape
      ? Array.from({ length: 401 }, (_, i) => {
          const dt = (i / 400 - 0.5) * c.period;
          return [dt, shape.predict(dt)];
        })
      : box(c.duration, c.depth, c.period / 2, d.baseline);
    plot('candidate', {
      x: 'Time from fitted center (d)',
      y: 'Normalized flux',
      series: [
        { name: 'Folded samples', color: 'blue', type: 'dots', data: points(offsets, input.f) },
        { name: shape ? 'Limb template' : 'Weighted box', color: 'green', data: curve },
      ],
      table: {
        fields: [
          'time_d',
          'phase_d',
          'normalized_flux',
          'normalized_error',
          'in_box',
          'model_flux',
        ],
        rows,
      },
    });
    const residuals = input.f.map((f, i) => 1e6 * (f - model[i]));
    plot('residuals', {
      x: 'Time from fitted center (d)',
      y: 'Residual (ppm)',
      series: [
        {
          name: shape ? 'Limb residuals' : 'Box residuals',
          type: 'dots',
          color: 'blue',
          data: points(offsets, residuals),
        },
        {
          name: 'Zero',
          color: 'green',
          data: [
            [-c.period / 2, 0],
            [c.period / 2, 0],
          ],
        },
      ],
      table: {
        fields: ['time_d', 'phase_d', 'residual_ppm', 'model_flux'],
        rows: Array.from(offsets, (x, i) => [input.t[i], x, residuals[i], model[i]]),
      },
    });
    showCharacterization('recovered', state, c);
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
    scan.stop();
    worker?.terminate();
    worker = null;
    updateMasks();
    for (const field of root.querySelectorAll('#grid input')) field.disabled = false;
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
      sweep.stop();
      el('.metrics').hidden = el('#results').hidden = true;
      el('#stats').textContent = '';
      signature = modelKey();
      source = state.custom;
      result = null;
      updateMasks();
      try {
        input = masks.reduce(maskCandidate, prepare(state));
        el('#source').textContent =
          (source ? 'Local CSV' : state.mode === 'limb' ? 'Limb model' : 'Box model') +
          ' · ' +
          input.t.length +
          ' samples' +
          (source ? '' : ' · ' + state.period + ' d · Seed ' + state.seed);
        const { min, max, step, bins, d1, d2, d3 } = params;
        options = { periods: grid(min, max, step), durations: [d1, d2, d3], bins };
      } catch (err) {
        status.textContent = err.message;
        return;
      }
    }
    if (scanning) scan.start();
    worker = new Worker(new URL('./search.worker.mjs', import.meta.url), { type: 'module' });
    for (const field of root.querySelectorAll('#grid input')) field.disabled = scanning;
    updateMasks();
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
        if (scanning) scan.update(data.progress);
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
        updateMasks();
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
    if (signature !== modelKey() || source !== state.custom) {
      masks.length = 0;
      el('#shape').checked = state.mode === 'limb';
      start('search');
    }
  });
}
