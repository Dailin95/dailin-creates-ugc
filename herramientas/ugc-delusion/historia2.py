import sys;sys.argv=['x','lib'];_s=open('episodio2.py').read();exec(_s[:_s.index("if __name__=='__main__'")])
NEWE=glyph('NEW EPISODE',B,130,(224,36,122),0,False);TAP=glyph('TAP TO WATCH',B,150,NV,0,False);T0=N3;NT=240
a,_=sf.read('mix_up.wav');m,_=sf.read('mix.wav');q,_=sf.read('mix_sin.wav');mus=(m-q)*2.04;L=int(60/116*4*SR);s0=int(tTI*SR)
out=np.zeros(NT*2000);k=int(tC2*SR);out[:k]=a[:k]
seg=mus[s0:s0+L]
t=s0+L
while t<len(out):
    e=min(len(out),t+L);b=max(t,k);out[b:e]+=seg[b-t:e-t];t+=L
for f,tt_,p in(('pop-0-1.f32',tC2+.1,.4),('pop-0-2.f32',tC2+.45,.4)):x=np.fromfile('sx/'+f,'f4')*p;i=int(tt_*SR);out[i:i+len(x)]+=x
f_=int(.5*SR);out[-f_:]*=np.linspace(1,0,f_);sf.write('st.wav',np.clip(out,-.9,.9).astype('f4'),SR)
def fr_(n):
    if n<T0:return frame(n)
    t=(n-T0)/F;fr=title(2.25+t)
    if t>.06:put(fr,NEWE,540,265,(.6+.4*back((t-.06)/.2))*(1+.03*np.sin(t*7)),1)
    if t>.41:put(fr,TAP,540,1690,(.6+.4*back((t-.41)/.2))*(1+.04*np.sin(t*7)),1)
    return fr
cv2.imwrite('st.jpg',np.hstack([cv2.resize(fr_(n),(360,640),interpolation=cv2.INTER_AREA) for n in(0,60,110,150,170,230)])[...,::-1])
w=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','24','-i','-','-i','st.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','slow','-crf','20','-maxrate','4500k','-bufsize','9000k','-c:a','aac','-b:a','160k','-movflags','+faststart','Historia IG - The UGC Delusion Episode 2.mp4'],stdin=subprocess.PIPE)
for n in range(NT):w.stdin.write(fr_(n).tobytes())
w.stdin.close();w.wait()
