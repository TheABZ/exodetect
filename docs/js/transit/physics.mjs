// IAU nominal solar GM and equatorial radii, SI units.
const GM = 1.3271244e20,
  solarRadius = 6.957e8,
  AU = 149597870700;
export function radiusClass(r) {
  if (!(r > 0)) return 'No radius estimate';
  if (r < 1) return 'Sub-Earth';
  if (r < 3) return 'Super-Earth/Mini-Neptune';
  if (r < 8) return 'Neptune-size';
  return 'Gas Giant / Hot Jupiter';
}
export function characterize({
  period,
  depth,
  duration,
  starRadius = 1,
  starMass = 1,
  teff = 5772,
  albedo = 0.3,
}) {
  if (
    ![period, depth, starRadius, starMass, teff, albedo].every(Number.isFinite) ||
    Math.min(period, starRadius, starMass, teff) <= 0 ||
    depth < 0 ||
    depth > 1 ||
    albedo < 0 ||
    albedo > 1
  )
    throw RangeError('Invalid stellar parameters or depth');
  const radius = starRadius * solarRadius;
  const rp = radius * Math.sqrt(depth);
  const a = Math.cbrt(GM * starMass * ((period * 86400) / (2 * Math.PI)) ** 2);
  const earth = rp / 6378100;
  return {
    earth,
    jupiter: rp / 71492000,
    au: a / AU,
    scaled: a / radius,
    temperature: teff * Math.sqrt(radius / (2 * a)) * (1 - albedo) ** 0.25,
    label: radiusClass(earth),
    duty: duration === undefined ? null : duration / period,
  };
}
