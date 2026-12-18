import { clean, detrend } from './transit/detrend.mjs';
import { simulate } from './transit/simulate.mjs';

const limit = 50000;
export function parseLightCurve(text) {
  const lines = text.trim().split(/\r?\n/);
  const header = lines[0].toLowerCase().replace(/\s/g, '');
  const hasHeader = /^time,flux(,flux_err(or)?)?$/.test(header);
  const width = lines[0].split(',').length;
  if (width !== 2 && width !== 3) throw Error('Provide time, flux and optionally flux_err.');
  if (lines.length - Number(hasHeader) > limit)
    throw Error('Limit the input to 50,000 measurements.');
  const t = [],
    f = [],
    e = [];
  for (let i = Number(hasHeader); i < lines.length; i++) {
    const row = lines[i].split(',').map((x) => x.trim());
    if (
      row.length !== width ||
      row.some((x) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x) || !Number.isFinite(+x))
    )
      throw Error('Invalid numeric fields on line ' + (i + 1) + '.');
    const [time, flux, error = 1] = row.map(Number);
    if (error <= 0 || !Number.isFinite(1 / (error * error)) || error * error === Infinity)
      throw Error('Require a positive usable error on line ' + (i + 1) + '.');
    t.push(time);
    f.push(flux);
    e.push(error);
  }
  return { ...clean({ t, f, e }), weighted: width === 3 };
}

export function prepare(state, raw = state.custom || simulate(state)) {
  if (!state.custom || raw.normalize) {
    const result = detrend(raw, state.window);
    if (raw.weighted === false) result.e.fill(1);
    return result;
  }
  const sorted = raw.f.slice().sort(),
    mid = Math.floor(sorted.length / 2);
  const base = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  if (!(base > 0)) throw Error('Positive median flux required.');
  return {
    t: raw.t,
    f: raw.f.map((v) => v / base),
    e: raw.weighted ? raw.e.map((v) => v / base) : raw.e,
    trend: raw.f.map(() => base),
  };
}

export function mountUpload(state, refresh) {
  const get = (id) => document.getElementById(id);
  const dialog = get('upload'),
    message = get('input-error');
  get('load').onclick = () => {
    message.textContent = '';
    dialog.showModal();
  };
  get('file').onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    get('paste').value = '';
    try {
      if (file.size > 8 * 1024 * 1024) throw Error('Maximum file size is 8 MiB.');
      get('paste').value = await file.text();
      message.textContent = '';
    } catch (error) {
      message.textContent = error.message;
    }
  };
  function apply(data) {
    state.custom = data;
    get('unload').hidden = !data;
    get('data-info').textContent = data
      ? `Local · ${data.t.length} samples · ${data.weighted ? 'weighted' : 'uniform weights'} · ${data.normalize ? 'running median' : 'global median'}`
      : '';
    dialog.close();
    get('file').value = '';
    get('paste').value = '';
    refresh();
  }
  get('unload').onclick = () => apply(null);
  get('import').onclick = () => {
    try {
      const data = { ...parseLightCurve(get('paste').value), normalize: get('normalize').checked };
      prepare({ ...state, custom: data });
      apply(data);
    } catch (error) {
      message.textContent = error.message;
    }
  };
}
