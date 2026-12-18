/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { transitFlux } from './limb-darkening.mjs';
import { phase } from './phase.mjs';
import { defaults } from './presets.mjs';

// Mulberry32, independent of NumPy's PCG64. Box–Muller supplies normal deviates.
function generator(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export function baselineAt(t) {
  return 1 + 0.004 * Math.sin((2 * Math.PI * t) / 9) + 0.002 * Math.cos((2 * Math.PI * t) / 16);
}
export function simulate(options = {}) {
  const model = { ...defaults, ...options };
  const { period, duration, depth, epoch, noise, baseline, cadence, missing, seed } = model;
  if (
    ![period, duration, depth, epoch, noise, baseline, cadence, missing].every(Number.isFinite) ||
    !(
      period > duration &&
      duration > 0 &&
      depth >= 0 &&
      depth < 1 &&
      noise > 0 &&
      cadence > 0 &&
      baseline > 0 &&
      baseline / cadence <= 100000 &&
      missing >= 0 &&
      missing < 1 &&
      Number.isSafeInteger(seed)
    )
  )
    throw new RangeError('Invalid simulation parameters');
  const random = generator(seed);
  const times = [];
  for (let i = 0; i * cadence < baseline; i++) if (random() > missing) times.push(i * cadence);
  const t = Float64Array.from(times);
  const e = t.map(() => noise * (0.7 + 0.6 * random()));
  const signal =
    model.mode === 'limb'
      ? t.map((time) => baselineAt(time) * transitFlux(time - epoch, model))
      : t.map(
          (time) =>
            baselineAt(time) *
            (Math.abs(phase(time, period, epoch)) < duration / 2 ? 1 - depth : 1),
        );
  const f = signal.map(
    (value, i) =>
      value + e[i] * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()),
  );
  return { t, f, e, signal };
}
