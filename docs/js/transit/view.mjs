import { panel, figure, metrics, controls, points, box } from '../ui.mjs';
import { plot } from '../plot.mjs';
import { simulate } from './simulate.mjs';
import { presets, defaults } from './presets.mjs';
import { detrend } from './detrend.mjs';
import { phase } from './phase.mjs';

export function mountTransit(root, state) {
  root.innerHTML = `<div class="metrics"></div><div class="workbench">
 <aside class="stack">
 ${panel(
   'model',
   '01',
   'Transit parameters',
   'A crossing removes a fraction δ of the light for duration D every P days. The model uses <b>F = B(1 − δ)</b> inside the dip. Larger δ deepens the box. Its sharp edges omit ingress and limb darkening.',
   `<div class="actions"><select aria-label="Model preset">${Object.keys(presets)
     .map((s) => '<option>' + s + '</option>')
     .join(
       '',
     )}<option disabled>Custom</option></select><button id="reset">↺ Reset</button></div><div class="fields"></div>`,
 )}
 ${panel(
   'sampling',
   '02',
   'Noise & sampling',
   'Each error σᵢ ranges from 0.7σ to 1.3σ. Added noise follows N(0, σᵢ²). Higher noise hides shallow dips and gaps remove samples. A fixed seed repeats the browser experiment with independent noise only.',
   '<div class="fields"></div><p class="note">Browser seeds use Mulberry32. Python uses a separate NumPy sequence.</p><a href="#detection">Search this signal →</a>',
 )}
 </aside>
 <div class="stack">
 ${figure(
   'light-curve',
   '03',
   'Stellar light curve',
   'Blue points show simulated measurements. The orange curve follows a slow baseline <b>B = 1 + 0.004 sin(2πt/9) + 0.002 cos(2πt/16)</b> with repeated dips. Period sets their spacing. Sparse sampling can miss a crossing.',
   '<div class="row"><label><input id="signal" type="checkbox" checked> Show injected signal</label><strong id="sampleCount"></strong></div>',
 )}
 ${figure(
   'detrending',
   '04',
   'Running-median normalization',
   'Divide flux and uncertainty by the local median M to get <b>y = F/M</b> and σᵧ = σ/M. The window restarts across large gaps. A short window can erase dips, while a long one can retain slow trends.',
   '<div class="fields"></div><div class="row"><label><input type="checkbox" id="raw" checked> Compare raw flux</label></div>',
 )}
 ${figure(
   'phase-fold',
   '05',
   'Phase folding',
   'Wrap time around a trial epoch T using <b>φ = ((t − T + P/2) mod P) − P/2</b>. Matching the period aligns successive dips. The reference box stays centered at zero. Alignment alone cannot establish a planet.',
   '<div class="fields"></div><div class="row"><button id="align">Match injection</button><span>Trial values affect this plot only</span></div>',
 )}
 </div></div>`;
  const el = (s) => root.querySelector(s);
  const trial = { foldPeriod: state.period, foldEpoch: state.epoch };
  let raw, norm;
  function fold() {
    const offsets = norm.t.map((t) => phase(t, trial.foldPeriod, trial.foldEpoch));
    plot('phase-fold', {
      x: 'Time from trial center (d)',
      y: 'Normalized flux',
      series: [
        { name: 'Folded samples', color: 'blue', type: 'dots', data: points(offsets, norm.f) },
        {
          name: 'Reference box',
          color: 'gold',
          data: box(state.duration, state.depth, trial.foldPeriod / 2),
        },
      ],
      table: {
        fields: ['time_d', 'offset_d', 'normalized_flux', 'normalized_error'],
        rows: Array.from(offsets, (x, i) => [norm.t[i], x, norm.f[i], norm.e[i]]),
      },
    });
  }
  function align() {
    trial.foldPeriod = state.period;
    trial.foldEpoch = state.epoch;
    syncTrial();
    fold();
  }
  function showRaw() {
    const series = [
      { name: 'Simulated flux', color: 'blue', type: 'dots', data: points(raw.t, raw.f) },
    ];
    if (el('#signal').checked)
      series.push({ name: 'Injected signal', color: 'gold', data: points(raw.t, raw.signal) });
    plot('light-curve', {
      x: 'Time (d)',
      y: 'Relative flux',
      series,
      table: {
        fields: ['time_d', 'flux', 'flux_error', 'injected_flux'],
        rows: Array.from(raw.t, (x, i) => [x, raw.f[i], raw.e[i], raw.signal[i]]),
      },
    });
  }
  function normalize() {
    norm = detrend(raw, state.window);
    const series = [
      { name: 'Normalized', color: 'green', type: 'dots', data: points(norm.t, norm.f) },
    ];
    if (el('#raw').checked)
      series.push(
        { name: 'Raw', color: 'blue', type: 'dots', data: points(raw.t, raw.f) },
        { name: 'Median', color: 'gold', data: points(raw.t, norm.trend) },
      );
    plot('detrending', {
      x: 'Time (d)',
      y: 'Relative flux',
      series,
      table: {
        fields: ['time_d', 'flux', 'baseline', 'normalized_flux', 'normalized_error'],
        rows: Array.from(raw.t, (x, i) => [x, raw.f[i], norm.trend[i], norm.f[i], norm.e[i]]),
      },
    });
    fold();
  }
  function refresh(key) {
    if (key) el('select').value = 'Custom';
    raw = simulate(state);
    el('.metrics').innerHTML = metrics([
      ['Orbital period', state.period.toFixed(2), 'd'],
      ['Transit depth', (state.depth * 100).toFixed(2), '%'],
      ['Duration', (state.duration * 24).toFixed(2), 'h'],
      ['Baseline', state.baseline, 'd'],
      ['Noise', Math.round(state.noise * 1e6), 'ppm'],
      ['Samples', raw.t.length.toLocaleString('en-US')],
    ]);
    el('#sampleCount').textContent = 'Synthetic · Seed ' + state.seed;
    showRaw();
    normalize();
    if (!key || key === 'period' || key === 'epoch') align();
  }
  const syncModel = controls(
    el('#model .fields'),
    [
      ['period', 'Orbital period', 'd', 0.5, 10, 0.005],
      ['depth', 'Transit depth', '%', 0, 3, 0.01, 100],
      ['duration', 'Duration', 'd', 0.02, 0.4, 0.005],
      ['epoch', 'Epoch', 'd', 0, 10, 0.01],
    ],
    state,
    refresh,
  );
  const syncSampling = controls(
    el('#sampling .fields'),
    [
      ['noise', 'Noise', 'ppm', 100, 8000, 100, 1e6],
      ['baseline', 'Baseline', 'd', 10, 80, 1],
      ['cadence', 'Cadence', 'min', 18, 90, 1, 1440],
      ['missing', 'Missing', '%', 0, 60, 1, 100],
      ['seed', 'Seed', '', 0, 9999, 1],
    ],
    state,
    refresh,
  );
  const syncWindow = controls(
    el('#detrending .fields'),
    [['window', 'Median window', 'd', 0.1, 5, 0.05]],
    state,
    () => {
      el('select').value = 'Custom';
      normalize();
    },
  );
  const syncTrial = controls(
    el('#phase-fold .fields'),
    [
      ['foldPeriod', 'Trial period', 'd', 0.5, 10, 0.005],
      ['foldEpoch', 'Trial epoch', 'd', 0, 10, 0.01],
    ],
    trial,
    fold,
  );
  el('#align').onclick = align;
  el('#signal').onchange = showRaw;
  el('#raw').onchange = normalize;
  function preset(p) {
    Object.assign(state, p);
    syncModel();
    syncSampling();
    syncWindow();
    refresh();
  }
  el('select').onchange = (e) => preset(presets[e.target.value]);
  el('#reset').onclick = () => {
    el('select').selectedIndex = 0;
    el('#raw').checked = el('#signal').checked = true;
    preset(defaults);
  };
  refresh();
}
