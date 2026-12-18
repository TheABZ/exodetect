import numpy as np
import pytest
from transit import clean,detrend,phase,search,injection,diagnostics

def test_clean():
    t=np.arange(30.);f=np.ones(30);e=np.ones(30);e[3]=0;f[4]=np.nan
    a,b,c=clean(t[::-1],f[::-1],e[::-1]);assert len(a)==28 and np.all(np.diff(a)>0)

def test_phase():
    assert np.allclose(phase([.7,3.9,7.1],3.2,.7),0)

def test_flat():
    t=np.arange(100)*.1; c,_=search(t,np.ones(100),np.ones(100)*.01,[2,3]);assert c.delta_chi2<1e-14

def test_recovery():
    t,f,e=injection();t,f,e,_=detrend(t,f,e);c,_=search(t,f,e,np.linspace(3,3.4,81));assert abs(c.period-3.2)<.02 and abs(c.depth-.012)<.004 and c.n_events>=8

def test_scale_errors():
    t,f,e=injection();a,_=search(t,f,e,[3.2]);b,_=search(t,f,2*e,[3.2]);assert np.isclose(a.delta_chi2,4*b.delta_chi2) and np.isclose(a.depth,b.depth)

def test_detrend_flat():
    t=np.arange(100)*.1; _,f,e,_=detrend(t,np.full(100,2.),np.full(100,.01));assert np.allclose(f,1) and np.allclose(e,.005)

def test_invalid():
    t,f,e=injection();
    with pytest.raises(ValueError):search(t,f,e,[-1])

def test_diagnostic():
    t,f,e=injection();c,_=search(t,f,e,[3.2]);d=diagnostics(t,f,e,c);assert d['odd_depth']>0 and d['even_depth']>0

def test_exact_boundary_membership():
    from transit import in_transit
    t = np.arange(120.)
    f = np.where(t % 20 == 0, np.where(t % 40 == 0, .98, .99), 1.)
    e = np.ones_like(t)
    c, _ = search(t, f, e, [20], durations=[1], bins=20)
    np.testing.assert_array_equal(in_transit(t, c), t % 20 == 0)
    d = diagnostics(t, f, e, c)
    assert c.n_in == c.n_events == d['events_sampled'] == 6
    assert c.depth == pytest.approx(.015)
    assert d['odd_depth'] == pytest.approx(.02)
    assert d['even_depth'] == pytest.approx(.01)
