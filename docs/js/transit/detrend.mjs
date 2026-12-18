import { roundEven } from './phase.mjs';

export function clean({ t, f, e }) {
  if (!t || t.length !== f?.length || t.length !== e?.length)
    throw new Error('Expected paired time, flux and error arrays');
  const index = [];
  for (let i = 0; i < t.length; i++) {
    if (Number.isFinite(t[i]) && Number.isFinite(f[i]) && Number.isFinite(e[i]) && e[i] > 0)
      index.push(i);
  }
  index.sort((a, b) => t[a] - t[b]);
  if (index.length < 20 || t[index[0]] === t[index.at(-1)])
    throw new Error('Need at least 20 valid samples spanning time');
  const take = (a) => Float64Array.from(index, (i) => a[i]);
  return { t: take(t), f: take(f), e: take(e) };
}

export function detrend(data, window = 1.5) {
  if (!Number.isFinite(window) || window <= 0) throw new Error('Positive window required');
  const { t, f, e } = clean(data);
  const dt = t.slice(1).map((x, i) => x - t[i]);
  const sorted = dt.filter((x) => x > 0).sort();
  const cadence =
    (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
  const gap = Math.max(5 * cadence, window / 2);
  const trend = new Float64Array(t.length);
  const half = Math.floor(roundEven(window / cadence) / 2);
  let start = 0;
  for (let end = 1; end <= t.length; end++) {
    if (end < t.length && dt[end - 1] <= gap) continue;
    const radius = Math.min(half, Math.floor((end - start - 1) / 2));
    // A rolling rank tree avoids sorting a fresh window at every cadence.
    // Clamp edges inside each segment as in scipy's nearest padding.
    const levels = f.slice(start, end).sort();
    const rank = new Map(Array.from(levels, (value, i) => [value, i]));
    let size = 1;
    while (size < levels.length) size *= 2;
    const counts = new Int32Array(size * 2);
    function change(index, delta) {
      const sample = f[Math.max(start, Math.min(end - 1, index))];
      for (let j = size + rank.get(sample); j >= 1; j >>= 1) counts[j] += delta;
    }
    for (let j = -radius; j <= radius; j++) change(start + j, 1);
    for (let i = start; i < end; i++) {
      let j = 1,
        k = radius;
      while (j < size) {
        j *= 2;
        if (counts[j] <= k) {
          k -= counts[j];
          j++;
        }
      }
      trend[i] = levels[j - size];
      if (!(trend[i] > 0)) throw new Error('Nonpositive baseline');
      change(i - radius, -1);
      change(i + radius + 1, 1);
    }
    start = end;
  }
  return { t, f: f.map((x, i) => x / trend[i]), e: e.map((x, i) => x / trend[i]), trend };
}
