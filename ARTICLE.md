# From Stellar Dimming to Orbital Periods: ExoDetect v2 and the Recovery of Kepler-8 b

## Introduction
How can we identify the presence of an orbiting planet without directly seeing it? A planet crossing its host star can produce a small, repeated decrease in apparent brightness. Finding these signatures in noisy photometry is a computational problem involving physics, statistics and time-series analysis.

ExoDetect v2 is a reproducible computational astrophysics project built to explore this problem. Its objective is not to announce a new planet, but to test a transparent numerical method against controlled simulated signals and then against an already-confirmed planetary system.

## The physical foundation
A small opaque body crossing a uniform stellar disk produces an approximate fractional flux loss δ ≈ (Rp/Rstar)², provided dilution and limb darkening are negligible. Real transit shapes depend on orbital geometry, finite exposure time, stellar limb darkening and other physical effects. Consequently, measuring a periodic dip is not equivalent to confirming a planet or obtaining a precise planetary radius.

## Computational method
For each trial period P, the observation times are folded around a candidate transit center T. A rectangular transit template separates in-transit and out-of-transit measurements. Each observation receives a weight inversely proportional to its variance: wᵢ = 1/σᵢ².

The weighted model minimizes χ² = Σ wᵢ(fᵢ − b + δIᵢ)², where b is the baseline and Iᵢ indicates whether a sample falls inside the candidate box. Minimizing this expression gives the difference between the weighted out-of-transit and in-transit means as the fitted depth. Its formal variance is 1/Wᵢₙ + 1/Wₒᵤₜ.

The algorithm compares the improvement in chi-square with a constant-flux model and searches across periods, durations and phase offsets. Phase binning and circular cumulative sums make the search computationally efficient. A running-median normalization helps remove slower brightness variations, although it may also attenuate transit signals and introduce correlated errors.

## Controlled numerical experiments
The synthetic benchmark used a 40-day light curve containing a 3.2-day periodic transit, slow baseline variations, heteroscedastic Gaussian noise and randomly missing samples. For a depth of 1.2%, ExoDetect recovered a period of 3.2 days and a depth of 1.2078%.

I extended the numerical experiment to three depths: 0.3%, 0.6% and 1.2%, with five deterministic seeds per depth. All 15 trials recovered the prescribed period within 0.03 days. This is a conditional result under the chosen simulation model, not a general detection-completeness estimate.

## Moving beyond simulations: Kepler-8 b
The next stage was an observational benchmark using Kepler Quarter 4 photometry for the confirmed planet Kepler-8 b (KIC 6922244), obtained from the Mikulski Archive for Space Telescopes. The workflow checked the FITS target and quarter, filtered quality flags and invalid photometry, and used the PDCSAP flux and uncertainties.

The search covered 1–10 days and refined the strongest candidate locally. The catalog period was used only for comparison after candidate selection, not to guide the search. Of the original data, 3,798 valid measurements were retained.

The recovered period was 3.5225 days, compared with the NASA Exoplanet Archive reference of 3.522498429 days. The fitted transit depth was approximately 0.8281%, the box duration 2.54 hours, and 25 transit events were sampled.

The close numerical agreement is encouraging, but the grid-value difference is not a measurement uncertainty. The box approximation, finite cadence and detrending constrain the physical interpretation. This is recovery of a known signal, not a new exoplanet discovery.

## Reproducibility and verification
All 13 automated tests passed locally. Both GitHub Actions workflows—the synthetic benchmark and the independent Kepler archive pipeline—completed successfully. The source records the data product, FITS checksum, processed metrics, test suite and reproduction instructions.

## Scientific limitations and future work
This study uses a single known planet and one quarter of photometry. A robust survey would require independent positive and negative targets, additional injection conditions, false-alarm calibration, red-noise analysis, a physical limb-darkened transit model and comparisons with established Box Least Squares implementations. Odd/even depth agreement is only a screening diagnostic.

## Conclusion
ExoDetect illustrates how a physics-based problem can be translated into a computational model, tested in controlled experiments and checked against real observations. What makes this project valuable to me is the full scientific workflow: formulate assumptions, derive the numerical method, test its implementation, compare with independent reference information and report the limitations.

Source code and research documentation: https://github.com/TheABZ/exodetect

Observational workflow: https://github.com/TheABZ/exodetect/actions/runs/48092059254

References: Kovács, Zucker & Mazeh (2002), https://doi.org/10.1051/0004-6361:20020802; Mandel & Agol (2002), https://doi.org/10.1086/345520; NASA Exoplanet Archive, https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-8; MAST Kepler data, https://archive.stsci.edu/missions-and-data/kepler.

#Astrophysics #Exoplanets #ScientificComputing #ComputationalPhysics #Python #Kepler
