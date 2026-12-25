import cv2,numpy as np,subprocess,soundfile as sf,json,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
W,H,SR,F=1080,1920,48000,24
NV,PK,YE,CR=(43,18,38),(247,152,208),(250,230,115),(253,250,245)
B,S,I='B.ttf','S.ttf','/usr/share/fonts/opentype/inter/Inter-Bold.otf'
ease=lambda u:1-(1-max(0,min(u,1)))**3
def back(u): u=max(0,min(u,1)); return 1+2.7*(u-1)**3+1.7*(u-1)**2
CL={}
def clip(i):
    if i not in CL:
        q=subprocess.run(['ffmpeg','-v','error','-i',f'c/c{i}.mp4','-vf','scale=1080:1922:flags=lanczos,crop=1080:1920,unsharp=5:5:0.7:5:5:0','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE).stdout
        CL[i]=np.frombuffer(q,'u1').reshape(-1,H,W,3)
    return CL[i]
def put(fr,im,cx,cy,sc=1,op=1,rot=0):
    if op<=.004:return
    a=im
    if sc!=1 or rot:
        h,w=a.shape[:2];M=cv2.getRotationMatrix2D((w/2,h/2),rot,sc);a=cv2.warpAffine(a,M,(w,h),flags=cv2.INTER_LINEAR)
    h,w=a.shape[:2];x=int(cx-w/2);y=int(cy-h/2);x0,y0=max(0,x),max(0,y);x1,y1=min(W,x+w),min(H,y+h)
    if x1<=x0 or y1<=y0:return
    s=a[y0-y:y1-y,x0-x:x1-x];al=s[...,3:].astype('f4')/255*op;r=fr[y0:y1,x0:x1];r[:]=(r*(1-al)+s[...,:3]*al).astype('u1')
def zoom(f,z,ay=.27,dx=0):
    return f if z==1 and not dx else cv2.warpAffine(f,np.float32([[z,0,(1-z)*W*.5+dx],[0,z,(1-z)*H*ay]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
# ---------- subtitulos Cine
FS=74;TR=6;BIG=250;CX=505
def cine(at,end,words,key,col=YE,bottom=1500,big=BIG):
    """words: [(texto, segundo)]; key: indice de la palabra gigante"""
    f=ImageFont.truetype(B,FS);rows=[];cur=[];wd=lambda s:sum(f.getlength(c) for c in s)+TR*(len(s)-1)
    def flush():
        nonlocal cur
        if cur:rows.append((0,cur));cur=[]
    for i,(w,t) in enumerate(words):
        if i==key:
            flush();rows.append((1,[(w,t)]))
        else:cur.append((w.upper(),t))
    flush();y=bottom;out=[]
    lay=[]
    for big_,ws in rows[::-1]:
        if big_:
            s=big;g=ImageFont.truetype(S,s)
            while g.getlength(ws[0][0])>820:s-=6;g=ImageFont.truetype(S,s)
            h=s*.92;lay.append((ws[0][0],ws[0][1],CX-g.getlength(ws[0][0])/2,y-h*.2,g,col,0));y-=h
        else:
            tot=sum(wd(w) for w,_ in ws)+28*(len(ws)-1);x=CX-tot/2
            for w,t in ws:lay.append((w,t,x,y-22,f,CR,1));x+=wd(w)+28
            y-=FS*1.3
    for w,t,x,yb,g,c,sp in lay:
        im=Image.new('RGBA',(W,H));sh=Image.new('RGBA',(W,H))
        for d,cc in ((ImageDraw.Draw(sh),NV+(235,)),(ImageDraw.Draw(im),c+(255,))):
            q=x
            for ch in (w if sp else [w]):
                d.text((q,yb+(5 if cc[0]==NV[0] else 0)),ch,font=g,fill=cc,anchor='ls',stroke_width=(5 if cc[0]==NV[0] else (0 if sp else 2)),stroke_fill=cc);q+=g.getlength(ch)+TR
        im=Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)),im);bx=im.getbbox();bx=(bx[0]-30,bx[1]-30,bx[2]+30,bx[3]+30)
        a=im.crop(bx);out.append((t,np.asarray(a),np.asarray(a.filter(ImageFilter.GaussianBlur(14))),(bx[0]+bx[2])/2,(bx[1]+bx[3])/2))
    CAPS.append((at,end,out))
CAPS=[]
def draw_caps(fr,t):
    for a,e,ws in CAPS:
        if a-.1<=t<e:
            o=min(1,(e-t)/.14)
            for tw,im,bl,cx,cy in ws:
                k=ease((t-tw+.05)/.16)
                if t>=tw-.05:
                    k=max(k,.35);put(fr,bl,cx,cy,1,(1-k)*.8*o);put(fr,im,cx,cy,1,k*k*o)
# ---------- tarjetas
def card(top,msg,w,h,hot):
    k=2;m=30*k;R=int(h*.25)*k;im=Image.new('RGBA',(w*k+2*m,h*k+2*m));ImageDraw.Draw(im).rounded_rectangle((m,m+8*k,m+w*k,m+h*k+8*k),R,fill=NV+(120,));im=im.filter(ImageFilter.GaussianBlur(9*k));d=ImageDraw.Draw(im)
    d.rounded_rectangle((m,m,m+w*k,m+h*k),R,fill=(PK if hot else CR)+(255,));p=int(h*.18)*k;q=h*k-2*p;d.rounded_rectangle((m+p,m+p,m+p+q,m+p+q),int(q*.25),fill=(NV if hot else YE)+(255,))
    d.text((m+p+q/2,m+h*k/2),'$',font=ImageFont.truetype(B,int(q*.8)),fill=(PK if hot else NV)+(255,),anchor='mm');x=m+p*2+q
    d.text((x,m+h*k*.39),top,font=ImageFont.truetype(I,int(h*k*.155)),fill=NV+(255,),anchor='ls');d.text((x,m+h*k*.80),msg,font=ImageFont.truetype(B,int(h*k*(.43 if hot else .4))),fill=NV+(255,),anchor='ls')
    return np.asarray(im.resize((im.width//k,im.height//k),Image.LANCZOS))
def tag(v):
    im=Image.new('RGBA',(760,420));d=ImageDraw.Draw(im);d.rounded_rectangle((90,78,670,348),44,fill=NV+(110,));im=im.filter(ImageFilter.GaussianBlur(12));d=ImageDraw.Draw(im)
    d.rounded_rectangle((90,66,670,336),44,fill=YE+(255,));d.ellipse((118,184,152,218),fill=NV+(255,));d.text((395,118),'THE COURSE',font=ImageFont.truetype(I,34),fill=NV+(255,),anchor='mm');d.text((395,228),f'${v}',font=ImageFont.truetype(B,200),fill=NV+(255,),anchor='mm');return np.asarray(im)
bank=card('MY BANK','Balance: $0.00',860,200,True)
br=[card(a,b,860,132,False) for a,b in (('LUXURY LIFE CLUB','Another $10K day!'),('PASSIVE INCOME BRO','I made money in my sleep'),('RICH BESTIE','Quit my 9 to 5. Again.'))]
# ---------- tiempos
T_EX,T_TI,T_C2,T_C3,END=69/F,96/F,138/F,234/F,277/F
PLACE=[(.10,2.0,.50),(2.34,3.42,T_EX-.05),(4.20,7.52,T_C2+.62),(8.06,9.50,T_C3+.17)]
CARD=[.40,1.22,2.0]
v1,v2,v3=.40,T_C2+.62-4.20,T_C3+.17-8.06
cine(.5,T_EX,[('Everybody',v1+.15),('online',v1+.54),('is',v1+.92),('rich.',v1+1.18)],3,YE,1522,185)
cine(T_EX,T_TI,[('Except me.',T_EX)],0,PK,1500,250)
cine(v2+5.52,8.60+10/F,[('Could',v2+5.52),('fix that.',v2+5.80)],1,YE,1500,215)
cine(v2+6.98,T_C3,[('Could it?',v2+7.0)],0,PK,1500,260)
cine(v3+8.08,END+1,[('So,',v3+8.10),('an',v3+8.58),('experiment.',v3+8.68)],2,YE,1500,215)
def lay(txt,fn,size,col,x,y,st=0,anchor='ms'):
    im=Image.new('RGBA',(W,H));ImageDraw.Draw(im).text((x,y),txt,font=ImageFont.truetype(fn,size),fill=col+(255,),anchor=anchor,stroke_width=st,stroke_fill=col+(255,));b=im.getbbox();b=(b[0]-8,b[1]-8,b[2]+8,b[3]+8)
    return np.asarray(im.crop(b)),(b[0]+b[2])/2,(b[1]+b[3])/2
BG=np.full((H,W,3),(156,190,255),'u1')
for i in range(0,W,90):cv2.line(BG,(i,0),(i,H),(180,207,255),3)
fT,fU=ImageFont.truetype(S,190),ImageFont.truetype(B,300);wT,wU=fT.getlength('The'),fU.getlength('UGC');x0=(W-wT-34-wU)/2
L_THE=lay('The',S,190,NV,x0,720,0,'ls');L_UGC=lay('UGC',B,300,NV,x0+wT+34,720,0,'ls')
sz=400
while ImageFont.truetype(S,sz).getlength('Delusion')>900:sz-=4
fD=ImageFont.truetype(S,sz);xD=(W-fD.getlength('Delusion'))/2;L_D=[lay(c,S,sz,CR,xD+fD.getlength('Delusion'[:i]),1035,2,'ls') for i,c in enumerate('Delusion')]
im=Image.new('RGBA',(1000,400));ImageDraw.Draw(im).rounded_rectangle((290,140,710,260),60,fill=NV+(255,));ImageDraw.Draw(im).text((500,202),'EPISODE 2',font=ImageFont.truetype(B,88),fill=PK+(255,),anchor='mm');PILL=np.asarray(im)
N1=lay('Everybody Is Rich',S,140,NV,540,1385);N2=lay('Except Me',S,140,NV,540,1528)
TL=.24
def title(u):
    fr=zoom(BG,1).copy();dy=6*np.sin(u*3)
    e=back((u+.05)/.17);put(fr,L_UGC[0],L_UGC[1],L_UGC[2]-(1-e)*160,1);put(fr,L_THE[0],L_THE[1]-(1-ease((u+.05)/.2))*200,L_THE[2],1,ease((u+.05)/.15))
    for i,(im_,x,y) in enumerate(L_D):
        v=u-TL-i*.045
        if v>=-.001:put(fr,im_,x,y+(1-back((v+.04)/.17))*90+7*np.sin((u*5)-i*.7)*min(1,max(0,(u-.8)/.3)),1,ease((v+.04)/.08))
    v=u-.72
    if v>=-.08:put(fr,PILL,540,1165,1+1.1*(1-min(1,(v+.09)/.09))**2,1,-3*min(1,(v+.09)/.09))
    for q_,(im_,x,y) in enumerate((N1,N2)):
        v=u-.92-q_*.1
        if v>=0:put(fr,im_,x,y+(1-ease((v+.04)/.22))*70,1,ease((v+.04)/.15))
    return fr
TAGOUT=8.36+10/F
def frame(n):
    t=n/F
    if t<T_EX-1e-6:
        f=clip(8)[min(66+int(n*54/69),119)];u=n/69;sx=9*np.sin(n*2.6)*max(0,1-n/10);fr=zoom(f,1.10+.07*ease(n/8)+.05*u,.10,sx*.4).copy()
        put(fr,bank,CX+sx,985,1+.05*max(0,1-n/6))
        for i,s in enumerate(CARD):
            if s<=t<(CARD[i+1] if i<2 else 9):put(fr,br[i],CX,1164,.8+.2*back((t-s+.04)/.2),ease((t-s+.04)/.1))
    elif t<T_TI-1e-6:
        k=n-69;fr=zoom(clip(1)[58+k],1.03+.002*k).copy()
    elif t<T_C2-1e-6:
        fr=title(t-T_TI)
    elif t<T_C3-1e-6:
        k=n-138;fr=zoom(clip(2)[k],1.0+.0009*k).copy();u=t-T_C2
        c=min(1,max(0,(u-.02)/.30));v=497 if c>=1 else int(497*c**1.4)
        if t<TAGOUT:put(fr,tag(v),CX,1000,(.7+.3*back(u/.2+.2))*(1+.07*max(0,1-abs(u-.36)/.08)),1,-4)
        else:
            o=(t-TAGOUT+.04)/.25
            if o<1:put(fr,tag(497),CX+900*o*o,1000+200*o*o,1,1-o*.4,-4-30*o)
    else:
        k=n-234;fr=zoom(clip(3)[min(k,len(clip(3))-1)],1.0+.0009*k).copy()
        e=ease((k+1)/6)
        if e<1:
            off=int(W*(1-e));old=clip(2)[95];new=fr.copy();fr[:]=0;fr[:,off:]=new[:,:W-off];fr[:,:off]=old[:,W-off:]
            fr[:]=cv2.blur(fr,(int(90*(1-e))*2+1,1))
    draw_caps(fr,t);return fr
if __name__=='__main__':
    if sys.argv[1]=='t':
        ts=[4+k/24 for k in (0,2,4,7,10,13,16,17,19,22,24,27,30,36,41,42,48,56)]
        im=[cv2.resize(frame(round(t*F)),(300,533),interpolation=cv2.INTER_AREA) for t in ts];cv2.imwrite('t.jpg',np.vstack([np.hstack(im[i:i+9]) for i in(0,9)])[...,::-1]);sys.exit()
    N=round(END*SR);vo=np.zeros(N);fx=np.zeros(N);mus=np.zeros(N);voz,_=sf.read('voz.wav')
    for a,b,t in PLACE:
        x=voz[int(a*SR):int(b*SR)].copy();k=int(.012*SR);x[:k]*=np.linspace(0,1,k);x[-k:]*=np.linspace(1,0,k);i=round(t*SR);x=x[:N-i];vo[i:i+len(x)]+=x
    r=np.array([np.sqrt(np.mean(vo[i:i+960]**2)) for i in range(0,N-960,480)]);talk=r>.01;VR=np.sqrt(np.mean(vo[np.abs(vo)>.01]**2));g=.13/VR;vo*=g;print('voz x',round(g,2),'pico',np.abs(vo).max())
    lead=json.load(open('sx/lead.json'));LOG=[]
    def snd(kind,t,what,i=0,peak=-5,force=None):
        k=int(t*100);busy=talk[max(0,k-1):k+6].any() if force is None else force
        nm=f'{kind}-{int(busy)}-{i}';x=np.fromfile(f'sx/{nm}.f32','f4').astype(float);j=round((t-lead[nm])*SR)
        if busy:
            e=np.sqrt(np.mean(vo[max(0,j):j+len(x)]**2));w=max(np.sqrt(np.mean(x[a:a+960]**2)) for a in range(0,max(1,len(x)-960),240));x*=e*10**(-12/20)/w
        else:x*=10**(peak/20)
        if j<0:x=x[-j:];j=0
        x=x[:N-j];fx[j:j+len(x)]+=x;LOG.append((round(t,2),what,kind,'corto' if busy else 'completo'))
    tt=np.arange(int(.3*SR))/SR;bz=(np.sign(np.sin(2*np.pi*155*tt))*.3+np.sin(2*np.pi*155*tt))*(.6+.4*np.sin(2*np.pi*27*tt))*np.minimum(1,np.minimum(tt,.3-tt)/.01);fx[:len(bz)]+=bz*.3
    snd('golpe',.01,'Banco $0.00',peak=-6)
    for i,s in enumerate(CARD):snd('pop',s,'Aviso %d'%(i+1),i,peak=-7,force=(i>0))
    snd('titulo',T_TI+.08,'Cae The UGC',peak=-4.5)
    for i in range(8):snd('tecla',T_TI+TL+i*.045,'Letra de Delusion',i,peak=-10)
    snd('golpe',T_TI+.72,'Sello Episode 2',1,peak=-6);snd('aire',T_TI+1.02,'Sube el nombre',2,peak=-9)
    for i in range(6):snd('tecla',T_C2+.03+i*.05,'$497 rueda',i,peak=-13,force=False)
    snd('numero',T_C2+.35,'$497 llega',peak=-8,force=False)
    snd('aire',TAGOUT+.06,'Sale el precio',peak=-7,force=False);snd('aire',T_C3+.03,'Cambio de toma',1,peak=-6,force=False)
    def tone(f,d,dec,harm):
        t=np.arange(int(d*SR))/SR;x=sum(h*np.sin(2*np.pi*f*(k+1)*t)*np.exp(-t*dec*(1+.7*k)) for k,h in enumerate(harm));x[:190]*=np.linspace(0,1,190);x[-1400:]*=np.linspace(1,0,1400);return x
    def add(t,x,v):
        i=int(t*SR)
        if 0<=i<N:x=x[:N-i];mus[i:i+len(x)]+=x*v
    mid=lambda n:440*2**((n-69)/12);BT=60/116;rn=np.random.default_rng(4)
    CHD=[(43,[62,67,71]),(40,[64,67,71]),(48,[64,67,72]),(50,[62,66,69])];MEL=[(0,74),(.5,71),(1.5,74),(3,79),(4,71),(5.5,74),(6,76),(8,76),(8.5,79),(9.5,76),(11,72),(12,69),(13,74),(14,78),(15,74)]
    def play(t0,t1):
        b=0
        while t0+b*BT<t1-.1:
            c=CHD[(b//4)%4];t=t0+b*BT
            if b%2==0:add(t,tone(mid(c[0]+(7 if b%4==2 else 0)),.5,7,(1,.35,.1)),.5)
            if t+.5*BT<t1:
                for x in c[1]:add(t+.5*BT,tone(mid(x),.26,18,(1,.4,.2)),.13)
                nn=np.diff(rn.normal(0,1,2400),prepend=0)*np.exp(-np.arange(2400)/SR*90);add(t+.5*BT,nn,.035)
            b+=1
        for k in range(8):
            for q_,x in MEL:
                t=t0+(k*16+q_)*BT
                if t<t1-.1:add(t,tone(mid(x),.45,8,(1,.25,.4,.1)),.17)
    play(.5,T_EX-.1);play(T_TI+.1,8.2+10/F);play(T_C3,END+5)
    mus/=np.abs(mus).max();env=np.convolve(np.repeat(talk.astype(float),480)[:N],np.ones(9600)/9600,'same');env=np.pad(env,(0,N-len(env)));mus*=.17*(1-.5*env);k=int(.25*SR);mus[-k:]*=np.linspace(1,0,k)
    for nm,x in (('mix',vo+mus+fx),('voz_sola',vo),('fx',fx)):sf.write(nm+'.wav',np.clip(x,-.97,.97).astype('f4'),SR)
    print('pico mezcla',np.abs(vo+mus+fx).max());[print(l) for l in LOG]
    wr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','24','-i','-','-i','mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf','16','-c:a','aac','-b:a','192k','-movflags','+faststart','prueba.mp4'],stdin=subprocess.PIPE)
    for n in range(round(END*F)):wr.stdin.write(frame(n).tobytes())
    wr.stdin.close();wr.wait()
