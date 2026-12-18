"""Weighted, phase-binned box search. Time in days, flux dimensionless."""
from dataclasses import dataclass
import numpy as np
from scipy.ndimage import median_filter

@dataclass(frozen=True)
class Candidate:
    period: float
    epoch: float
    duration: float
    depth: float
    depth_error: float
    delta_chi2: float
    n_in: int
    n_events: int
    origin: float
    bins: int
    start_bin: int
    width_bins: int

def clean(t, f, e):
    t,f,e=map(lambda a:np.asarray(a,float),(t,f,e))
    if t.ndim!=1 or t.shape!=f.shape or t.shape!=e.shape: raise ValueError('Expected paired 1D arrays')
    ok=np.isfinite(t)&np.isfinite(f)&np.isfinite(e)&(e>0)
    t,f,e=t[ok],f[ok],e[ok]; ix=np.argsort(t)
    if len(t)<20 or np.ptp(t)<=0: raise ValueError('Insufficient valid observations')
    return t[ix],f[ix],e[ix]

def detrend(t,f,e,window_days=1.5):
    """Normalize with a cadence-based running median, separately across large gaps.
    Choose window much longer than transit; irregular cadence approximates time window.
    """
    t,f,e=clean(t,f,e)
    if window_days<=0: raise ValueError('Positive window required')
    dt=np.diff(t); positive=dt[dt>0]
    cadence=np.median(positive); cuts=np.flatnonzero(dt>max(5*cadence,window_days/2))+1
    trend=np.empty_like(f)
    for ix in np.split(np.arange(len(t)),cuts):
        k=max(1,int(round(window_days/cadence))//2*2+1)
        k=min(k,len(ix) if len(ix)%2 else len(ix)-1)
        trend[ix]=median_filter(f[ix],size=max(k,1),mode='nearest')
    if np.any(trend<=0): raise ValueError('Nonpositive baseline')
    return t,f/trend,e/trend,trend

def phase(t,period,epoch):
    return (np.asarray(t)-epoch+period/2)%period-period/2

def phase_bins(t, origin, period, bins):
    return np.floor(((np.asarray(t) - origin) % period) / period * bins).astype(int).clip(0, bins - 1)

def window_mask(idx, bins, start, width):
    return (idx - start) % bins < width

def in_transit(t, c):
    """Use the original grid and half-open circular window, even on subsets."""
    idx = phase_bins(t, c.origin, c.period, c.bins)
    return window_mask(idx, c.bins, c.start_bin, c.width_bins)

def search(t,f,e,periods,durations=(.10,.16,.22),bins=200):
    """Weighted box least squares on a circular phase grid (approximate BLS).
    Score = chi-square improvement over a flat mean; not a false alarm probability.
    """
    t,f,e=clean(t,f,e); periods=np.asarray(periods,float); durations=np.asarray(durations,float)
    if periods.ndim!=1 or not len(periods) or not np.isfinite(periods).all() or np.any(periods<=0) or durations.ndim!=1 or not len(durations) or not np.isfinite(durations).all() or np.any(durations<=0) or bins<20: raise ValueError('Invalid search grid')
    t0=t[0]; w=1/e**2; wy=w*f; W=w.sum(); Y=wy.sum()
    scores=np.full(len(periods),np.nan); best=None
    for j,p in enumerate(periods):
        idx=phase_bins(t, t0, p, bins)
        n=np.bincount(idx,minlength=bins); a=np.bincount(idx,w,minlength=bins); b=np.bincount(idx,wy,minlength=bins)
        def windows(v,k):
            cs=np.r_[0.,np.cumsum(np.tile(v,2))]; return cs[k:k+bins]-cs[:bins]
        for d in durations:
            k=max(1,int(round(d/p*bins)))
            if k>=bins//2: continue
            ni=windows(n,k); wi=windows(a,k); yi=windows(b,k); wo=W-wi
            good=(ni>=5)&(len(t)-ni>=5)&(wi>0)&(wo>0)
            if not good.any(): continue
            depth=np.zeros(bins); var=np.full(bins,np.inf)
            depth[good]=(Y-yi[good])/wo[good]-yi[good]/wi[good]
            var[good]=1/wi[good]+1/wo[good]
            power=np.where(good,np.maximum(depth,0)**2/var,-np.inf)
            z=int(np.argmax(power)); val=float(power[z]); scores[j]=np.nanmax([scores[j],val]);
            if best is None or val>best.delta_chi2:
                epoch=t0+((z+k/2)%bins)*p/bins; dur=k*p/bins
                mask = window_mask(idx, bins, z, k)
                events=np.unique(np.rint((t[mask]-epoch)/p)).size
                best=Candidate(float(p),float(epoch),float(dur),float(depth[z]),float(np.sqrt(var[z])),val,int(ni[z]),int(events),
                               float(t0), bins, z, k)
    if best is None: raise ValueError('No adequately sampled window')
    return best,scores

def diagnostics(t,f,e,c):
    """Event 1 is cycle zero at the fitted epoch. Even cycles are odd events."""
    t,f,e=clean(t,f,e)
    inside = in_transit(t, c)
    cycle=np.rint((t-c.epoch)/c.period).astype(int); w=1/e**2
    def depth(mask):
        if mask.sum()<3 or (~inside).sum()<3:return None
        return float(np.average(f[~inside],weights=w[~inside])-np.average(f[mask],weights=w[mask]))
    a,b=depth(inside&(cycle%2==0)),depth(inside&(cycle%2==1))
    return {'odd_depth':a,'even_depth':b,'odd_even_difference':None if a is None or b is None else abs(a-b),'events_sampled':int(np.unique(cycle[inside]).size),'formal_depth_snr':float(c.depth/c.depth_error)}

def injection(seed=42,period=3.2,depth=.012,duration=.18,noise=.002,baseline=40):
    rng=np.random.default_rng(seed);t=np.arange(0,baseline,.025);t=t[rng.random(len(t))>.12];e=noise*(.7+.6*rng.random(len(t)))
    trend=1+.004*np.sin(2*np.pi*t/9)+.002*np.cos(2*np.pi*t/16)
    f=trend*(1-depth*(abs(phase(t,period,.7))<duration/2))+rng.normal(0,e)
    return t,f,e
