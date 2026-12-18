// JS remainder retains the sign of the numerator. Avoid another roundoff
// step for positive times, particularly at exact bin edges.
export function mod(x, p) {
  const r = x % p;
  return r < 0 ? r + p : r;
}

export function phase(t, period, epoch) {
  return mod(t - epoch + period / 2, period) - period / 2;
}

export function phaseBin(t, origin, period, bins) {
  return Math.min(bins - 1, Math.floor((mod(t - origin, period) / period) * bins));
}

export function inside(t, c) {
  return mod(phaseBin(t, c.origin, c.period, c.bins) - c.start_bin, c.bins) < c.width_bins;
}

// Python's round and np.rint choose the even integer at ties.
export function roundEven(x) {
  const lo = Math.floor(x);
  return x - lo === 0.5 && lo % 2 === 0 ? lo : Math.round(x);
}
