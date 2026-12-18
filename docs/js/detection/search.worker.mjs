import { gls } from './lomb-scargle.mjs';
import { search } from './bls.mjs';
import { recover } from './recovery.mjs';

// Each job owns its worker. The view can terminate a CPU-bound job immediately.
self.onmessage = ({ data: { job, data, options } }) => {
  const report = (progress) => postMessage({ progress });
  try {
    if (job === 'recover') {
      postMessage({ result: recover(report) });
      return;
    }
    const result = search(data, options, (p) => report(p * 0.6));
    result.gls = gls(data, options.periods, (p) => report(0.6 + 0.4 * p));
    postMessage({ result });
  } catch (error) {
    postMessage({ error: error.message });
  }
};
