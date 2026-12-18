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
    const buffer = new Float64Array(2 * radius + 1);
    // Replicate scipy.ndimage.median_filter(mode='nearest') within each segment.
    for (let i = start; i < end; i++) {
      for (let j = -radius; j <= radius; j++)
        buffer[j + radius] = f[Math.max(start, Math.min(end - 1, i + j))];
      trend[i] = buffer.sort()[radius];
      if (!(trend[i] > 0)) throw new Error('Nonpositive baseline');
    }
    start = end;
  }
  return { t, f: f.map((x, i) => x / trend[i]), e: e.map((x, i) => x / trend[i]), trend };
}
