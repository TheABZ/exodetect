# ExoDetect v2 — reproducible transit candidate screening

A computational astrophysics study of photometric time series, weighted phase-binned box searches, injection recovery and known-planet archival verification. **Synthetic benchmarks and known-planet Kepler archival recovery verified.** No new planet discovery or classifier accuracy is claimed.

![Synthetic injection recovery summary](examples/recovery.svg)

## Reproduce
Python 3.10+ with compatible dependencies:

```sh
python -m pip install -r requirements.txt
python -m pytest -q
python benchmark_v2.py
```

The original v1 demo is retained (benchmark.py, app.py); the dashboard does not expose v2 capabilities. The v2 pipeline uses transit.py. [REPORT_V2.md](REPORT_V2.md) describes the research aims, mathematical derivation, results and limitations. [Metrics](examples/metrics_v2.json) and [injection trials](examples/injection_recovery.csv) record actual offline outputs. The benchmark scripts generate the full light-curve, periodogram and folded-transit figures; the test workflow uploads these as artifacts.

## Archival photometry: Kepler-8 b

```sh
python -m pip install -r requirements-observations.txt
python kepler.py
```

The script downloads a specified Kepler long-cadence Q4 FITS product from MAST, validates target and quarter, selects finite positive PDCSAP flux and uncertainties with quality zero, normalizes with a running median, searches periods from 1–10 days without using the catalog ephemeris, refines the best period locally, and compares the result with the NASA Exoplanet Archive reference period of 3.522498429 days. It writes the source URL, checksum, processed observations and results to observations/. An existing FITS can be provided with --fits path. A [GitHub Actions workflow](https://github.com/TheABZ/exodetect/actions/workflows/observations.yml) runs archival verification on relevant main-branch changes or manual dispatch and uploads results. An inability to download is a failure, not a synthetic substitute. The comparison tolerance is 0.03 days; it is not a formal statistical uncertainty. The reference period is consulted only after the search.

Data provenance: https://lightkurve.github.io/lightkurve/tutorials/1-getting-started/using-light-curve-file-products.html (Q4 example file); https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-8 (catalog reference); https://archive.stsci.edu/missions-and-data/kepler (archive).

## Verified offline results
13 tests passed in the development environment, including a repeat run before publication. For the default injection (period 3.2 d, depth 1.2%, duration 0.18 d), the recovered period is 3.2 d, depth 1.2078%, and duration 0.16 d. Five deterministic seeds at each depth 0.3%, 0.6%, and 1.2% yielded 15/15 period recoveries within 0.03 d. This narrow test suite does not estimate detection completeness across astronomical populations. No calibrated false-alarm probabilities are provided.

## Scientific boundaries
A phase-binned weighted box approximation is not an exact transit shape model. The running median may attenuate signals, especially across gaps and at high duty cycle; uncertainties omit baseline uncertainty and correlated noise. Eclipsing binaries, variability and systematics can produce periodic dimming. Odd/even comparison is a diagnostic, not a validation certificate. One known-planet recovery is verified; this is not a population-level performance evaluation. No radius estimate with limb darkening or dilution correction. See REPORT_V2.md.

## Verified observational result — Kepler-8 b
The archival workflow retrieved and checked the MAST FITS file for KIC 6922244, quarter 4, and retained 3,798 quality-filtered measurements. The blind period search recovered 3.5225 d versus the reference 3.522498429 d, a grid-value difference of 0.000001571 d (not a period uncertainty). Fitted depth was 0.828106%, duration 0.105675 d (2.5362 h), with 25 sampled events and 124 samples inside the selected box. The approximate box depth and duration are not a physical transit fit. This is known-signal recovery, not discovery or independent planet confirmation.

- [Observed metrics](examples/observed_metrics.json) preserved from the workflow output, including input SHA-256.
- [Successful archival workflow and downloadable plots/processed CSV](https://github.com/TheABZ/exodetect/actions/runs/48092059254) (GitHub artifacts expire; the pipeline can regenerate them).
- [Successful test and synthetic benchmark workflow](https://github.com/TheABZ/exodetect/actions/runs/48092059170).
- [Full research report](REPORT_V2.md) and [LinkedIn article draft](ARTICLE.md).


![Observed Kepler-8 b folded transit](examples/observed_folded.svg)

The figure uses medians of the processed archival CSV in 0.01-day bins centered on the recovered transit. Values are rounded to seven decimal places; sample counts and bin centers are preserved in [the summary CSV](examples/observed_folded_bins.csv). The original full-resolution observations and plot are in the archival workflow artifact. No synthetic values were substituted.

## Supplementary observational sensitivity checks

The processed Kepler Q4 CSV from the successful [archival workflow](https://github.com/TheABZ/exodetect/actions/runs/48092059254) was re-analyzed locally. The full fit reproduced the recorded metrics. The baseline spans 89.745446 days with a median cadence of 29.4249 minutes.

| Search | Period (days) | Box depth (%) | Width (days) |
|---|---:|---:|---:|
| Full, 200 bins | 3.5225 | 0.828106 | 0.105675 |
| First time segment, 200 bins | 3.5230 | 0.827608 | 0.105690 |
| Second time segment, 200 bins | 3.5225 | 0.823524 | 0.105675 |
| Full, 100 bins | 3.5225 | 0.828106 | 0.105675 |
| Full, 400 bins | 3.5230 | 0.842532 | 0.096883 |

At fixed full-series period, epoch and duration, withholding each of the 25 in-transit event groups in turn gave a depth range of 0.82635–0.83180%. The out-of-transit baseline was held fixed. This is an event-leverage diagnostic, not a confidence interval. Split searches use already-normalized observations, not independent detrending.

The local period grid spacing is 0.0005 d (43.2 s). The catalog difference of approximately 0.136 s is therefore not a precision or uncertainty estimate. The observed sensitivity to phase resolution and data segment is one full local grid step. No population-level detection rate, new ephemeris or new planet discovery is claimed.

Reproduce these diagnostics after running the archival pipeline:
```sh
python robustness.py observations/observed_processed.csv
```
The [recorded results](examples/robustness.json) and [script](robustness.py) are committed. The existing 13-test suite was rerun locally and passed. The sensitivity script was executed successfully against the archived CSV; it is not part of the original automated tests.
