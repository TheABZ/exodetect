export const defaults = Object.freeze({
  period: 3.2,
  duration: 0.18,
  depth: 0.012,
  epoch: 0.7,
  noise: 0.002,
  baseline: 40,
  cadence: 0.025,
  missing: 0.12,
  seed: 42,
  window: 1.5,
});
export const presets = {
  'Reference model': defaults,
  'Shallow transit': { ...defaults, depth: 0.003 },
  'Noisy photometry': { ...defaults, noise: 0.005 },
  'Sparse cadence': { ...defaults, missing: 0.42, cadence: 0.05 },
};
