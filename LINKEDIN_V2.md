# ExoDetect v2 — LinkedIn announcement
Following GeoSeis AI and QuantumLab, ExoDetect explores how periodic changes in stellar brightness can reveal an orbiting planetary signal.

The project implements uncertainty-weighted box fitting, time-series detrending, phase folding and injection recovery. All 13 local tests passed, all 15 controlled synthetic trials recovered the injected 3.2-day period, and both GitHub workflows passed.

Using actual Kepler Quarter 4 photometry for Kepler-8 b, ExoDetect recovered a period of 3.5225 days from 3,798 retained observations, compared with the catalog value of 3.522498429 days. The fitted transit depth was approximately 0.8281%.

This is a recovery of an already-confirmed planet, not a new discovery; the period-grid agreement is not a formal measurement uncertainty.

Full article: ARTICLE.md
Repository: https://github.com/TheABZ/exodetect
Verified workflow: https://github.com/TheABZ/exodetect/actions/runs/48092059254
#Astrophysics #Exoplanets #ScientificComputing #ComputationalPhysics #Python #Kepler
