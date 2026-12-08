"""Reproduce offline injection benchmarks; not a real-data result."""
import json
from dataclasses import asdict
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from transit import injection,detrend,search,phase,diagnostics
OUT=Path('examples');OUT.mkdir(exist_ok=True)
periods=np.linspace(1,6,1001)
t,f,e=injection();t,y,dy,trend=detrend(t,f,e);c,power=search(t,y,dy,periods)
rows=[]
for depth in [.003,.006,.012]:
    for seed in range(5):
        tt,ff,ee=injection(seed=seed,depth=depth);tt,ff,ee,_=detrend(tt,ff,ee);r,_=search(tt,ff,ee,periods)
        rows.append([depth,seed,r.period,r.depth,r.delta_chi2,abs(r.period-3.2)<.03])
rows=np.asarray(rows)
np.savetxt(OUT/'injection_recovery.csv',rows,delimiter=',',header='injected_depth,seed,recovered_period,recovered_depth,delta_chi2,period_recovered',comments='')
result={'data_type':'synthetic','candidate':asdict(c),'diagnostics':diagnostics(t,y,dy,c),'period_error_days':abs(c.period-3.2),'recovery_by_depth':{str(d):int(rows[rows[:,0]==d,5].sum()) for d in [.003,.006,.012]},'trials_per_depth':5,'note':'No observational data in this benchmark; recovery conditional on this simulation.'}
(OUT/'metrics_v2.json').write_text(json.dumps(result,indent=2)+'\n')
fig,ax=plt.subplots(2,2,figsize=(11,7),layout='constrained');ax[0,0].scatter(t,f,s=3,alpha=.6);ax[0,0].plot(t,trend);ax[0,0].set(title='A | Synthetic photometry and baseline',xlabel='Time (d)',ylabel='Relative flux');ax[0,1].plot(periods,power);ax[0,1].axvline(c.period,ls='--');ax[0,1].set(title='B | Weighted box search',xlabel='Period (d)',ylabel='Delta chi-square');ax[1,0].scatter(phase(t,c.period,c.epoch),y,s=3,alpha=.4);ax[1,0].axvspan(-c.duration/2,c.duration/2,alpha=.2);ax[1,0].set(xlim=(-.5,.5),title='C | Folded candidate',xlabel='Time from transit (d)',ylabel='Normalized flux');ax[1,1].bar([str(d*100)+'%' for d in [.003,.006,.012]], [result['recovery_by_depth'][str(d)]/5 for d in [.003,.006,.012]]);ax[1,1].set(ylim=(0,1.05),title='D | Period recovery (5 seeds per depth)',xlabel='Injected depth',ylabel='Recovery fraction');fig.suptitle('ExoDetect v2 — synthetic injection study');fig.savefig(OUT/'benchmark_v2.png',dpi=170);print(json.dumps(result,indent=2))
