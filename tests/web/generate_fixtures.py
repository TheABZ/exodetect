"""Run from the project root with PYTHONPATH=. to refresh Python references."""
from dataclasses import asdict
import json
from pathlib import Path

import numpy as np

from transit import detrend, diagnostics, injection, phase, search, in_transit

HERE = Path(__file__).resolve().parent


def save(name, obj):
    (HERE / 'fixtures' / (name + '.json')).write_text(
        json.dumps(obj, allow_nan=False, separators=(',', ':')) + '\n'
    )


def reference(name, t, f, e, periods, durations, bins, normalize=False):
    data = dict(t=t.tolist(), f=f.tolist(), e=e.tolist())
    if normalize:
        t, f, e, trend = detrend(t, f, e)
        data.update(trend=trend.tolist(), normalized=f.tolist(), errors=e.tolist())
    c, scores = search(t, f, e, periods, durations, bins)
    assert c.n_in == in_transit(t, c).sum()
    save(name, dict(**data, periods=list(periods), durations=durations, bins=bins,
                    candidate=asdict(c), scores=scores.tolist(),
                    phases=phase(t, c.period, c.epoch).tolist(),
                    diagnostics=diagnostics(t, f, e, c)))


reference('synthetic-default', *injection(), np.linspace(1, 6, 1001), [.1, .16, .22], 200, True)
t = np.arange(120.)
reference('boundary-case', t, np.where(t % 20 == 0, .98, 1.), np.ones_like(t), [20], [1], 20)
# Asymmetric depths, nonuniform errors and a window across the folding seam.
reference('weighted-box', t-50, 1 - .02*(t % 20 == 19) - .01*(t % 20 == 0),
          .01*(1 + t % 3), [19, 20, 21], [2], 20)
examples = HERE.parents[1] / 'examples'
observed = json.loads((examples / 'observed_metrics.json').read_text())
robust = json.loads((examples / 'robustness.json').read_text())
folded = np.loadtxt(examples / 'observed_folded_bins.csv', skiprows=1, delimiter=',')
assert robust['full'] == observed['candidate']
save('kepler-summary', dict(rows=folded.tolist(), period=observed['candidate']['period'],
                            difference_s=observed['period_error_days'] * 86400,
                            depths=[robust['phase_bins']['100']['depth'], robust['full']['depth'],
                                    robust['phase_bins']['400']['depth']],
                            range=robust['leave_one_event_depth']))
