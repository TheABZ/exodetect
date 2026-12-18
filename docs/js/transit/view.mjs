import { panel, figure, metrics, controls, points, box } from '../ui.mjs';
import { plot } from '../plot.mjs';
import { simulate } from './simulate.mjs';
import { presets, defaults } from './presets.mjs';
import { prepare } from '../upload.mjs';
import { specs } from '../state.mjs';
import { phase } from './phase.mjs';
import { properties, transitFlux } from './limb-darkening.mjs';
import { geometryView } from './geometry.mjs';
import { characterizationPanel, showCharacterization } from './characterization.mjs';

// Resolve short ingress even on a full-period axis.
function modelCurve(model, span) {
  if (model.mode === 'box') return box(Math.min(2 * span, model.duration), model.depth, span);
  const extent = Math.min(span, (model.period * Math.asin(1.75 / model.a)) / (2 * Math.PI));
  const curve = Array.from({ length: 401 }, (_, i) => {
    const dt = extent * (i / 200 - 1);
    return [dt, transitFlux(dt, model)];
  });
  return extent === span ? curve : [[-span, 1], ...curve, [span, 1]];
}

export function mountTransit(root, state) {
  root.innerHTML = `<div class="metrics"></div><div class="workbench">
 <aside class="stack">
 ${panel(
   'model',
   '01',
   'Transit parameters',
   'A box removes a constant fraction δ for D days. The quadratic model integrates <b>I(μ) = 1 − u₁(1−μ) − u₂(1−μ)²</b> over the blocked area. μ falls from 1 to 0 at the limb. Larger coefficients darken the edge. The model assumes a circular orbit and instantaneous exposures.',
   `<label class="kicker" for="mode">Transit model</label>
 <select id="mode"><option value="box">Box-Car (BLS Approximation)</option><option value="limb">Quadratic Limb-Darkened (Mandel–Agol)</option></select>
 <div class="actions"><select id="preset" aria-label="Model preset">${Object.keys(presets)
   .map((s) => '<option>' + s + '</option>')
   .join('')}<option disabled>Custom</option></select><button id="reset">↺ Reset</button></div>
 <div class="fields" id="orbit"></div><div class="fields" id="box"></div><div id="limb"><div class="fields"></div><p class="note" id="inclination"></p></div><a class="to-detection" href="#detection">Search this signal →</a>`,
 )}
 ${panel('host', '04', 'Host star parameters', 'The stellar radius sets the size scale, mass sets the Kepler orbit and temperature sets the irradiation. Bond albedo Aᵦ reflects a fraction of incident energy. The absorbed fraction is 1 − Aᵦ. These assumptions are independent of the adjustable transit geometry.', '<div class="fields"></div>')}
 ${panel(
   'sampling',
   '06',
   'Noise & sampling',
   'Each uncertainty σᵢ ranges from 0.7σ to 1.3σ. Noise follows N(0, σᵢ²). Higher noise hides shallow dips and gaps remove samples. A fixed seed repeats the browser experiment with independent noise only.',
   '<div class="fields"></div><p class="note">Browser seeds use Mulberry32. Python uses a separate NumPy sequence.</p>',
 )}
 </aside>
 <div class="stack">
 ${figure(
   'geometry',
   '02',
   'Orbital system',
   'The oblique view enlarges both bodies for visibility. The transit disc shows the observer’s projection <b>x = a sin θ, y = b cos θ</b> with θ = 2πφ. Cyan marks a primary transit and amber marks the planet passing behind the star. The model includes only stellar flux. Box mode uses a schematic central chord. Color illustrates temperature. Scrub with ← / → or hold Shift for larger steps. Export the projected disc or its crossing samples below.',
 )}
 ${figure(
   'phase-fold',
   '03',
   'Phase-folded transit',
   'Fold at trial period P using <b>Δt = ((t − T + P/2) mod P) − P/2</b>. The displayed phase φ = Δt/P. A mismatch spreads out the dips. Hover to scrub, zoom to loop over the transit, or pin the current model for comparison. CSV retains every folded sample.',
   '<div class="compare"><button id="zoom" aria-pressed="false">Transit zoom</button><button id="pin" aria-pressed="false">Pin Curve</button></div>',
 )}
 ${characterizationPanel('characterization', '05', 'Planet characterization')}
 ${figure(
   'light-curve',
   '07',
   'Stellar light curve',
   'Synthetic flux multiplies the transit by <b>B = 1 + 0.004 sin(2πt/9) + 0.002 cos(2πt/16)</b> before adding noise. Larger periods separate dips. Gaps can hide entire events. Uploaded points retain their original flux scale.',
   '<div class="row"><label><input id="signal" type="checkbox" checked> Show injected signal</label><strong id="sampleCount"></strong></div>',
 )}
 ${figure(
   'detrending',
   '08',
   'Baseline normalization',
   'Divide the flux and supplied errors by the local median M to get <b>y = F/M</b> and σᵧ = σ/M. The window restarts across large gaps. Short windows can erase dips. Turning off detrending for imports uses a single global median.',
   '<div class="fields"></div><p role="alert" class="warn" id="trend-error"></p><div class="row"><label><input type="checkbox" id="raw" checked> Compare raw flux</label></div>',
 )}
 </div></div>`;
  const el = (s) => root.querySelector(s);
  el('#phase-fold .chart-foot').insertAdjacentHTML(
    'afterend',
    '<div class="fields"></div><div class="row"><button id="align">Match model</button><span>Fold controls only</span></div>',
  );
  let pinned = null,
    zoom = false;
  el('#pin').onclick = () => {
    pinned = pinned ? null : { ...state, custom: undefined, period: trial.foldPeriod };
    el('#pin').textContent = pinned ? 'Clear Pin' : 'Pin Curve';
    el('#pin').setAttribute('aria-pressed', !!pinned);
    fold(false);
  };
  el('#zoom').onclick = () => {
    zoom = !zoom;
    el('#zoom').textContent = zoom ? 'Full orbit' : 'Transit zoom';
    el('#zoom').setAttribute('aria-pressed', zoom);
    fold();
  };
  const geometry = geometryView(el('#geometry'));
  const trial = { foldPeriod: state.period, foldEpoch: state.epoch };
  let raw,
    norm,
    acceptedWindow = state.window;
  let span;
  function fold(reset = true) {
    const offsets = norm.t.map((t) => phase(t, trial.foldPeriod, trial.foldEpoch));
    const model = { ...state, period: trial.foldPeriod };
    if (reset) span = geometry.reset(model, zoom);

    const data = points(offsets, norm.f);
    plot('phase-fold', {
      x: 'Time from trial center (d)',
      y: 'Normalized flux',
      domain: [-span, span],
      scrub: geometry.scrub,
      offset: geometry.offset,
      series: [
        {
          name: 'Folded samples',
          color: 'blue',
          type: 'dots',
          data: data.filter((row) => Math.abs(row[0]) <= span),
        },
        {
          name: 'Model',
          color: 'gold',
          data: modelCurve(model, span),
        },
        ...(pinned
          ? [{ name: 'Pinned model', color: 'purple', dash: '7 5', data: modelCurve(pinned, span) }]
          : []),
      ],
      table: {
        fields: ['time_d', 'offset_d', 'normalized_flux', 'normalized_error'],
        rows: Array.from(offsets, (x, i) => [
          norm.t[i],
          x,
          norm.f[i],
          raw.weighted === false ? null : norm.e[i],
        ]),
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
      {
        name: state.custom ? 'Uploaded flux' : 'Simulated flux',
        color: 'blue',
        type: 'dots',
        data: points(raw.t, raw.f),
      },
    ];
    if (raw.signal && el('#signal').checked)
      series.push({ name: 'Injected signal', color: 'gold', data: points(raw.t, raw.signal) });
    plot('light-curve', {
      x: 'Time (d)',
      y: 'Relative flux',
      series,
      table: {
        fields: ['time_d', 'flux', 'flux_error', ...(raw.signal ? ['injected_flux'] : [])],
        rows: Array.from(raw.t, (x, i) => [
          x,
          raw.f[i],
          raw.weighted === false ? null : raw.e[i],
          ...(raw.signal ? [raw.signal[i]] : []),
        ]),
      },
    });
  }
  function normalize() {
    el('#trend-error').textContent = '';
    try {
      norm = prepare(state, raw);
      acceptedWindow = state.window;
    } catch (error) {
      if (!state.custom || state.window === acceptedWindow) throw error;
      state.window = acceptedWindow;
      norm = prepare(state, raw);
      el('#trend-error').textContent =
        error.message + '. Kept the previous window of ' + acceptedWindow + ' d.';
      sync.forEach((fn) => fn());
    }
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
        rows: Array.from(raw.t, (x, i) => [
          x,
          raw.f[i],
          norm.trend[i],
          norm.f[i],
          raw.weighted === false ? null : norm.e[i],
        ]),
      },
    });
    fold();
  }
  function characterize(key) {
    if (key === 'teff') geometry.temperature(state.teff);
    showCharacterization('characterization', state, properties(state));
  }
  function refresh(key) {
    const limb = state.mode === 'limb';
    el('#mode').value = state.mode;
    el('#box').hidden = limb;
    el('#limb').hidden = !limb;
    el('#preset').value =
      Object.keys(presets).find((name) =>
        Object.entries(presets[name]).every(([k, v]) => state[k] === v),
      ) || 'Custom';
    const { depth, duration } = properties(state);
    const inclination = ((Math.acos(state.b / state.a) * 180) / Math.PI).toFixed(2);
    el('#inclination').textContent = 'i = arccos(b / (a/R★)) = ' + inclination + '°';
    el('#crossing').textContent = limb
      ? (state.b >= 1 + state.p
          ? 'No transit'
          : state.b > 1 - state.p
            ? 'Grazing transit'
            : 'Full transit') +
        ' · i = ' +
        inclination +
        '° · p = ' +
        state.p
      : 'Uniform disk · central crossing';
    el('#sampling').hidden = !!state.custom;
    el('#signal').parentElement.hidden = !!state.custom;
    el('#detrending .fields').hidden = state.custom?.normalize === false;
    raw = state.custom || simulate(state);
    el('.metrics').innerHTML = metrics([
      ['Model period', state.period.toFixed(3), 'd'],
      ['Model depth', (depth * 100).toFixed(3), '%'],
      ['Duration', (duration * 24).toFixed(2), 'h'],
      ['Baseline', state.custom ? (raw.t.at(-1) - raw.t[0]).toFixed(2) : state.baseline, 'd'],
      state.custom
        ? ['Weights', raw.weighted ? '1/σ²' : 'Equal']
        : ['Noise', Math.round(state.noise * 1e6), 'ppm'],
      ['Samples', raw.t.length.toLocaleString('en-US')],
    ]);
    el('#sampleCount').textContent = state.custom
      ? 'Local observations · model is a reference'
      : 'Synthetic · Seed ' + state.seed;
    if (!key || key === 'period' || key === 'epoch') {
      trial.foldPeriod = state.period;
      trial.foldEpoch = state.epoch;
      syncTrial();
    }
    characterize();
    showRaw();
    normalize();
  }
  const syncTrial = controls(
    el('#phase-fold .fields'),
    [
      ['foldPeriod', 'Trial period', 'd', 0.5, 10, 0.005],
      ['foldEpoch', 'Trial epoch', 'd', 0, 10, 0.01],
    ],
    trial,
    fold,
  );
  const sync = Object.entries({
    orbit: '#orbit',
    box: '#box',
    limb: '#limb .fields',
    sampling: '#sampling .fields',
    median: '#detrending .fields',
    host: '#host .fields',
  }).map(([key, selector]) =>
    controls(el(selector), specs[key], state, key === 'host' ? characterize : refresh),
  );
  el('#align').onclick = align;
  el('#mode').onchange = (e) => {
    state.mode = e.target.value;
    refresh();
  };
  el('#signal').onchange = showRaw;
  el('#raw').onchange = normalize;
  function preset(p) {
    Object.assign(state, p);
    sync.forEach((fn) => fn());
    refresh();
  }
  el('#preset').onchange = (e) => preset(presets[e.target.value]);
  el('#reset').onclick = () => {
    el('#raw').checked = el('#signal').checked = true;
    preset(defaults);
  };
  root.addEventListener('activate', () => {
    if ((state.custom || null) !== (raw.signal ? null : raw)) refresh();
  });
  refresh();
}
