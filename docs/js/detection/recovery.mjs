import { simulate } from '../transit/simulate.mjs';
import { detrend } from '../transit/detrend.mjs';
import { search } from './bls.mjs';

export const depths = [0.003, 0.006, 0.012];
export function recover(progress = () => {}) {
  const rows = [];
  for (const depth of depths)
    for (let seed = 0; seed < 5; seed++) {
      const { candidate: c } = search(detrend(simulate({ seed, depth })));
      rows.push([
        depth,
        seed,
        c.period,
        c.depth,
        c.delta_chi2,
        Number(Math.abs(c.period - 3.2) < 0.03),
      ]);
      progress(rows.length / 15);
    }
  return rows;
}
