import { inside, phase } from '../transit/phase.mjs';

export function sde(scores) {
  let n = 0,
    mean = 0,
    m2 = 0,
    high = -Infinity;
  for (const x of scores)
    if (Number.isFinite(x)) {
      const delta = x - mean;
      mean += delta / ++n;
      m2 += delta * (x - mean);
      high = Math.max(high, x);
    }
  return m2 > 0 ? (high - mean) / Math.sqrt(m2 / n) : null;
}

export function secondaryEclipse({ t, f, e }, c) {
  let wi = 0,
    wo = 0,
    yi = 0,
    yo = 0,
    n = 0,
    m = 0;
  for (let i = 0; i < t.length; i++) {
    if (inside(t[i], c)) continue;
    const w = 1 / (e[i] * e[i]);
    const dt = phase(t[i], c.period, c.epoch + c.period / 2);
    if (dt >= -c.duration / 2 && dt < c.duration / 2) {
      n++;
      wi += w;
      yi += w * f[i];
    } else {
      m++;
      wo += w;
      yo += w * f[i];
    }
  }
  if (n < 3 || m < 3) return null;
  const depth = yo / wo - yi / wi,
    error = Math.sqrt(1 / wi + 1 / wo);
  return { n, depth, error, snr: depth / error };
}
export function maskCandidate({ t, f, e }, c) {
  const keep = [];
  for (let i = 0; i < t.length; i++) if (!inside(t[i], c)) keep.push(i);
  const take = (a) => Float64Array.from(keep, (i) => a[i]);
  return { t: take(t), f: take(f), e: take(e) };
}
export function vetting(d, shape, weighted = true) {
  const significance = (x) =>
    !weighted || x == null ? 'Inspect' : x >= 5 ? 'Warning' : x >= 3 ? 'Inspect' : 'Consistent';
  const score = (x) => (weighted && x != null ? x.toFixed(2) + ' σ' : 'Unavailable');
  const n = d.events_sampled;
  return [
    ['Odd/even depth difference', score(d.parity_snr), significance(d.parity_snr)],
    ['Secondary eclipse', score(d.secondary?.snr), significance(d.secondary?.snr)],
    ['Event coverage', n + ' sampled', n < 2 ? 'Warning' : n < 3 ? 'Inspect' : 'Consistent'],
    [
      'Transit shape',
      shape?.label ?? 'No limb fit',
      shape?.label === 'U-shaped' ? 'Consistent' : 'Inspect',
    ],
  ];
}
