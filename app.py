import streamlit as st
import numpy as np
import matplotlib.pyplot as plt
from exodetect import simulate,search,load_csv
st.title('ExoDetect — transit candidate explorer')
st.caption('Educational candidate screening, not planet confirmation.')
u=st.file_uploader('CSV with time,flux columns',type='csv')
try:
    t,f=load_csv(u) if u else simulate()
    lo=st.number_input('Minimum period (days)',.1,100.,1.)
    hi=st.number_input('Maximum period (days)',.1,100.,6.)
    if hi<=lo: st.error('Maximum must exceed minimum'); st.stop()
    if st.button('Search'):
        b,p,s=search(t,f,np.linspace(lo,hi,1001)); st.json(b)
        fig,ax=plt.subplots(); ax.plot(p,s); ax.set(xlabel='Period (days)',ylabel='Box score'); st.pyplot(fig)
        fig,ax=plt.subplots(); ax.scatter((t-b['epoch']+b['period']/2)%b['period']-b['period']/2,f,s=4); ax.set(xlabel='Phase offset (days)',ylabel='Flux'); st.pyplot(fig)
except (ValueError,TypeError,IndexError) as e: st.error(str(e))
