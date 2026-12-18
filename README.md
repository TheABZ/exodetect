# ExoDetect | Exoplanet Transit Modeling Workbench

ExoDetect simulates stellar photometry and searches for periodic dimming with a weighted, phase-binned box model. The synthetic experiments test recovery under controlled conditions. Kepler-8 b is a known-planet example. Neither experiment establishes a new discovery or a survey detection rate.

**Planned GitHub Pages site** — [https://theabz.github.io/exodetect/](https://theabz.github.io/exodetect/). To publish, choose **Deploy from a branch** in Settings → Pages, then select `main` and `/docs`. The static site uses relative URLs and needs no build, server-side code, external APIs or package installation.

## Browser quickstart

From the repository root, run the following command and open `http://127.0.0.1:4873/`. Serving the directory over HTTP allows the browser to load ES modules, local data and module workers.

```sh
python -m http.server 4873 --bind 127.0.0.1 --directory docs
```

1. **Transit Modeling** — Set the period, depth, duration, epoch, noise, sampling and seed. Compare the raw and normalized data. Adjust the trial period to see how folding aligns repeated dips.
2. **Detection & Recovery** — Opening this lab searches the current synthetic model. Edit the grid and choose **Run search** to recompute. Select a periodogram peak or enter a period to inspect the nearest sampled trial. Compare the odd and even depths. **Run 15 trials** uses the fixed benchmark parameters independently of edits to the model.
3. **Kepler Observations** — Inspect the recorded Q4 results and change the sensitivity plot quantity. The 50 near-transit bins summarize 552 of 3,798 retained samples. The static site contains no full time series and makes no live archive requests. Its reported fits and event-leverage extrema come from the Python study.

Each chart exports a self-contained light SVG, a 2400 × 1120 PNG and numeric CSV data. Periods, epochs and durations in the calculations use days. Fractional depths convert to percentages by multiplying by 100. Empty numeric cells in exported tables denote unavailable values.

## Numerical verification

The Python reference is in `transit.py`. The browser modules in `docs/js/` implement the same weighted box search and median normalization. The fitted window includes its first bin and excludes the bin after its last, including across the phase seam. Candidates retain the grid origin, bin count, start and width so event counts and diagnostics use the exact fitted samples. Cycle zero at the fitted epoch is Event 1 (odd).

The browser uses Mulberry32 and Box–Muller draws. NumPy uses a different random sequence, so matching seed numbers alone do not imply matching measurements. Node tests compare identical Python-generated inputs, including normalized flux, candidate parameters, periodogram scores and boundary cases. Separate tests check the browser's recovery outcomes. The archived trial table retains the original Python results.

```sh
# Node 24, with no npm install
node --test tests/web/*.test.mjs

# Python 3.10+ with compatible dependencies
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m pytest -q
```

To intentionally refresh the numerical fixtures after reviewing a Python change, run `PYTHONPATH=. python tests/web/generate_fixtures.py` from the repository root, inspect the diff and rerun both suites. The Node suite also checks that the four files in `docs/data/` match the originals in `examples/`.

![Synthetic injection recovery summary](examples/recovery.svg)

## Python benchmarks

The commands below regenerate outputs in `examples/`, including tracked results. Use a scratch copy for a comparison that preserves the historical files.

```sh
python benchmark.py
python benchmark_v2.py
```

The v1 demo (`python -m streamlit run app.py`) uses the unweighted search in `exodetect.py`. The weighted v2 benchmark uses `transit.py`. [REPORT_V2.md](REPORT_V2.md) documents the derivation, experiments and limitations. [Metrics](examples/metrics_v2.json) and [injection trials](examples/injection_recovery.csv) record the offline results. Both benchmark scripts generate figures that the Python test workflow uploads as artifacts.

## Archival photometry: Kepler-8 b

```sh
python -m pip install -r requirements-observations.txt
python kepler.py
```

The script downloads a specified Kepler long-cadence Q4 FITS product from MAST, validates target and quarter, selects finite positive PDCSAP flux and uncertainties with quality zero, normalizes with a running median, searches periods from 1–10 days without using the catalog ephemeris, refines the best period locally, and compares the result with the NASA Exoplanet Archive reference period of 3.522498429 days. It writes the source URL, checksum, processed observations and results to observations/. An existing FITS can be provided with --fits path. A [GitHub Actions workflow](https://github.com/TheABZ/exodetect/actions/workflows/observations.yml) runs archival verification on relevant main-branch changes or manual dispatch and uploads results. An inability to download is a failure, not a synthetic substitute. The comparison tolerance is 0.03 days; it is not a formal statistical uncertainty. The reference period is consulted only after the search.

Data provenance: https://lightkurve.github.io/lightkurve/tutorials/1-getting-started/using-light-curve-file-products.html (Q4 example file); https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-8 (catalog reference); https://archive.stsci.edu/missions-and-data/kepler (archive).

## Verified offline results
For the default injection (period 3.2 d, depth 1.2%, duration 0.18 d), the recovered period is 3.2 d, depth 1.2078%, and duration 0.16 d. Five deterministic seeds at each depth 0.3%, 0.6%, and 1.2% yielded 15/15 period recoveries within 0.03 d. This narrow test suite does not estimate detection completeness across astronomical populations. No calibrated false-alarm probabilities are provided.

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
The [recorded results](examples/robustness.json) and [script](robustness.py) are committed. The original study ran 13 Python tests. The current suite adds two regression tests. The sensitivity script was executed successfully against the archived CSV; it is not part of the original automated tests.

## Author

Developed by [Gabriel Chiazor Unomah](https://github.com/TheABZ) (`THEABZBRAND`) · [Substack](https://substack.com/@gabrielunomah)
