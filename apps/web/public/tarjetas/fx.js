/* Pop & Peel: what floats over a card. 3D-rendered sprites in three depths: far ones are small and slow, near ones big and out of focus.
   card.js, the shop's preview and the little samples all draw with this same file. */
(()=>{'use strict';
const K=112,R=Math.random,rnd=(a=1)=>R()*a,TAU=Math.PI*2,atlas=new Image;atlas.decoding='async';atlas.src=new URL('fx.webp?v=1',document.currentScript.src);
/* a small copy, stretched back up, is the cheap blur that Safari can do */
const soft=im=>{if(im._s)return im._s;const c=document.createElement('canvas'),k=5;c.width=im.naturalWidth/k;c.height=im.naturalHeight/k;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);return im._s=c};
const cell=(g,im,n,rows,col,row,s,z)=>{if(!im||!im.naturalWidth)return;const src=z>1.5?soft(im):im,u=src.width/n,v=src.height/rows,p=z>1.5?.6:0;g.drawImage(src,col*u+p,row*v+p,u-2*p,v-2*p,-s/2,-s/2,s,s)};
const at=(g,col,row,s,z)=>cell(g,atlas,12,13,col,row,s,z);
/* size on screen, top falling speed */
const KIND={petal:[29,2.1],heart:[27,2.6],star:[42,9],bub:[38,9],rect:[23,2.9],curl:[36,2.4],est:[25,3],flake:[29,1.9],cop:[14,1.7],globo:[82,9],mari:[62,9],oro:[17,4.2],dot:[10,9],hilo:[0,9],cohete:[0,99]};
const one=(k,x,y,vx,vy,o={})=>({k,x,y,vx,vy,g:0,s:1,a:rnd(TAU),w:(R()-.5)*.05,l:1e9,f:rnd(TAU),i:rnd(1e4)|0,z:1,t:0,c:'#fff',...o});
/* depth: 0.55 far, 1 in focus, 1.9 near the glass */
const deep=()=>{const r=R();return r<.34?.55+rnd(.2):r<.9?.9+rnd(.35):1.75+rnd(.5)};
const fall=(k,W,v,o={})=>{const z=deep();return one(k,rnd(W*1.1)-W*.05,-50*z,(R()-.5)*.5,v*z,{z,s:z*(o.s||1),w:(R()-.5)*.06/z,...o,...(o.s?{s:z*o.s}:{})})};
const rise=(k,W,H,v,o={})=>{const z=o.z||deep();return one(k,rnd(W),H+46*z,(R()-.5)*.4,-v*z,{z,w:0,...o,s:z*(o.s||1)})};
/* what each effect lets go of, once per beat */
const AIR={
petal:[260,(W)=>[fall('petal',W,.8+rnd(.5))]],
heart:[270,(W,H)=>[rise('heart',W,H,.8+rnd(.6),{s:.8+rnd(.4)})]],
star:[90,(W,H)=>{const n=[one('star',rnd(W),rnd(H),0,-.05,{l:75+rnd(70),t:0,s:.5+rnd(.95),z:R()<.12?1.8:1,w:.002})];n[0].m=n[0].l;if(R()<.5)n.push(one('oro',rnd(W),rnd(H*.7),(R()-.5)*.3,.25,{s:.5,l:120}));return n}],
bubble:[330,(W,H)=>[rise('bub',W,H,.65+rnd(.6),{s:.55+rnd(1),l:H*(.6+rnd(.9))/1})]],
confetti:[80,(W)=>[fall(R()<.62?'rect':R()<.55?'curl':'est',W,1.1+rnd(.9))]],
snow:[85,(W)=>[R()<.42?fall('flake',W,.55+rnd(.5)):fall('cop',W,.7+rnd(.6),{s:.5+rnd(.8)})]],
globos:[950,(W,H)=>{const z=.6+rnd(.5);return[rise('globo',W,H+40,.75+rnd(.5),{z,s:.85+rnd(.3)})]}],
mariposas:[1500,(W,H)=>{const d=R()<.5?1:-1,z=.6+rnd(.55);return[one('mari',d>0?-50:W+50,H*(.25+rnd(.6)),d*(.9+rnd(.5)),-.25,{d,z:1,s:z,l:1100,w:0})]}],
fuegos:[1150,(W,H)=>[one('cohete',W*(.15+rnd(.7)),H+6,(R()-.5)*.9,-H/62,{g:H/62/64,l:46+rnd(12),c:FIRE[rnd(FIRE.length)|0]})]],
oro:[34,(W,H)=>{const n=[fall('oro',W,1.5+rnd(1.6),{s:.6+rnd(.7)})];if(R()<.16){const s=one('star',rnd(W),rnd(H),0,.3,{l:42,s:.3+rnd(.5),w:0});s.m=42;n.push(s)}return n}]};
const FIRE=[['#ffcf5c','#fff0c2'],['#ff5f95','#ffd0de'],['#5fa8ff','#d6e8ff'],['#b57bff','#ead9ff'],['#ff8a4a','#ffe0c4']];
const boom=(x,y,c=FIRE[rnd(FIRE.length)|0],n=46)=>{const o=[],v0=2.6+rnd(1.3);for(let i=0;i<n;i++){const a=i*TAU/n+rnd(.12),in2=i%3==0,v=v0*(in2?.55:1)*(.9+rnd(.2)),l=52+rnd(26);o.push(one('hilo',x,y,Math.cos(a)*v,Math.sin(a)*v,{g:.028,l,m:l,c:c[in2?1:0],s:in2?1.1:1.6,dr:.968}))}o.push(one('star',x,y,0,0,{l:16,m:16,s:2.6,w:0}));for(let i=0;i<7;i++){const l=40+rnd(50);o.push(one('star',x+(R()-.5)*130,y+(R()-.5)*130,0,.2,{l,m:l,s:.3+rnd(.4),w:0}))}return o};
/* dt: 1 = one frame at 60 a second */
const move=(b,e,dt,now)=>{b.t+=dt;b.l-=dt;const wind=Math.sin(now/2600)*.5+Math.sin(now/1100+b.f)*.22,cap=KIND[b.k][1];b.vy+=b.g*dt;const dr=Math.pow(b.dr||.985,dt);b.vx*=dr;if(b.dr)b.vy*=dr;if(b.vy>cap)b.vy+=(cap-b.vy)*Math.min(1,.12*dt);
let sx=0,sy=0;b.f+=.045*dt;
if(b.k=='petal'){sx=Math.sin(b.f)*.95+wind;sy=Math.cos(b.f*2)*.22}else if(b.k=='rect'||b.k=='est'){sx=Math.sin(b.f*1.4)*.5+wind*.7}else if(b.k=='curl')sx=Math.sin(b.f)*.5+wind*.6;else if(b.k=='flake'||b.k=='cop')sx=Math.sin(b.f*.6)*.45+wind*.8;else if(b.k=='heart'||b.k=='bub')sx=Math.sin(b.f*.8)*.5+wind*.3;else if(b.k=='globo')sx=Math.sin(b.f*.4)*.35+wind*.35;
else if(b.k=='mari'){sx=b.d*Math.max(0,1-Math.abs(b.vx))*.9;sy=Math.sin(b.f*1.3)*1.1+Math.sin(b.f*.37)*.6;b.vx+=b.d*.004*dt;b.h=Math.max(-.5,Math.min(.5,sy*.18))}
b.x+=(b.vx+sx*b.z)*dt;b.y+=(b.vy+sy*b.z)*dt;b.a+=b.w*dt;
if(b.k=='cohete'){if(b.l<=0)return boom(b.x,b.y,b.c);if(R()<.8*dt)return[one('hilo',b.x,b.y,(R()-.5)*.5,.6,{l:18,m:18,c:'#ffd98a',s:1,dr:.95})]}
return null};
const gone=(b,W,H)=>b.l<=0||b.y>H+70*b.s+20||b.y<-90*Math.max(1,b.s)||b.x<-120||b.x>W+120;
const hex=(c,a)=>{const h=c.length==4?[...c.slice(1)].map(x=>x+x).join(''):c.slice(1);return`rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${a})`};
const draw=(g,b,e)=>{const s=KIND[b.k][0]*b.s,z=b.z,al=Math.min(1,b.l/22,Math.max(0,b.k=='globo'||b.k=='mari'?b.t/14+.02:b.t/8+.25))*(z>1.5?.72:z<.8?.8:1),spin=(n,q=1)=>((b.t*.16*q*(b.i%2?1:-1)+b.i)%n+n)%n|0;
if(b.k=='hilo'){const q=Math.max(0,b.l/b.m);g.save();if(e.dark)g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,q*1.6)*(q<.45&&R()<.4?.35:1);g.strokeStyle=b.c;g.lineCap='round';g.lineWidth=b.s*(.5+q)*1.15;g.beginPath();g.moveTo(b.x,b.y);g.lineTo(b.x-b.vx*5.5,b.y-b.vy*5.5);g.stroke();g.restore();return}
if(b.k=='cohete'){g.save();g.translate(b.x,b.y);at(g,8,6,22,1);g.restore();return}
g.save();g.translate(b.x,b.y);g.globalAlpha=al;
if(b.k=='dot'){g.scale(b.s,b.s);g.fillStyle=b.c;g.beginPath();g.arc(0,0,5,0,7);g.fill();if(b.c.length<8&&!b.c.startsWith('#b9')){g.fillStyle='#ffffff99';g.beginPath();g.arc(-1.6,-1.7,1.5,0,7);g.fill()}}
else if(b.k=='petal'){g.rotate(b.a);const q=Math.cos(b.f*1.15);g.scale(1,(q<0?-1:1)*(.22+.78*Math.abs(q)));cell(g,e.petal,6,3,b.i%6,e.row||0,s,z)}
else if(b.k=='heart'){g.rotate(Math.sin(b.f*.8)*.3);at(g,spin(12),e.hearts[b.i%e.hearts.length],s*1.12,z)}
else if(b.k=='star'){const q=b.m?1-b.l/b.m:.5,p=Math.sin(Math.PI*Math.min(1,Math.max(0,q)))*(.82+.18*Math.sin(b.t*.55+b.f));g.globalAlpha=Math.min(1,.25+p);if(e.dark)g.globalCompositeOperation='lighter';g.rotate(b.a*.06);const st=8+(b.i%5==0?(e.dark?10:9)-8:0),ss=s*1.9*Math.max(.05,b.m?p:1);at(g,st,6,ss,z);if(!e.dark&&z<1.5){at(g,st,6,ss*.8,z);at(g,b.i%8,b.i%4?7:8,ss*.2,1)}}
else if(b.k=='bub'){const w=Math.sin(b.t*.13+b.f)*.045,pop=b.l<7?1+(7-b.l)*.07:1;if(b.l<7)g.globalAlpha=b.l/9;g.scale((1+w)*pop,(1-w)*pop);at(g,8+b.i%3,5,s,1)}
else if(b.k=='rect'){g.rotate(b.a);at(g,spin(8,1.6),10+e.foils[b.i%e.foils.length],s*1.25,z)}
else if(b.k=='oro'){g.rotate(b.a);at(g,spin(8,2),b.i%4?10:7,s*1.2,z)}
else if(b.k=='est'){g.rotate(b.a);at(g,spin(8,1.1),7+e.foils[b.i%e.foils.length],s*1.15,z)}
else if(b.k=='curl'){g.rotate(Math.sin(b.f*.7)*.5);at(g,spin(8,1),4+e.foils[b.i%e.foils.length],s*1.3,z)}
else if(b.k=='flake'){g.rotate(b.a);g.scale(1,.55+.45*Math.abs(Math.cos(b.f*.7)));at(g,8+b.i%4,7,s*1.15,z)}
else if(b.k=='cop')at(g,e.dark?8:9,8,s,1);
else if(b.k=='globo'){g.rotate(Math.sin(b.f*.4)*.09);at(g,8+e.globos[b.i%e.globos.length],4,s,z)}
else if(b.k=='mari'&&e.mari?.naturalWidth){const m=e.mari,h=s*m.naturalHeight/m.naturalWidth,q=.18+.82*Math.abs(Math.cos(b.t*.17+b.f+(b.t%150<46?0:0))),W=m.naturalWidth;g.rotate((b.h||0)+b.d*.28);for(const d of[-1,1]){g.save();g.scale(q,1);g.drawImage(m,d<0?0:W/2,0,W/2,m.naturalHeight,d<0?-s/2:0,-h/2,s/2+.4,h);g.restore()}}
g.restore()};
/* a finger or a mouse passing by moves the air */
const push=(L,x,y,dx,dy)=>{for(const b of L){const d=Math.hypot(b.x-x,b.y-y);if(d<95&&b.k!='hilo'&&b.k!='cohete'){const q=(1-d/95)*.16*b.z;b.vx=Math.max(-7,Math.min(7,b.vx+dx*q));b.vy=Math.max(-7,Math.min(7,b.vy+dy*q));b.w+=(R()-.5)*.05}}};
const first=(kind,W,H,n)=>{const o=[];if(!AIR[kind])return o;for(let i=0;o.length<n&&i<n*3;i++)for(const b of AIR[kind][1](W,H)){if(b.k=='cohete'){o.push(...boom(W*(.3+rnd(.4)),H*(.3+rnd(.3))).map(q=>{for(let j=0;j<18;j++)move(q,{},1,0);return q}));return o}b.t=30;if(b.k!='star')b.y=rnd(H);else b.l=b.m*rnd();if(b.k=='mari')b.x=W*(.15+rnd(.7));o.push(b)}return o};
/* a canvas that runs by itself: the preview and the samples */
const loop=(cv,kind,env,{W,H,n=14,every=1,slow,still,max=70})=>{const d=Math.min(2,devicePixelRatio||1),r=cv.clientWidth||W;cv.width=r*d;cv.height=r*H/W*d;const g=cv.getContext('2d');let L=first(kind,W,H,n),raf,last=0,beat=0,on=true;
const paint=()=>{const k=cv.width/W;g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W,H);for(const b of L)draw(g,b,env)};
const step=t=>{if(!on)return;raf=requestAnimationFrame(step);if(!last){last=t;return}const ms=t-last;if(slow&&ms<30)return;last=t;const dt=Math.min(3,ms/16.7);beat+=ms;if(!document.hidden&&(beat>AIR[kind][0]*every||(L.length<n*.6&&beat>140))){beat=0;if(L.length<max&&(kind!='mariposas'||L.length<4)){const q=AIR[kind][1](W,H);if(slow)for(const b of q)if(b.vy<0&&b.y>H)b.y=H+KIND[b.k][0]*b.s*.6;L.push(...q)}}const add=[];for(const b of L){const q=move(b,env,dt,t);if(q)add.push(...q)}L=L.filter(b=>!gone(b,W,H)).concat(add);paint()};
const ready=()=>{if(!on)return;if(still)paint();else raf=requestAnimationFrame(step)};if(AIR[kind])atlas.decode().then(ready,ready);
return{stop(){on=false;cancelAnimationFrame(raf);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height)},push(x,y,dx,dy){push(L,x,y,dx,dy)}}};
window.PPFx={KIND,AIR,first,atlas,one,boom,move,gone,draw,push,loop}})();
