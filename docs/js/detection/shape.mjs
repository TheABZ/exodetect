import { transitFlux } from '../transit/limb-darkening.mjs';

// A bounded template comparison, not a joint inference of orbital parameters.
// Keep the BLS period and approximate radius. Scan timing, impact and duration,
// eliminating the floating mean and positive amplitude analytically.
export function fitShape(offsets, { f, e }, c, { u1, u2 }) {
  if (c.depth <= 0 || c.depth >= 1 || c.n_in < 8) return null;
  const p = Math.sqrt(c.depth),
    w = e.map((x) => 1 / (x * x));
  let W = 0,
    Y = 0;
  for (let i = 0; i < f.length; i++) {
    W += w[i];
    Y += w[i] * f[i];
  }
  const mean = Y / W;
  let best = null;
  function compare(b, scale, shift) {
    const D = c.duration * scale;
    if (D >= c.period / 2) return;
    const a = Math.sqrt(b * b + ((1 + p) ** 2 - b * b) / Math.sin((Math.PI * D) / c.period) ** 2);
    const model = { p, b, a, period: c.period, u1, u2 };
    const mid = 1 - transitFlux(0, model);
    if (mid <= 0) return;
    const template = (dt) =>
      Math.abs(dt - shift) >= D / 2 ? 0 : (1 - transitFlux(dt - shift, model)) / mid;
    let sum = 0,
      square = 0,
      cross = 0;
    for (let i = 0; i < f.length; i++) {
      if (Math.abs(offsets[i] - shift) >= D / 2) continue;
      const x = template(offsets[i]);
      sum += w[i] * x;
      square += w[i] * x * x;
      cross += w[i] * x * (mean - f[i]);
    }
    const variance = square - (sum * sum) / W;
    if (variance <= 0 || cross <= 0) return;
    const depth = cross / variance,
      power = depth * cross;
    if (!best || power > best.power) {
      const base = mean + (depth * sum) / W;
      best = {
        power,
        shift,
        b,
        depth,
        D,
        base,
        label: b > 1 - p ? 'V-shaped' : 'U-shaped',
        predict: (dt) => base - depth * template(dt),
      };
    }
  }
  // A box center can be displaced by binning or by a sparsely sampled edge.
  // Refine it once using a full-transit template, then hold it fixed for
  // all shape comparisons. The original box is still used for masking.
  if (c.bins) {
    for (const step of [0, -1, 1, -2, 2, -3, 3, -4, 4])
      compare(0.45, 1.2, (step * c.period) / (4 * c.bins));
  }
  const shift = best?.shift ?? 0;
  for (const b of [0, 0.45, 0.75, 1 - p * 0.5, 1, 1 + p * 0.5]) {
    for (const scale of [0.85, 1, 1.2, 1.45, 1.75]) compare(b, scale, shift);
  }
  return best;
}
