"""Diagnostic sensitivity checks on the archived, already-normalized Kepler CSV.
Not a blinded test, statistical period uncertainty or calibrated false-alarm analysis.
"""
import argparse,json
from dataclasses import asdict
from pathlib import Path
import numpy as np
from transit import clean,search,phase

def run(path):
    a=np.genfromtxt(path,delimiter=',',names=True)
    t,y,e=clean(a['time'],a['flux'],a['flux_error'])
    durations=(.10,.16,.22,.28)
    def fit(t,y,e,bins=200):
        p=np.linspace(1,10,3601);c,_=search(t,y,e,p,durations,bins)
        p=np.linspace(max(1,c.period-.03),min(10,c.period+.03),121)
        c,_=search(t,y,e,p,durations,bins);return asdict(c)
    full=fit(t,y,e); mid=(t[0]+t[-1])/2; first=t<mid
    parts={k:fit(t[m],y[m],e[m]) for k,m in [('first',first),('second',~first)]}
    resolutions={str(b):fit(t,y,e,b) for b in (100,400)}
    mask=abs(phase(t,full['period'],full['epoch']))<full['duration']/2
    cycles=np.rint((t-full['epoch'])/full['period']).astype(int); w=1/e**2
    depths=[]
    for k in np.unique(cycles[mask]):
        keep=mask&(cycles!=k)
        depths.append(float(np.average(y[~mask],weights=w[~mask])-np.average(y[keep],weights=w[keep])))
    return {'n':len(t),'baseline_days':float(np.ptp(t)),'median_cadence_days':float(np.median(np.diff(t))),'full':full,'split':parts,'phase_bins':resolutions,'leave_one_event_depth':{'n':len(depths),'min':min(depths),'max':max(depths)},'note':'Previously normalized observations; diagnostic sensitivity only. Split fits are not independent detrending. No calibrated false-alarm probability.'}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('csv');p.add_argument('--out',default='examples/robustness.json');a=p.parse_args();r=run(a.csv);Path(a.out).write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2))
