import { inside, roundEven } from '../transit/phase.mjs';

import { secondaryEclipse } from './vetting.mjs';
export { sde, secondaryEclipse, maskCandidate, vetting } from './vetting.mjs';

export function diagnostics({ t, f, e }, c) {
  // Cycle 0 is Event 1. Both groups use the same out-of-transit mean.
  const groups = Array.from({ length: 3 }, () => ({ n: 0, w: 0, y: 0 }));
  const events = new Set();
  for (let i = 0; i < t.length; i++) {
    const cycle = roundEven((t[i] - c.epoch) / c.period);
    const hit = inside(t[i], c);
    if (hit) events.add(cycle);
    const group = groups[hit ? Math.abs(cycle % 2) : 2];
    const w = 1 / (e[i] * e[i]);
    group.w += w;
    group.y += w * f[i];
    group.n++;
  }
  const [odd, even, out] = groups;
  const baseline = out.y / out.w;
  const depth = (g) => (g.n >= 3 && out.n >= 3 ? baseline - g.y / g.w : null);
  const a = depth(odd),
    b = depth(even);
  const warnings = [];
  if (c.delta_chi2 <= 0) warnings.push('No dimming detected on this grid.');
  if (events.size < 3) warnings.push('Fewer than three events sampled. Period coverage is sparse.');
  if (a === null || b === null)
    warnings.push('Odd/even comparison requires three measurements per group.');
  return {
    baseline,
    secondary: secondaryEclipse({ t, f, e }, c),
    // The shared baseline cancels in the difference.
    parity_snr:
      a === null || b === null ? null : Math.abs(a - b) / Math.sqrt(1 / odd.w + 1 / even.w),
    odd_depth: a,
    even_depth: b,
    odd_even_difference: a === null || b === null ? null : Math.abs(a - b),
    events_sampled: events.size,
    formal_depth_snr: c.depth / c.depth_error,
    warnings,
  };
}
