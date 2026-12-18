"""Transparent phase-binned box transit search; time in days, relative flux."""
import numpy as np

def simulate(seed=42, period=3.2, duration=.18, depth=.012):
    rng=np.random.default_rng(seed)
    t=np.arange(0,30,.02)
    t=t[rng.random(t.size)>.12]
    phase=(t-.7+period/2)%period-period/2
    flux=1-depth*(abs(phase)<duration/2)+rng.normal(0,.002,t.size)
    return t,flux

def search(t, flux, periods=None, bins=100, widths=(3,5,8)):
    t,flux=np.asarray(t,float),np.asarray(flux,float)
    if t.ndim!=1 or t.shape!=flux.shape or len(t)<20 or not np.all(np.isfinite(t)) or not np.all(np.isfinite(flux)) or np.ptp(t)<=0:
        raise ValueError('Need at least 20 finite paired observations spanning time')
    widths = tuple(widths)
    if not widths:
        raise ValueError("At least one transit width is required")
    periods=np.linspace(1,6,1001) if periods is None else np.asarray(periods,float)
    if periods.ndim!=1 or not len(periods) or not np.all(np.isfinite(periods)) or np.any(periods<=0) or any(w<1 or w>=bins for w in widths):
        raise ValueError('Invalid search grid')
    scores=[]; best=None
    for p in periods:
        idx=np.floor((t%p)/p*bins).astype(int).clip(0,bins-1)
        n=np.bincount(idx,minlength=bins); s=np.bincount(idx,weights=flux,minlength=bins)
        local=-np.inf
        for w in widths:
            ni=sum(np.roll(n,-k) for k in range(w)); si=sum(np.roll(s,-k) for k in range(w)); no=len(t)-ni
            valid=(ni>=5)&(no>=5)
            depth=np.divide(s.sum()-si,no,out=np.zeros(bins),where=no>0)-np.divide(si,ni,out=np.zeros(bins),where=ni>0)
            score=np.where(valid, np.maximum(depth,0)*np.sqrt(ni*no/len(t)), -np.inf)
            j=int(np.argmax(score)); val=float(score[j]); local=max(local,val)
            if best is None or val>best['score']:
                best=dict(period=float(p),epoch=float(((j+w/2)%bins)/bins*p),duration=float(w/bins*p),depth=float(depth[j]),score=val)
        scores.append(local)
    if not np.isfinite(best['score']): raise ValueError('No adequately sampled trial window')
    return best,periods,np.asarray(scores)

def load_csv(path):
    a=np.genfromtxt(path,delimiter=',',names=True)
    return a['time'],a['flux']
