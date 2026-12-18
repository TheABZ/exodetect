import numpy as np
import pytest
from exodetect import simulate,search

def test_recovery():
    t,f=simulate(); b,_,_=search(t,f)
    assert abs(b['period']-3.2)<.03
    assert abs(b['depth']-.012)<.004

def test_constant():
    t=np.arange(100)*.1; b,_,_=search(t,np.ones(100),[2,3]); assert b['score']<1e-10

def test_invalid():
    with pytest.raises(ValueError): search([1],[1])

def test_repeatability():
    assert np.array_equal(simulate()[1],simulate()[1])

def test_grid():
    t,f=simulate(); b,p,s=search(t,f,[3.1,3.2,3.3]); assert b['period']==3.2 and len(s)==len(p)

def test_empty_widths():
    t, f = simulate()
    with pytest.raises(ValueError, match="width"):
        search(t, f, widths=[])
