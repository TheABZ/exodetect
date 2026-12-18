/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { clean } from '../transit/detrend.mjs';
import { phaseBin, roundEven } from '../transit/phase.mjs';
import { diagnostics } from './diagnostics.mjs';

export function grid(min = 1, max = 6, step = 0.005) {
  const span = (max - min) / step;
  if (
    ![min, max, step, span].every(Number.isFinite) ||
    min <= 0 ||
    max <= min ||
    step <= 0 ||
    span > 10000 ||
    span < 1
  )
    throw new Error('Choose an ascending positive grid of 2–10,001 periods.');
  return Float64Array.from({ length: 1 + Math.floor(span + 1e-10) }, (_, i) =>
    Math.min(max, min + i * step),
  );
}

// The first half is a histogram at offsets 1..B. Extend it periodically
// before accumulating so that even a wrapping box costs two reads.
function prefix(a, bins) {
  a.copyWithin(bins + 1, 1, bins + 1);
  for (let i = 1; i < a.length; i++) a[i] += a[i - 1];
}
export function search(
  data,
  { periods = grid(), durations = [0.1, 0.16, 0.22], bins = 200 } = {},
  progress = () => {},
) {
  const valid = (a) => a.length > 0 && a.every((x) => Number.isFinite(x) && x > 0);
  if (!valid(periods) || !valid(durations) || !Number.isInteger(bins) || bins < 20 || bins > 2000)
    throw new Error('Invalid search grid');
  const { t, f, e } = clean(data);
  const origin = t[0],
    w = e.map((s) => 1 / (s * s)),
    y = w.map((v, i) => v * f[i]);
  const count = new Float64Array(2 * bins + 1),
    weight = new Float64Array(count.length),
    flux = new Float64Array(count.length);
  const scores = new Float64Array(periods.length).fill(NaN);
  let best = null;
  for (let j = 0; j < periods.length; j++) {
    const period = periods[j];
    count.fill(0);
    weight.fill(0);
    flux.fill(0);
    for (let i = 0; i < t.length; i++) {
      const k = phaseBin(t[i], origin, period, bins) + 1;
      count[k]++;
      weight[k] += w[i];
      flux[k] += y[i];
    }
    prefix(count, bins);
    prefix(weight, bins);
    prefix(flux, bins);
    if (!Number.isFinite(weight[bins]) || !Number.isFinite(flux[bins]) || weight[bins] <= 0)
      throw new Error('Weights outside numerical range');
    let high = -Infinity;
    for (const d of durations) {
      const width = Math.max(1, roundEven((d / period) * bins));
      if (width >= Math.floor(bins / 2)) continue;
      for (let z = 0; z < bins; z++) {
        const end = z + width,
          n = count[end] - count[z];
        if (n < 5 || t.length - n < 5) continue;
        const wi = weight[end] - weight[z],
          wo = weight[bins] - wi;
        if (wi <= 0 || wo <= 0) continue;
        const yi = flux[end] - flux[z];
        const depth = (flux[bins] - yi) / wo - yi / wi;
        const variance = 1 / wi + 1 / wo;
        const power = Math.max(depth, 0) ** 2 / variance;
        if (!Number.isFinite(power)) throw new Error('Invalid box power');
        if (power <= high) continue;
        high = power;
        if (!best || power > best.delta_chi2)
          best = {
            origin,
            period,
            bins,
            start_bin: z,
            width_bins: width,
            epoch: origin + (((z + width / 2) % bins) * period) / bins,
            duration: (width * period) / bins,
            depth,
            depth_error: Math.sqrt(variance),
            delta_chi2: power,
            n_in: n,
          };
      }
    }
    if (high >= 0) scores[j] = high;
    if ((j + 1) % 64 === 0 || j + 1 === periods.length) progress((j + 1) / periods.length);
  }
  if (!best)
    throw new Error('No adequately sampled window. Try shorter durations or a longer baseline.');
  const stats = diagnostics({ t, f, e }, best);
  best.n_events = stats.events_sampled;
  return { candidate: best, diagnostics: stats, periods, scores };
}
