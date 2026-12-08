# ExoDetect v2: Weighted transit screening and injection recovery

## Abstract
This project investigates whether a weighted phase-binned box search recovers periodic transit-like dimming in simulated stellar photometry with trends, heteroscedastic noise and missing observations. It extends a simpler unweighted search with running-median normalization, weighted least squares, diagnostic statistics and a reproducible injection study. The default simulated period of 3.2 days was recovered on the trial grid, with a recovered depth of 1.2078% versus an injection of 1.2%. All 15 period recovery trials succeeded under the prescribed test conditions. A separate archival benchmark retrieved Kepler-8 b photometry on GitHub Actions and recovered a 3.5225-day period from 3,798 quality-filtered measurements. The catalog reference is 3.522498429 days. This is known-signal recovery, not discovery.

## 1. Aim and objectives
The aim is to assess the reproducibility and numerical behavior of a simple transit-candidate search under controlled conditions. Objectives: model transit-like signals; normalize trends; implement weighted box fitting; compare recovery across injected depths; inspect odd/even transit depths; prepare a reproducible known-planet archival check. This is not a discovery survey or validation of a novel detection algorithm.

## 2. Physical model
A transit reduces measured stellar flux when an orbiting body crosses the visible stellar disk. For a uniform stellar disk, a small opaque body and negligible dilution, the fractional depth is approximately δ=(Rp/Rstar)^2. Limb darkening, grazing geometry, blending and integration time modify this approximation. For a circular orbit, Kepler's third law relates period and orbital scale: P²=4π²a³/[G(Mstar+Mp)]. Photometric periodicity alone does not determine mass or confirm planetary origin.

## 3. Weighted box derivation
Let observations be (t_i, f_i, σ_i), with positive uncertainty σ_i and weights w_i=σ_i^(-2). For trial period P, epoch T and duration D, define centered phase φ_i=((t_i−T+P/2) mod P)−P/2 and indicator I_i=1 when |φ_i|<D/2. A two-level model f_i≈b−δ I_i yields χ²=Σ w_i(f_i−b+δI_i)². Setting the derivatives to zero gives the weighted in- and out-of-transit means μ_in=Σ_in(w_i f_i)/W_in and μ_out=Σ_out(w_i f_i)/W_out, where W is summed weight. Thus δ=μ_out−μ_in and b=μ_out. Independent Gaussian uncertainties with fixed weights give Var(δ)=1/W_in+1/W_out. The improvement over a constant model is Δχ²=δ²/(1/W_in+1/W_out), constrained to δ≥0 for transit-like dimming. The search ranks by this improvement, not by a calibrated global false alarm probability. The number of searched trials and correlated noise invalidate a naive single-trial significance interpretation.

## 4. Numerical implementation
For each trial period, fold relative times into 200 equal phase bins. Compute counts, weighted sums and weights by bin. Circular cumulative sums evaluate contiguous candidate windows including wraparound. Widths correspond approximately to trial durations of 0.10, 0.16 and 0.22 days. Windows require at least five in- and out-of-transit observations. The grid spans 1–6 days in 0.005-day increments for simulations. The period grid and phase resolution limit estimates; a recovered exact grid value is not an uncertainty interval. For N observations, B phase bins, K durations and M trial periods, the dominant cost is O(M(N+KB)), after sorting/cleaning.

## 5. Data preparation and simulation design
The simulation spans 40 days with 0.025-day cadence and approximately 12% randomly missing points. Injected depth is multiplicative on a slow sinusoidal baseline: baseline=1+0.004 sin(2πt/9)+0.002 cos(2πt/16). Independent Gaussian errors have standard deviations sampled uniformly between 0.7 and 1.3 times 0.002. Transits repeat every 3.2 days at epoch 0.7 d, duration 0.18 d. Clean invalid inputs, sort timestamps, and normalize by a 1.5-day cadence-based median filter applied across separate large-gap segments; divide uncertainties by the same trend. Baseline uncertainty is ignored. The filter can attenuate transits and is not a general detrending solution.

## 6. Results
| Quantity | Value |
|---|---:|
| Injected period | 3.2 d |
| Recovered period | 3.2 d |
| Injected / recovered depth | 0.012 / 0.01207798 |
| Injected / recovered duration | 0.18 / 0.16 d |
| Recovered epoch | 0.704 d |
| Formal depth uncertainty | 0.00022960 |
| Formal depth SNR | 52.61 |
| In-transit samples | 78 |
| Sampled events | 13 |
| Odd/even depth difference | 0.00027126 |

The duration difference reflects trial width and phase resolution. The formal SNR is conditional on the fitted box and independent noise approximation; it is not a detection significance. A five-seed study at each injected depth (0.003, 0.006 and 0.012) recovered all periods within 0.03 d. This is a small conditional recovery experiment, not a measurement of astrophysical survey completeness. See the committed CSV for trial-level results.

![Synthetic recovery summary](examples/recovery.svg)

Run benchmark_v2.py or download the synthetic benchmark artifact from Actions for the full four-panel PNG.

## 7. Observational verification protocol
Kepler-8 b is an already-confirmed planet, with reference period 3.522498429 d listed in the NASA Exoplanet Archive. Use the Q4 long-cadence product kplr006922244-2010078095331_llc.fits, verify the header target and quarter, require zero quality flags and positive finite photometry/uncertainty, and use PDCSAP flux. Search 1–10 days, then refine around the highest-scoring candidate; compare with the catalog only after the search. Report input checksum, time reference, fitted period, period difference, depth, duration, sampled events and odd/even diagnostic. A tolerance of 0.03 days is a predefined engineering acceptance check, not an inferred uncertainty. The local environment could not reach MAST, but the [GitHub archival workflow](https://github.com/TheABZ/exodetect/actions/runs/48092059254) subsequently downloaded the specified FITS, passed the header check, generated processed photometry and plots, and passed the predefined recovery tolerance. The actual metrics are preserved in [examples/observed_metrics.json](examples/observed_metrics.json).

## 8. Verification and limitations
All 13 offline tests passed, including original tests and eight additions checking cleaning, phase folding, flat signals, recovery, weight scaling, detrending, input rejection and diagnostics. They do not establish general performance on real light curves. The independent known-planet archival check supplies one observational benchmark. No formal noise-only population, red-noise calibration, injection across varying periods, stellar types, gaps or blending, or astrophysical false-positive rejection was undertaken. A follow-on study should include independent targets and negative controls, comparison with Astropy BLS, and a full transit model including limb darkening. Cloud deployment is unnecessary.

## 9. Reproduction and references
Run python -m pytest -q and python benchmark_v2.py after installing dependencies. The observational workflow is independent from offline verification. Both [test and benchmark CI](https://github.com/TheABZ/exodetect/actions/runs/48092059170) and [archival CI](https://github.com/TheABZ/exodetect/actions/runs/48092059254) completed successfully for source commit 537a43ac.

- Kovács, G., Zucker, S., & Mazeh, T. (2002). A box-fitting algorithm in the search for periodic transits. Astronomy & Astrophysics 391, 369–377. https://doi.org/10.1051/0004-6361:20020802
- Mandel, K., & Agol, E. (2002). Analytic light curves for planetary transit searches. Astrophysical Journal Letters 580, L171–L175. https://doi.org/10.1086/345520
- Astropy documentation, Box Least Squares Periodogram. https://docs.astropy.org/en/stable/timeseries/bls.html
- NASA Exoplanet Archive, Kepler-8. https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-8
- MAST, Kepler mission data. https://archive.stsci.edu/missions-and-data/kepler
- Lightkurve documentation, Using Light Curve Files. https://lightkurve.github.io/lightkurve/tutorials/1-getting-started/using-light-curve-file-products.html

## 10. Observational results and interpretation

| Quantity | Measured or fitted result |
|---|---:|
| Target | KIC 6922244 (Kepler-8), Q4 |
| Retained measurements | 3798 |
| Catalog reference period | 3.522498429 d |
| Recovered trial-grid period | 3.5225 d |
| Absolute period difference | 0.000001571 d |
| Box depth | 0.0082810622 (0.828106%) |
| Box duration | 0.105675 d (2.5362 h) |
| Candidate center | 353.6028701446 d relative to BJD 2454833 |
| In-box samples | 124 |
| Sampled events | 25 |
| Formal box depth error | 0.0000138981 |
| Odd/even depth difference | 0.00000149269 |

The observed light curve exhibits repeated dimming and a dominant period-search peak near 3.5225 d. The folded curve shows a rounded transit profile; the fitted box is an approximation, not a physical limb-darkened model. The close grid-value comparison is not evidence for sub-second period precision: no period confidence interval, timing analysis, or red-noise calibration was performed. The formal depth error is conditional on the model and supplied independent uncertainties. Secondary peaks are consistent with harmonics or aliases; distinguishing them requires additional diagnostics. The odd/even comparison cannot independently reject eclipsing binaries. The target was deliberately selected as a known planet and only one quarter was analyzed. This result is a reproducible observational sanity check, not discovery, a new ephemeris, or survey completeness.

[Original workflow plots and processed observations](https://github.com/TheABZ/exodetect/actions/runs/48092059254) are available as downloadable artifacts while retained. The FITS source, reference epoch and SHA-256 are recorded in the JSON; re-running the workflow recreates the products.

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
