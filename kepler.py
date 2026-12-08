"""Real-data path: explicit retrieval, never fall back silently to simulated data."""
import argparse,hashlib,json,urllib.request,urllib.error
from pathlib import Path
from dataclasses import asdict
import numpy as np
from transit import detrend,search,diagnostics,phase
URL='https://archive.stsci.edu/missions/kepler/lightcurves/0069/006922244/kplr006922244-2010078095331_llc.fits'
ALTERNATE='https://archive.stsci.edu/pub/kepler/lightcurves/0069/006922244/kplr006922244-2010078095331_llc.fits'
REFERENCE_PERIOD=3.522498429

def run(path=None,out='observations'):
    from astropy.io import fits
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    supplied=path is not None
    path=Path(path) if supplied else out/'kepler8_q4.fits'
    source_url=None
    if not path.exists():
        if supplied: raise FileNotFoundError(path)
        errors=[]
        for url in (URL,ALTERNATE):
            try:
                with urllib.request.urlopen(url,timeout=60) as r: data=r.read()
                if not data.startswith(b'SIMPLE  ='): raise ValueError('Response is not a FITS file')
                path.write_bytes(data); source_url=url; break
            except (OSError,ValueError) as ex: errors.append(str(ex))
        else: raise RuntimeError('Archive download failed: '+ '; '.join(errors))
    with fits.open(path) as h:
        if int(h[0].header.get('KEPLERID',-1))!=6922244 or int(h[0].header.get('QUARTER',-1))!=4: raise ValueError('Unexpected target or quarter')
        tab=h[1].data; time=np.array(tab['TIME'],float);f=np.array(tab['PDCSAP_FLUX'],float);e=np.array(tab['PDCSAP_FLUX_ERR'],float);quality=np.array(tab['SAP_QUALITY']);m=(quality==0)&np.isfinite(time)&np.isfinite(f)&np.isfinite(e)&(f>0)&(e>0)
        header=h[1].header; bjd_ref=float(header.get('BJDREFI',2454833))+float(header.get('BJDREFF',0));
    t,y,dy,trend=detrend(time[m],f[m],e[m]); periods=np.linspace(1,10,3601);c,power=search(t,y,dy,periods,durations=(.10,.16,.22,.28));fine=np.linspace(max(1,c.period-.03),min(10,c.period+.03),121);c,_=search(t,y,dy,fine,durations=(.10,.16,.22,.28))
    result={'data_type':'observed Kepler PDCSAP','target':'Kepler-8 / KIC 6922244','quarter':4,'url':source_url,'expected_archive_url':URL,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bjd_reference':bjd_ref,'quality_zero_count':len(t),'candidate':asdict(c),'diagnostics':diagnostics(t,y,dy,c),'catalog_period_days':REFERENCE_PERIOD,'catalog_source':'https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-8','period_error_days':abs(c.period-REFERENCE_PERIOD),'known_period_recovered':abs(c.period-REFERENCE_PERIOD)<.03}
    (out/'observed_metrics.json').write_text(json.dumps(result,indent=2)+'\n'); np.savetxt(out/'observed_processed.csv',np.c_[t,y,dy],header='time,flux,flux_error',delimiter=',',comments='')
    import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
    fig,ax=plt.subplots(3,1,figsize=(10,9),layout='constrained');ax[0].scatter(t,y,s=3);ax[0].set(xlabel='Kepler time (d)',ylabel='Normalized PDCSAP flux');ax[1].plot(periods,power);ax[1].set(xlabel='Trial period (d)',ylabel='Delta chi-square');ax[2].scatter(phase(t,c.period,c.epoch),y,s=3);ax[2].set(xlim=(-.5,.5),xlabel='Time from candidate center (d)',ylabel='Normalized flux');fig.suptitle('Kepler-8: archival photometry, candidate recovery');fig.savefig(out/'observed_benchmark.png',dpi=160);print(json.dumps(result,indent=2));return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--fits');p.add_argument('--out',default='observations');a=p.parse_args();run(a.fits,a.out)
