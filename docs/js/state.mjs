import { defaults } from './transit/presets.mjs';

// The UI and link decoder use the same bounds and display-unit conversions.
export const specs = {
  orbit: [
    ['period', 'Orbital period', 'd', 0.5, 10, 0.005],
    ['epoch', 'Epoch', 'd', 0, 10, 0.01],
  ],
  box: [
    ['depth', 'Transit depth', '%', 0, 3, 0.01, 100],
    ['duration', 'Duration', 'd', 0.02, 0.4, 0.005],
  ],
  limb: [
    ['p', 'Radius ratio', 'Rₚ/R★', 0.005, 0.35, 0.001],
    ['a', 'Orbit scale', 'a/R★', 2, 60, 0.05],
    ['b', 'Impact parameter', 'b', 0, 1.5, 0.005],
    ['u1', 'Linear coefficient', 'u₁', 0, 0.75, 0.01],
    ['u2', 'Quadratic coefficient', 'u₂', 0, 0.25, 0.01],
  ],
  host: [
    ['starRadius', 'Stellar radius', 'R☉', 0.1, 5, 0.01],
    ['starMass', 'Stellar mass', 'M☉', 0.1, 5, 0.01],
    ['teff', 'Temperature', 'K', 2000, 12000, 1],
    ['albedo', 'Bond albedo', 'Aᵦ', 0, 1, 0.01],
  ],
  sampling: [
    ['noise', 'Noise', 'ppm', 100, 8000, 100, 1e6],
    ['baseline', 'Baseline', 'd', 10, 80, 1],
    ['cadence', 'Cadence', 'min', 18, 90, 1, 1440],
    ['missing', 'Missing', '%', 0, 60, 1, 100],
    ['seed', 'Seed', '', 0, 9999, 1],
  ],
  median: [['window', 'Median window', 'd', 0.1, 5, 0.05]],
};
export function restore(url) {
  const state = { ...defaults },
    params = new URL(url).searchParams;
  for (const [key, , , min, max, step, scale = 1] of Object.values(specs).flat()) {
    if (!params.get(key)?.trim()) continue;
    const value = Number(params.get(key)) * scale;
    const n = Math.round((value - min) / step);
    if (
      Number.isFinite(value) &&
      value >= min - 1e-10 &&
      value <= max + 1e-10 &&
      Math.abs(min + n * step - value) < 1e-9
    )
      state[key] = Number((min + n * step).toPrecision(12)) / scale;
  }
  if (params.get('mode') === 'limb') state.mode = 'limb';
  return state;
}
export function shareLink(url, state, theme) {
  const link = new URL(url);
  link.search = '';
  for (const key of Object.keys(defaults)) link.searchParams.set(key, state[key]);
  link.searchParams.set('theme', theme);
  return link.href;
}
