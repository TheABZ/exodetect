# ExoDetect | Exoplanet Transit Modeling, Characterization & Vetting Workbench

ExoDetect simulates stellar photometry, searches light curves for periodic dimming and screens candidate signals. The synthetic experiments measure recovery under controlled conditions. Kepler-8 b is a known-planet example.

[GitHub Pages](https://theabz.github.io/exodetect/) serves `main:/docs`. The workbench uses native ES modules, a Web Worker and SVG. It needs no build, backend or external API.

**Research manuscript**  ·  [Recovering Periodic Exoplanet Transit Signatures from Irregular Photometry](ExoDetect-Manuscript.pdf)  ·  [Download PDF](https://github.com/TheABZ/exodetect/raw/refs/heads/main/ExoDetect-Manuscript.pdf) (15 pages, 361 KB)

## Browser quickstart

From the repository root, start a static server and open `http://127.0.0.1:4873/`.

```sh
python -m http.server 4873 --bind 127.0.0.1 --directory docs
```

1. **Transit Modeling** — Choose a box or a quadratic limb-darkened transit. Hover, scrub or play the folded model to see the projected orbit. Adjust the host star, noise and cadence, then compare raw and normalized flux.
2. **Detection & Recovery** — Run a weighted box least squares (BLS) search. Select a peak, overlay generalized Lomb–Scargle (GLS), inspect residuals in ppm and review the vetting flags. **Mask Candidate & Search Residuals** removes the strongest BLS window even when another peak is selected. Clear masks to restore all samples. **Run 15 trials** repeats the fixed synthetic benchmark independently of the current input.
3. **Kepler Observations** — Inspect the archived Q4 results. The 50 near-transit bins summarize 552 of 3,798 retained samples. The Python study supplies the fits, sensitivity results and event-leverage extrema.

**Load Custom Light Curve** accepts a local CSV file up to 8 MiB or pasted rows in either of the first two labs. Provide 20–50,000 finite samples spanning time in days, with an optional `time,flux,flux_err` header. Positive errors give inverse-variance weights. Omitting the error column gives equal weights and disables formal significance estimates. The browser sorts the rows and divides by a running median or a single global median. Lab 02 searches the normalized observations automatically.

**Copy Shareable Link** includes the lab, theme, model, sampling and stellar parameters. Measurements and masks stay in the current tab. Each figure exports a self-contained light SVG, a 2400 × 1120 PNG (2400 × 1680 for geometry) and a numeric CSV. The periodogram CSV includes both original scores. Empty cells denote unavailable values.

## Model assumptions and vetting

- The circular, instantaneous transit model integrates the quadratic intensity law of Mandel & Agol (2002) over occulted stellar rings. It integrates fully covered rings analytically and uses 32-point Gauss–Legendre quadrature for partial coverage.
- Radius uses R★√δ. Limb darkening, grazing and dilution can bias it. The size labels change at 1, 3 and 8 Earth radii. Transit depth alone cannot determine mass or atmosphere. The Kepler estimate of a/R★ assumes negligible planet mass and is independent of the geometry slider. Equilibrium temperature assumes uniform heat redistribution and the chosen Bond albedo.
- SDE measures the peak BLS score above the grid mean in population standard deviations. GLS fits a floating mean and a sinusoid on the same period grid. Its power is the fractional reduction in weighted squared error. The overlay scales BLS by its peak. Neither statistic gives a false-alarm probability here.
- Odd/even and half-period eclipse checks flag differences at 3σ and 5σ under independent errors. The secondary baseline excludes both windows. Fewer than three sampled events warrant inspection. The optional limb fit scans a small set of durations and impact parameters with a timing adjustment of up to one phase bin. Treat U/V shape and the badges as screening aids. Overlapping transits and aliases can survive or be lost during masking.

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
