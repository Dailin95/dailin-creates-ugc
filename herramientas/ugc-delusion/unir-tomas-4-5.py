import cv2,numpy as np
def L(p):
    c=cv2.VideoCapture(p);o=[]
    while 1:
        k,f=c.read()
        if not k:break
        o.append(f)
    return o
c4,c5=L('c/c4.mp4'),L('c/c5.mp4')
def mask(f):
    H_,S,V=cv2.split(cv2.cvtColor(f,cv2.COLOR_BGR2HSV).astype('f4'));m=np.clip((H_-98)/5,0,1)*np.clip((128-H_)/6,0,1)*np.clip((S-38)/35,0,1)*np.clip((V-25)/40,0,1)
    n,lb,s,_=cv2.connectedComponentsWithStats((m>.35).astype('u1'));k=np.isin(lb,[i for i in range(1,n) if s[i,4]>250]).astype('u1');k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((5,5),'u1'));m=m*cv2.dilate(k,np.ones((3,3),'u1'));m[:300]=0;return cv2.GaussianBlur(m,(0,0),1.2)[...,None]
lab=lambda f:cv2.cvtColor(f,cv2.COLOR_BGR2LAB).astype('f4')
def st(fs):a=np.concatenate([lab(f)[mask(f)[...,0]>.8] for f in fs]);return a.mean(0),a.std(0)
mt,s4=st(c4[60:80]);ms,s5=st(c5[:20]);mt=mt+np.array([7,1.2,2.2])
def fix(f):
    q=lab(f);m=mask(f);t=q.copy();t[...,0]=(q[...,0]-ms[0])*min(1.25,s4[0]/s5[0])+mt[0]
    for k in(1,2):t[...,k]=(q[...,k]-ms[k])*.95+mt[k]
    return cv2.cvtColor(np.clip(q*(1-m)+t*m,0,255).astype('u1'),cv2.COLOR_LAB2BGR)
f5=[fix(f) for f in c5];K=10;S=68;d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);h,w=c4[0].shape[:2];gy,gx=np.mgrid[0:h,0:w].astype('f4')
gr=lambda f:cv2.createCLAHE(2,(8,8)).apply(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY))
for k in range(K):
    a,b=c4[S+k],f5[k];u=(k+1)/(K+1);u=u*u*(3-2*u);ab=cv2.GaussianBlur(d.calc(gr(a),gr(b),None),(0,0),4);ba=cv2.GaussianBlur(d.calc(gr(b),gr(a),None),(0,0),4)
    r=lambda i,f,q:cv2.remap(i,gx-f[...,0]*q,gy-f[...,1]*q,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);f5[k]=cv2.addWeighted(r(a,ab,u),1-u,r(b,ba,1-u),u,0)
# una sola toma: c4 0-67 y c5
import subprocess
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','24','-i','-','-c:v','libx264rgb','-crf','0','-preset','veryfast','c/c45.mp4'],stdin=subprocess.PIPE)
for f in c4[:68]+f5:p.stdin.write(f.tobytes())
p.stdin.close();p.wait();print(len(c4),len(f5))
# recorte de ella para el gancho
from rembg import remove,new_session
s=new_session('u2net_human_seg');c8=L('c/c8.mp4');M={}
for i in range(66,121):
    if i<len(c8):M[i]=np.asarray(remove(c8[i][...,::-1].copy(),session=s,only_mask=True))
np.savez_compressed('mat.npz',**{str(k):v for k,v in M.items()});print(len(c8),len(M))
