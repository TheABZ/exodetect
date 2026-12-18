// Circular sky projection. Phase offsets are in days, distances in stellar radii.
// Numerically integrate the Mandel & Agol (2002) intensity law over occulted rings.
function quadrature(n) {
  const nodes = [];
  for (let i = 0; i < n; i++) {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5)),
      slope;
    for (let iter = 0; iter < 12; iter++) {
      let a = 1,
        b = x;
      for (let k = 2; k <= n; k++) [a, b] = [b, ((2 * k - 1) * x * b - (k - 1) * a) / k];
      slope = (n * (a - x * b)) / (1 - x * x);
      const change = b / slope;
      x -= change;
      if (Math.abs(change) < 1e-15) break;
    }
    // The cosine map makes dr vanish at both contact singularities.
    const theta = (Math.PI / 2) * (1 + x);
    nodes.push([
      (1 - Math.cos(theta)) / 2,
      ((Math.PI / 2) * Math.sin(theta)) / ((1 - x * x) * slope * slope),
    ]);
  }
  return nodes;
}
const nodes = quadrature(32);
export function intensity(mu, u1, u2) {
  const q = 1 - mu;
  return 1 - q * (u1 + u2 * q);
}

export function fluxAtSeparation(z, p, u1 = 0, u2 = 0) {
  if (
    ![z, p, u1, u2].every(Number.isFinite) ||
    z < 0 ||
    p < 0 ||
    p > 1 ||
    u1 < 0 ||
    u1 + u2 > 1 ||
    u1 + 2 * u2 < 0
  )
    throw RangeError('Invalid radius or limb profile');
  if (p === 0 || z >= 1 + p) return 1;
  if (!u1 && !u2 && z <= 1 - p) return 1 - p * p;
  const total = 1 - u1 / 3 - u2 / 6;
  // Integral of 2 r I(r) over the completely covered central disc.
  const core = Math.max(0, p - z),
    r2 = core * core;
  const muIntegral = (-2 / 3) * Math.expm1(1.5 * Math.log1p(-r2));
  let blocked = (1 - u1 - u2) * r2 + (u1 + 2 * u2) * muIntegral - u2 * r2 * (1 - r2 / 2);
  if (z > 0) {
    const lo = Math.abs(z - p),
      span = Math.min(1, z + p) - lo;
    for (const [s, w] of nodes) {
      const r = lo + span * s;
      const cosine = (r * r + (z - p) * (z + p)) / (2 * z * r);
      const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
      blocked +=
        ((w * span * 2 * r * angle) / Math.PI) *
        intensity(Math.sqrt(Math.max(0, 1 - r * r)), u1, u2);
    }
  }
  return Math.max(0, Math.min(1, 1 - blocked / total));
}
export function projection(offset, { period, a, b }) {
  if (!(period > 0 && a > 0 && b >= 0 && b <= a && [offset, period, a, b].every(Number.isFinite)))
    throw RangeError('Invalid circular orbit');
  const angle = 2 * Math.PI * ((offset % period) / period);
  const x = a * Math.sin(angle),
    y = b * Math.cos(angle);
  return { x, y, z: Math.hypot(x, y), front: Math.cos(angle) > 0 };
}
export function transitFlux(offset, model) {
  const { front, z } = projection(offset, model);
  return front ? fluxAtSeparation(z, model.p, model.u1, model.u2) : 1;
}
export function duration({ period, p, a, b }) {
  if (b >= 1 + p) return 0;
  if (a <= 1 + p) throw RangeError('Orbit intersects stellar surface');
  return (period / Math.PI) * Math.asin(Math.sqrt(((1 + p) ** 2 - b * b) / (a * a - b * b)));
}
export function properties(model) {
  if (model.mode !== 'limb') return { depth: model.depth, duration: model.duration };
  return { depth: 1 - transitFlux(0, model), duration: duration(model) };
}
