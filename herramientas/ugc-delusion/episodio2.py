import sys
src=open('base.py').read();exec(src[:src.index('# ---------- tarjetas')]);a=src.index("def lay(");exec(src[a:src.index("BG=np.full")])
CAPS.clear()
def clip(i):
    if i not in CL:
        v='scale=1080:1922:flags=lanczos,crop=1080:1920,unsharp=5:5:0.7:5:5:0'
        q=subprocess.run(['ffmpeg','-v','error','-i',f'c/c{i}.mp4','-vf',v,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE).stdout
        CL[i]=np.frombuffer(q,'u1').reshape(-1,H,W,3)
        for k in list(CL):
            if k not in(i,8):del CL[k]
    return CL[i]
# ---------- cortes (cuadros)
N1f,N2f=69,100;N3=N2f+54;N4=N3+96;N5=N4+143;N6=N5+126;N7=N6+82;N8=N7+88;N9=N8+79;N10=N9+38;NE=N10+84
CUT=[0,N1f,N2f,N3,N4,N5,N6,N7,N8,N9,N10,NE];tt=[n/F for n in CUT];_,tEX,tTI,tC2,tC3,t45,tC6,tC7,tC8,tBZ,tOUT,END=tt
V=[(.10,2.0,.50),(2.34,3.42,tEX-.05),(4.20,7.52,tC2+.62),(8.06,14.05,tC3+.06),(14.52,17.40,tC6+.45),(17.84,21.35,tC7+.10),(21.92,25.2,tC8+.06)]
o=[t-a for a,b,t in V];v1,vx,v2,v3,v6,v7,v8=o
F45=list(range(22,56))+[56+k*41/25 for k in range(25)]+list(range(97,165));F45=F45[:126]
at45=lambda fr:t45+min(range(126),key=lambda k:abs(F45[k]-fr))/F
q4=lambda s:at45(s*24);q5=lambda s:at45(68+s*24)
S_='S.ttf'
cine(.5,tEX,[('Everybody',v1+.15),('online',v1+.54),('is',v1+.92),('rich.',v1+1.18)],3,YE,1522,190)
SAG=vx+3.24
cine(tEX,tTI,[('Except me.',tEX)],0,PK,1370,250);SAGCAP=CAPS.pop()
D0=v2+6.50
cine(v2+5.52,D0+.34,[('Could',v2+5.52),('fix that.',v2+5.80)],1,YE,1522,205)
cine(v2+6.98,tC3,[('Could it?',v2+7.0)],0,PK,1500,270)
cine(v3+8.05,v3+9.7,[('So,',v3+8.10),('an',v3+8.58),('experiment.',v3+8.68)],2,YE,1500,215)
cine(v3+11.36,v3+13.02,[('Brands',v3+11.40),('pay',v3+11.72),('creators.',v3+11.93)],2,YE,1500,230)
cine(q4(1.08),q4(2.33)+.35,[('I',q4(1.10)),('hate',q4(1.25)),('being',q4(1.5)),('on',q4(1.72)),('camera.',q4(1.88))],4,PK,1500,235)
cine(q5(1.26),q5(2.75),[('But',q5(1.28)),('being',q5(1.42)),('broke?',q5(1.60))],2,YE,1500,250)
tW=q5(3.0);cine(tW,tC6,[('Worse.',tW)],0,PK,1510,330)
cine(v6+14.55,v6+15.46,[('Verified.',v6+14.56)],0,YE,1500,250)
cine(v6+15.5,tC7,[('Officially',v6+15.52),('a',v6+16.2),('real',v6+16.42),('person.',v6+16.72)],3,YE,1500,230)
cine(v7+17.88,v7+19.40,[('Applied',v7+17.9),('to',v7+18.3),('Canva.',v7+18.5)],2,YE,1500,260)
cine(v7+19.43,v7+20.25,[('Calm.',v7+19.45)],0,CR,1490,230)
cine(v7+20.29,tC8,[('Totally',v7+20.32),('calm.',v7+20.82)],1,PK,1500,290);TREM=len(CAPS)-1
cine(v8+21.96,v8+23.08,[('No',v8+21.98),('replies.',v8+22.2)],1,CR,1490,210)
cine(v8+23.1,v8+24.18,[('No',v8+23.13),('money.',v8+23.35)],1,CR,1490,210)
cine(v8+24.22,tBZ+.1,[('Doing',v8+24.26),('it',v8+24.45),('anyway.',v8+24.6)],2,YE,1500,250)
def words(fr,t):
    for i,(a,e,ws) in enumerate(CAPS):
        if a-.1<=t<e:
            op=min(1,(e-t)/.12);j=(3*np.sin(t*70),2*np.cos(t*83)) if i==TREM else (0,0)
            for tw,im,bl,cx,cy in ws:
                if t>=tw-.05:
                    k=max(ease((t-tw+.05)/.16),.35);put(fr,bl,cx+j[0],cy+j[1],1,(1-k)*.8*op);put(fr,im,cx+j[0],cy+j[1],1,k*k*op)
# ---------- letras sueltas, sin cuadros
def glyph(txt,fn,size,col,st=0,sh=True,sc=NV,pad=46,scol=None):
    f=ImageFont.truetype(fn,size);b=f.getbbox(txt,stroke_width=st);w,h=int(b[2]-b[0])+2*pad,int(b[3]-b[1])+2*pad;im=Image.new('RGBA',(w,h));p=(pad-b[0],pad-b[1])
    if sh:
        ImageDraw.Draw(im).text((p[0],p[1]+9),txt,font=f,fill=sc+(230,),stroke_width=st+6,stroke_fill=sc+(230,));im=im.filter(ImageFilter.GaussianBlur(7))
    t_=Image.new('RGBA',(w,h));ImageDraw.Draw(t_).text(p,txt,font=f,fill=col+(255,),stroke_width=st,stroke_fill=(scol or col)+(255,));return np.asarray(Image.alpha_composite(im,t_))
def track(txt,size,col,tr=6):
    f=ImageFont.truetype(B,size);w=int(sum(f.getlength(c)+tr for c in txt))+80;out=[]
    im=Image.new('RGBA',(w,size+90))
    for k in(0,1):
        x=40;l=Image.new('RGBA',im.size)
        for c in txt:ImageDraw.Draw(l).text((x,size+30+(4 if k==0 else 0)),c,font=f,fill=(NV if k==0 else col)+(255,),anchor='ls',stroke_width=5 if k==0 else 0,stroke_fill=NV+(255,));x+=f.getlength(c)+tr
        im=Image.alpha_composite(im,l.filter(ImageFilter.GaussianBlur(5)) if k==0 else l)
    return np.asarray(im)
ZERO=glyph('$0.00',B,370,PK);LBL=track('MY BANK ACCOUNT',72,CR)
MAT=np.load('mat.npz');GRN=(176,232,160)
RICH=[('$10K',205,300,135,.56,YE,-9),('$25K',885,240,140,.94,GRN,8),('$50K',895,450,150,1.32,CR,-6),('$99K',905,655,140,1.60,YE,7)]
RG=[glyph(a,B,s,c) for a,_,_,s,_,c,_ in RICH];rn=np.random.default_rng(7);DOL=[(rn.uniform(0,W),1.62+rn.uniform(0,.9),rn.uniform(.8,1.5),rn.uniform(-200,200),i%3) for i in range(34)];DG=[glyph('$',B,130,c,pad=30) for c in(YE,GRN,CR)]
def hook(n):
    t=n/F;i=min(66+int(n*54/69),120);f=clip(8)[i]
    m=cv2.resize(MAT[str(i)],(W,H),interpolation=cv2.INTER_LINEAR);bk=f.copy()
    for(g,(tx,x,y,s,a,c,r)) in zip(RG,RICH):
        u=t-a
        if u>=-.04:put(bk,g,x,y-14*np.sin(max(0,u)*5)-u*18,.35+.65*back((u+.04)/.22),ease((u+.04)/.07),r)
    for x,a,s,r,k in DOL:
        u=t-a
        if u>0:
            y=-80+500*u+900*u*u
            if y<1080:put(bk,DG[k],x,y,s*.8,min(1,max(0,(1050-y)/200)),r*u)
    al=(m.astype('f4')/255)[...,None];fr=(f*al+bk*(1-al)).astype('u1')
    z=1.05+.27*(1-ease(t/.42))+.04*t/2.9;sx=12*np.sin(n*2.7)*max(0,1-n/11);fr=zoom(fr,z,.10,sx)
    fr=fr if fr.flags.writeable else fr.copy()
    j=2.5*np.sin(n*2.1) if t>.4 else 0
    put(fr,LBL,CX+sx,905);put(fr,ZERO,CX+sx+j,1105,1+.16*max(0,1-t/.2)+.02*np.sin(t*9));return fr
def sag(fr,t):
    a,e,ws=SAGCAP
    for tw,im,bl,cx,cy in ws:
        u=t-SAG;ang=0 if u<0 else -13*(1-np.exp(-u*7)*np.cos(u*22));h,w=im.shape[:2]
        k=max(ease((t-tw+.06)/.14),.4);c=np.zeros((h+260,w,4),'u1');c[:h]=im;M=cv2.getRotationMatrix2D((40,h*.45),ang,1);put(fr,cv2.warpAffine(c,M,(w,h+260),flags=cv2.INTER_LINEAR),cx,cy+130,1,k)
# ---------- titulo
sz=400
while ImageFont.truetype(S_,sz).getlength('Delusion')>880:sz-=4
fD=ImageFont.truetype(S_,sz);xD=(W-fD.getlength('Delusion'))/2
def dl(col):return [lay(c,S_,sz,col,xD+fD.getlength('Delusion'[:i]),1010,2,'ls') for i,c in enumerate('Delusion')]
DW,DP,DY=dl((255,255,255)),dl((255,96,176)),dl((255,206,44))
fU=ImageFont.truetype(B,320);fT=ImageFont.truetype(S_,200);wT=fT.getlength('The');x0=(W-wT-34-fU.getlength('UGC'))/2
LU=[lay(c,B,320,NV,x0+wT+34+fU.getlength('UGC'[:i]),690,0,'ls') for i,c in enumerate('UGC')];LT=lay('The',S_,200,NV,x0,690,0,'ls')
im=Image.new('RGBA',(1100,460));d_=ImageDraw.Draw(im);d_.rounded_rectangle((330,165,770,295),65,fill=NV+(255,));d_.text((550,232),'EPISODE 2',font=ImageFont.truetype(B,92),fill=YE+(255,),anchor='mm');PILL=np.asarray(im)
fN=ImageFont.truetype(S_,140);xs=(W-fN.getlength('Everybody Is Rich'))/2
NM=[lay(w,S_,140,NV,xs+fN.getlength(p),1345,0,'ls') for w,p in(('Everybody',''),('Is','Everybody '),('Rich','Everybody Is '))];EXC=glyph('Except Me',S_,200,(224,36,122),2,False)
TN=[1.12,1.22,1.32];TE=1.52;rnd=[(-1)**i*(25+9*i) for i in range(8)]
YY,XX=np.mgrid[0:H//2,0:W//2].astype('f4');ANG=np.arctan2(YY-440,XX-270);RAD=np.hypot(YY-440,XX-270)
C0,C1=np.array((112,158,248),'f4'),np.array((146,184,255),'f4')
def title(u):
    r=np.clip(np.sin(ANG*9+u*1.7)*9+.5,0,1)[...,None]*np.clip(RAD/160,0,1)[...,None];bg=C0+(C1-C0)*r
    for a,c in((TE,np.array((255,186,222),'f4')),):
        if u>a:bg=np.where((RAD<1100*ease((u-a)/.4))[...,None],bg*.2+c*.8,bg)
    fr=cv2.resize(bg.astype('u1'),(W,H),interpolation=cv2.INTER_LINEAR)
    kick=max([np.exp(-(u-a)*16)*8 if u>=a else 0 for a in(.08,.17,.26,.95,TE+.05)]);dy=kick*np.sin(u*90)
    for i,(im_,x,y) in enumerate(LU):
        v=(u-i*.09+.05)/.13
        if v>0:
            y_=y-(1-min(1,v)**2)*520;put(fr,im_,x,y_+dy+4*np.sin(u*6+i),1,1,3*np.sin(u*5+i*2)*min(1,max(0,u-.3)*3))
    v=u-.32
    if v>-.03:put(fr,LT[0],LT[1],LT[2]+dy+4*np.sin(u*6+4),.4+.6*back((v+.04)/.2),ease((v+.04)/.08),-25*(1-ease(v/.25)))
    for i in range(8):
        a=.42+i*.045;v=u-a
        if v<-.03:continue
        g=70*np.exp(-v*7)+13+9*np.sin(u*4+i*.5);b=back((v+.04)/.18);w_=9*np.sin(u*7-i*.8)*min(1,max(0,u-.9)*3)
        for L,sg in((DP,-1),(DY,1)):put(fr,L[i][0],L[i][1]+sg*g,L[i][2]+w_+sg*g*.35,1,.85*ease(v/.1))
        put(fr,DW[i][0],DW[i][1],DW[i][2]+(1-b)*150+w_+dy,1,ease((v+.04)/.07),rnd[i]*(1-ease((v+.04)/.2)))
    v=u-.95
    if v>=-.08:
        k=min(1,(v+.09)/.09);put(fr,PILL,540,1150+dy,1+1.3*(1-k)**2+.02*np.sin(u*9),1,-4*k+2*np.sin(u*6)*min(1,max(0,v)))
    for a,(im_,x,y) in zip(TN,NM):
        v=u-a
        if v>=-.03:put(fr,im_,x,y+(1-back((v+.04)/.17))*80,1,ease((v+.04)/.08))
    v=u-TE
    if v>=-.05:put(fr,EXC,540,1492+dy,1.9-.9*back((v+.06)/.16) if v<.1 else 1+.035*np.sin((v-.1)*13),1,-3+2*np.sin(u*8))
    return fr
# ---------- $497 en letras gigantes
f4=ImageFont.truetype(B,400);D4=[glyph(c,B,400,YE) for c in '$0123456789'];COU=track('COURSE',92,CR,10)
def price(fr,t):
    u=t-tC2;c=min(1,max(0,(u-.02)/.32));v=497 if c>=1 else int(497*c**1.4);s=f'${v}';ws=[f4.getlength(x) for x in s];x=CX-sum(ws)/2;hit_=max(0,1-abs(u-.37)/.09)
    for i,ch in enumerate(s):
        g=D4['$0123456789'.index(ch)];cx=x+ws[i]/2;x+=ws[i];w=t-D0-i*.055
        if w<0:put(fr,g,CX+(cx-CX)*(1+.1*hit_),1085+5*np.sin(t*7+i),(.55+.45*back((u+.05)/.16))*(1+.12*hit_))
        else:
            y=1085-330*w+2900*w*w
            if y<2100:put(fr,g,cx+(i-1.5)*90*w,y,1,1,(-1)**i*230*w)
    a=v2+5.26
    if a-.04<=t<v2+5.50:put(fr,COU,CX,1330,.7+.3*back((t-a+.05)/.15),ease((t-a+.05)/.08))
ALG=glyph('ALLEGEDLY',B,196,PK,3);tAL=v3+13.0
UG=[glyph(c,B,400,YE) for c in 'UGC'];wU=[f4.getlength(c) for c in 'UGC'];tUG=[v3+9.85,v3+10.2,v3+10.52]
def badge():
    im=Image.new('RGBA',(360,360));d=ImageDraw.Draw(im);p=[(180+(128+14*np.cos(a*12))*np.cos(a),180+(128+14*np.cos(a*12))*np.sin(a)) for a in np.linspace(0,2*np.pi,240)];d.polygon([(x,y+9) for x,y in p],fill=NV+(170,));im=im.filter(ImageFilter.GaussianBlur(8));d=ImageDraw.Draw(im);d.polygon(p,fill=(74,144,255,255));d.line([(122,184),(163,226),(242,138)],fill=(255,255,255,255),width=30,joint='curve')
    for q in((122,184),(242,138)):d.ellipse((q[0]-15,q[1]-15,q[0]+15,q[1]+15),fill=(255,255,255,255))
    return np.asarray(im)
BAD=badge();tBA=tC6+.05;tCL=v7+19.20
NEW=track('1 NEW MESSAGE',66,PK,8);M1,M2='“We loved','your…”';fM=ImageFont.truetype(S_,240);TY=.055
TB=glyph('To be continued',S_,154,YE,1);E3=track('EPISODE 3',70,PK,6);W1=glyph("Wait… They're",S_,112,CR,0);W2=glyph('Actually Responding',S_,112,CR,0);AI=lay('Animated with AI',I,30,CR,540,1700)
def outro(t):
    l=clip(8)[118]
    if 'BL' not in globals():
        s=cv2.resize(l,(W//8,H//8),interpolation=cv2.INTER_AREA);globals()['BL']=cv2.addWeighted(cv2.resize(cv2.GaussianBlur(s,(0,0),5),(W,H)),.42,np.full_like(l,(34,18,52)),.58,0)
    k=min(1,t/.2);fr=cv2.addWeighted(l,1-k,BL,k,0);tm=.18;n=int(max(0,(t-tm)/TY)+1) if t>=tm else 0
    kick=0 if t<1.3 else 10*np.exp(-(t-1.3)*12)*np.sin(t*80)
    put(fr,NEW,540,400+kick,.7+.3*back(t/.18),ease(t/.1));im=Image.new('RGBA',(1080,620));d=ImageDraw.Draw(im);a,b=M1[:n],M2[:max(0,n-len(M1))];x1=540-fM.getlength(M1)/2;x2=540-fM.getlength(M2)/2;d.text((x1,240),a,font=fM,fill=CR+(255,),anchor='ls');d.text((x2,460),b,font=fM,fill=CR+(255,),anchor='ls')
    if t<1.3 and int(t*6)%2==0:
        cx,cy=(x2+fM.getlength(b)+10,460) if b else (x1+fM.getlength(a)+10,240);d.rectangle((cx,cy-150,cx+8,cy+20),fill=PK+(255,))
    put(fr,np.asarray(im),540,770+kick)
    v=t-1.3
    if v>=-.05:put(fr,TB,505,1130+kick,1+1.2*(1-min(1,(v+.06)/.08))**2+.012*np.sin(t*6),1,-3)
    if t>=1.8:put(fr,E3,505,1290,.6+.4*back((t-1.8+.04)/.18),1)
    if t>=1.95:e=ease((t-1.95)/.2);put(fr,W1,505,1385+(1-e)*40,1,e);put(fr,W2,505,1490+(1-e)*40,1,e)
    put(fr,*AI);return fr
def frame(n):
    t=n/F;k=int(np.searchsorted(CUT,n,side='right'))-1;m=n-CUT[k]
    if k==0:fr=hook(n)
    elif k==1:fr=zoom(clip(1)[58+m],1.03+.002*m).copy();sag(fr,t)
    elif k==2:return title(m/F)
    elif k==3:fr=zoom(clip(2)[m],1+.0009*m).copy();price(fr,t)
    elif k==4:
        fr=zoom(clip(3)[min(m,144)],1+.0007*m).copy()
        if tUG[0]-.04<=t<v3+11.33:
            x=CX-sum(wU)/2-10
            for i in range(3):
                u=t-tUG[i]
                if u>=-.04:put(fr,UG[i],x+wU[i]/2,1290+5*np.sin(t*6+i),1.7-.7*back((u+.05)/.16) if u<.11 else 1,ease((u+.05)/.05),-3+3*i)
                x+=wU[i]+10
        if t>=tAL-.06:
            u=(t-tAL+.07)/.07;put(fr,ALG,CX,1340,1+1.6*(1-min(1,u))**2,min(1,u),-8)
    elif k==5:
        fi=F45[m];a=int(fi);r=fi-a;c=clip(45);f=c[a] if r<.08 else cv2.addWeighted(c[a],1-r,c[min(a+1,len(c)-1)],r,0);u=t-tW;z=1+.0004*m
        if u>-.04:z+=.20*back((u+.05)/.13);
        fr=zoom(f,z,.24,(8*np.sin(u*85)*np.exp(-u*9)) if u>0 else 0).copy()
    elif k==6:
        fr=zoom(clip(6)[min(m,96)],1+.0008*m).copy();u=t-tBA
        if u>=-.04 and t<v6+16.0:put(fr,BAD,800,1010+6*np.sin(t*5),(.2+.8*back((u+.05)/.2)),min(1,max(0,(v6+16.0-t)/.12)),-40*(1-ease((u+.05)/.25)))
    elif k==7:
        fr=clip(7)[min(m,96)].copy();u=t-tCL
        if 0<=u<.5:
            ov=fr.copy()
            for q in(0,.09):
                if u>q:e=ease((u-q)/.4);cv2.circle(ov,(815,1168),int(20+130*e),YE,int(14*(1-e))+2,cv2.LINE_AA)
            fr=cv2.addWeighted(ov,1-u/.5,fr,u/.5,0)
        fr=zoom(fr,1+.0008*m+.03*max(0,1-abs(u-.05)/.08),.6).copy()
    elif k==8:
        x=m*53/79;a=int(x);r=x-a;c=clip(8);fr=zoom(cv2.addWeighted(c[a],1-r,c[a+1],r,0),1.0+.0010*m).copy()
    elif k==9:
        x=min(119,int(53+m*52/38));u=m/F;fr=zoom(clip(8)[x],1.08,.27,7*np.sin(u*95)*(u<.3 or .42<u<.72)).copy()
    else:return outro(m/F)
    words(fr,t);return fr
def sheet(ts,name,c=9,w=290):
    im=[cv2.resize(frame(min(NE-1,round(t*F))),(w,int(w*16/9)),interpolation=cv2.INTER_AREA) for t in ts]
    while len(im)%c:im.append(im[-1]*0)
    cv2.imwrite(name,np.vstack([np.hstack(im[i:i+c]) for i in range(0,len(im),c)])[...,::-1])
if __name__=='__main__' and sys.argv[1]=='t':
    sheet([1.0,1.7,2.3,2.7,SAG+.2]+[tTI+x for x in(.6,1.4,1.62,2.1)]+[tAL+.1,v7+19.6,tOUT+1.6,tOUT+2.6],'s1.jpg');sys.exit()

if __name__=='__main__':
    N=round(END*SR);vo,fx,mus=np.zeros(N),np.zeros(N),np.zeros(N);voz,_=sf.read('voz.wav')
    def pv(x,t,g=1):
        x=x.copy();k=int(.012*SR);x[:k]*=np.linspace(0,1,k);x[-k:]*=np.linspace(1,0,k);i=round(t*SR);x=x[:N-i];vo[i:i+len(x)]+=x*g
    R=lambda x:np.sqrt(np.mean(x[np.abs(x)>.02]**2))
    ref=R(voz);g=.13/ref
    for a,b,t in V:pv(voz[int(a*SR):int(b*SR)],t,g)
    a4,_=sf.read('a4.wav');a5,_=sf.read('a5.wav');p4,p5=a4[int(1.02*SR):int(2.36*SR)],a5[int(1.2*SR):int(3.85*SR)]
    pv(p4,q4(1.02),.115/R(p4));pv(p5,q5(1.2),.115/R(p5))
    talk=np.array([np.sqrt(np.mean(vo[i:i+960]**2)) for i in range(0,N-960,480)])>.012
    lead=json.load(open('sx/lead.json'));LOG=[]
    def put_(x,t,ld=0):
        j=round((t-ld)*SR)
        if j<0:x=x[-j:];j=0
        x=x[:N-j];fx[j:j+len(x)]+=x
    def busy(t,d=.08):k=int(t*100);return talk[max(0,k):k+int(d*100)].any()
    def snd(kind,t,what,i=0,peak=-6,pitch=1.,force=None):
        b=busy(t) if force is None else force;nm=f'{kind}-{int(b)}-{i}';x=np.fromfile(f'sx/{nm}.f32','f4').astype(float);x=x[np.isfinite(x)]
        if pitch!=1:x=np.interp(np.arange(0,len(x),pitch),np.arange(len(x)),x)
        if b:
            j=int(t*SR);e=np.sqrt(np.mean(vo[j:j+max(960,len(x))]**2))+1e-4;w=max(np.sqrt(np.mean(x[a:a+960]**2)) for a in range(0,max(1,len(x)-960),240));x=x*e*10**(-17/20)/w
        else:x=x*10**(peak/20)
        put_(x,t,lead[nm]/pitch)
        if what:LOG.append((round(t,1),what,('corto' if b else 'completo')))
    T=lambda d:np.arange(int(d*SR))/SR
    def edge(x):x[:96]*=np.linspace(0,1,96);x[-600:]*=np.linspace(1,0,600);return x
    def boom(t,what,f=62,pk=.55,d=.6,fall=.16):
        q=T(d);x=np.sin(2*np.pi*(f*q+2.2*(1-np.exp(-q*28))))*np.exp(-q/fall);x+=.35*np.sin(2*np.pi*(2*f*q+2.2*(1-np.exp(-q*28))))*np.exp(-q/(fall*.6));put_(edge(x/np.abs(x).max()*pk),t);LOG.append((round(t,1),what,'completo'))
    def buzz(t,what,pk=.32,d=.3):
        q=T(d);x=(np.sign(np.sin(2*np.pi*155*q))*.3+np.sin(2*np.pi*155*q))*(.6+.4*np.sin(2*np.pi*27*q))*np.minimum(1,np.minimum(q,d-q)/.01);put_(x/np.abs(x).max()*pk,t)
        if what:LOG.append((round(t,1),what,'completo'))
    def note(t,f,pk,fall=.09,h=(1,.35,.12),d=.4,bend=0):
        q=T(d);ph=2*np.pi*(f*q+bend*q*q/2);x=sum(a*np.sin(ph*(k+1))*np.exp(-q/fall*(1+.8*k)) for k,a in enumerate(h));put_(edge(x/np.abs(x).max()*pk),t)
    buzz(0,'Tu cuenta en $0.00: vibra y cae');snd('golpe',.01,None,peak=-6)
    for i,(a,_,_,_,t_,_,_) in enumerate(RICH):snd('pop',t_,f'Sale {a}',i%3,pitch=[1,1.12,1.25,1.4][i],force=True)
    for i,f in enumerate((1568,1976,1760,2349,2093,2637)):note(2.27+i*.075,f,.17,.07,(1,.3,.2),.3)
    LOG.append((2.3,'Llueven los $: monedas','completo'))
    note(SAG+.0,392,.3,.16,(1,.5,.3),.3,-560);LOG.append((round(SAG,1),'Se cae «Except me»: nota que baja','completo'))
    for i in range(3):snd('golpe',tTI+.08+i*.09,'Caen U, G y C' if i==0 else None,i,peak=-7,pitch=[1,1.12,1.26][i])
    snd('pop',tTI+.33,None,1,peak=-12)
    for i in range(8):snd('tecla',tTI+.45+i*.045,'Delusion, letra por letra' if i==0 else None,i,peak=-9)
    snd('golpe',tTI+.95,'Sello Episode 2',2,peak=-5.5,pitch=.72)
    for i,a in enumerate(TN):note(tTI+a,(523,587,659)[i],.22,.05,(1,.3),.2)
    LOG.append((round(tTI+1.12,1),'Everybody · Is · Rich: tres notas','completo'));boom(tTI+TE,'Cae «Except Me»: golpe grave',70,.5,.5,.12)
    for i in range(6):snd('tecla',tC2+.03+i*.055,'$497 cuenta: tics y moneda' if i==0 else None,i,peak=-10)
    snd('numero',tC2+.37,None,peak=-8,force=False)
    for i,f in enumerate((784,659,523,392)):note(D0+i*.065,f,.3,.06,(1,.25,.3),.3)
    LOG.append((round(D0,1),'Se caen los números: notas que bajan','completo'))
    for i,a in enumerate(tUG):snd('pop',a,'U, G, C' if i==0 else None,i,force=True)
    snd('golpe',tAL,'Sello «Allegedly»',1,peak=-5,pitch=.85,force=False);snd('clic',tAL+.004,None,peak=-14,force=False)
    boom(tW,'Acercamiento en «Worse»: golpe seco',84,.5,.3,.045)
    snd('logro',tBA,'Visto de «Verified»',peak=-7,force=False);snd('clic',tCL,'Clic en Canva',peak=-5,force=False)
    buzz(tBZ+.02,'Vibra el teléfono',.3);buzz(tBZ+.44,None,.3)
    snd('pop',tOUT+.03,None,peak=-10,force=False)
    for i in range(len(M1+M2)):snd('tecla',tOUT+.18+i*TY,'Se escribe el mensaje' if i==0 else None,min(i,15),peak=-8,force=False)
    boom(tOUT+1.3,'To be continued: golpe grave',52,.6,.9,.22);snd('pop',tOUT+1.8,'Episode 3',2,peak=-9,force=False)
    def add(t,x,v):
        i=int(t*SR)
        if 0<=i<N:x=x[:N-i];mus[i:i+len(x)]+=x*v
    def tn(f,d,dec,harm):
        q=T(d);x=sum(h*np.sin(2*np.pi*f*(k+1)*q)*np.exp(-q*dec*(1+.7*k)) for k,h in enumerate(harm));x[:190]*=np.linspace(0,1,190);n=min(1400,len(x)//3);x[-n:]*=np.linspace(1,0,n);return x
    mid=lambda n:440*2**((n-69)/12);BT=60/116;rn=np.random.default_rng(4);CHD=[(43,[62,67,71]),(40,[64,67,71]),(48,[64,67,72]),(50,[62,66,69])];MEL=[(0,74),(.5,71),(1.5,74),(3,79),(4,71),(5.5,74),(6,76),(8,76),(8.5,79),(9.5,76),(11,72),(12,69),(13,74),(14,78),(15,74)]
    def play(t0,t1):
        for b in range(int((t1-t0)/BT)+1):
            c=CHD[(b//4)%4];t=t0+b*BT
            if t>=t1-.1:break
            if b%2==0:add(t,tn(mid(c[0]+(7 if b%4==2 else 0)),.5,7,(1,.35,.1)),.5)
            if t+.5*BT<t1:
                for x in c[1]:add(t+.5*BT,tn(mid(x),.26,18,(1,.4,.2)),.13)
                add(t+.5*BT,np.diff(rn.normal(0,1,2400),prepend=0)*np.exp(-np.arange(2400)/SR*90),.035)
        for k in range(4):
            for q_,x in MEL:
                t=t0+(k*16+q_)*BT
                if t<t1-.1:add(t,tn(mid(x),.45,8,(1,.25,.4,.1)),.17)
    play(.5,tEX-.1);play(tTI,D0-.05);play(tC3,tW-.25);play(tC6,tC8-.12)
    for i,(c,m) in enumerate(((43,74),(40,71),(48,76),(50,78))):
        t=tC8+i*.82
        if t<tBZ-.1:
            d=min(1.5,tBZ-t)
            for x,v in((c,.4),(c+12,.18),(c+19,.14),(m,.2)):add(t,tn(mid(x),d,1.6,(1,.3,.12)),v)
    for i,x in enumerate((40,52,59,64,67,74)):add(tOUT+1.3+i*.06,tn(mid(x),2.1,1.8,(1,.4,.2)),.3)
    mus/=np.abs(mus).max();env=np.convolve(np.repeat(talk.astype(float),480)[:N],np.ones(9600)/9600,'same');env=np.pad(env,(0,N-len(env)));mus*=.17*(1-.5*env);mus[int(tTI*SR):int(tC2*SR)]*=1.35;mus[int(tOUT*SR):]*=1.5;k=int(.3*SR);mus[-k:]*=np.linspace(1,0,k)
    for nm,x in(('mix',vo+mus+fx),('mix_sin',vo+fx),('voz_sola',vo),('fx',fx)):sf.write(nm+'.wav',np.clip(x,-.97,.97).astype('f4'),SR)
    print('dur',END,'picos',[round(float(np.abs(x).max()),2) for x in(vo,fx,vo+mus+fx)])
    for l in sorted(LOG):print(*l,sep=' | ')
    if len(sys.argv)>2:sys.exit()
    wr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','24','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf','17','fv.mp4'],stdin=subprocess.PIPE)
    for n in range(NE):wr.stdin.write(frame(n).tobytes())
    wr.stdin.close();wr.wait()
