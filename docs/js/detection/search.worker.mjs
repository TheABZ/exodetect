import { search } from './bls.mjs';
import { recover } from './recovery.mjs';

// Each job owns its worker. The view can terminate a CPU-bound job immediately.
self.onmessage = ({ data: { job, data, options } }) => {
  const report = (progress) => postMessage({ progress });
  try {
    const result = job === 'search' ? search(data, options, report) : recover(report);
    postMessage({ result });
  } catch (error) {
    postMessage({ error: error.message });
  }
};
