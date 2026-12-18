// Floating-mean weighted least squares (Zechmeister & Kürster 2009).
// Project out the constant before solving the 2x2 normal equations.
export function gls({ t, f, e }, periods, progress = () => {}) {
  if (t.length !== f.length || t.length !== e.length || !periods.length || t.length < 3)
    throw RangeError('Invalid GLS input');
  const weights = Float64Array.from(e, (s) => 1 / (s * s));
  let W = 0,
    Y = 0;
  for (let i = 0; i < t.length; i++) {
    if (!(
      e[i] > 0 &&
      Number.isFinite(weights[i]) &&
      Number.isFinite(f[i]) &&
      Number.isFinite(t[i])
    ))
      throw RangeError('Invalid GLS sample');
    W += weights[i];
    Y += weights[i] * (f[i] - f[0]);
  }
  const y = Float64Array.from(f, (v, i) => weights[i] * (v - f[0] - Y / W));
  const variance = y.reduce((sum, v, i) => sum + v * (f[i] - f[0] - Y / W), 0);
  const powers = new Float64Array(periods.length);
  for (let j = 0; j < periods.length; j++) {
    const p = periods[j];
    if (!Number.isFinite(p) || p <= 0) throw RangeError('Positive GLS period required');
    if (variance === 0) continue;
    let C = 0,
      S = 0,
      cc = 0,
      ss = 0,
      cs = 0,
      yc = 0,
      ys = 0;
    const omega = (2 * Math.PI) / p;
    for (let i = 0; i < t.length; i++) {
      const angle = omega * (t[i] - t[0]),
        c = Math.cos(angle),
        s = Math.sin(angle),
        w = weights[i];
      C += w * c;
      S += w * s;
      cc += w * c * c;
      ss += w * s * s;
      cs += w * c * s;
      yc += y[i] * c;
      ys += y[i] * s;
    }
    cc -= (C * C) / W;
    ss -= (S * S) / W;
    cs -= (C * S) / W;
    const det = cc * ss - cs * cs;
    // If sine and cosine are collinear, fit the better resolved column.
    const explained =
      det > 1e-13 * W * W
        ? (ss * yc * yc + cc * ys * ys - 2 * cs * yc * ys) / det
        : Math.max(cc, ss) < 1e-13 * W
          ? 0
          : cc > ss
            ? (yc * yc) / cc
            : (ys * ys) / ss;
    powers[j] = Math.min(1, Math.max(0, explained / variance));
    if (j % 64 === 0 || j + 1 === periods.length) progress((j + 1) / periods.length);
  }
  return powers;
}
