import json
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from exodetect import simulate,search
out=Path(__file__).parent/'examples'; out.mkdir(exist_ok=True)
t,f=simulate(); b,p,s=search(t,f)
np.savetxt(out/'synthetic.csv',np.c_[t,f],delimiter=',',header='time,flux',comments='')
(out/'result.json').write_text(json.dumps(b,indent=2))
phase=(t-b['epoch']+b['period']/2)%b['period']-b['period']/2
fig,ax=plt.subplots(3,1,figsize=(10,9),layout='constrained')
ax[0].scatter(t,f,s=3,alpha=.65); ax[0].set(xlabel='Time (days)',ylabel='Relative flux',title='Synthetic stellar light curve')
ax[1].plot(p,s); ax[1].axvline(b['period'],ls='--'); ax[1].set(xlabel='Trial period (days)',ylabel='Box score',title='Period search')
ax[2].scatter(phase,f,s=4,alpha=.5); ax[2].axvspan(-b['duration']/2,b['duration']/2,alpha=.15); ax[2].set(xlabel='Phase offset (days)',ylabel='Relative flux',title='Folded candidate')
fig.suptitle('ExoDetect | Synthetic injection recovery'); fig.savefig(out/'benchmark.png',dpi=160)
print(json.dumps(b))
