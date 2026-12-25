/* The card someone receives. It asks the server for the paid card and its artwork, then plays it. */
(()=>{'use strict';
const q=new URLSearchParams(location.search),token=q.get('t')||'',fresh=q.get('listo')==='1',$=i=>document.getElementById(i),es=/^es/i.test(navigator.language);
const W={es:{load:'Preparando tu tarjeta…',pay:'Confirmando tu pago…',none:'Esta tarjeta no está disponible. Pide el enlace otra vez a quien te la mandó.',net:'No pude abrir la tarjeta. Revisa tu internet.',late:'Tu pago todavía se está confirmando. Espera un minuto y toca el botón. Si no abre, escribe a hello@thelaunchera.com.',again:'Probar otra vez',h:'¡Tu tarjeta está lista!',p:'Este es su enlace privado. También va en camino a tu correo.',send:'Enviar',copy:'Copiar enlace',copied:'Enlace copiado',see:'Ver la tarjeta',note:'Guarda este enlace: es la única forma de abrirla. Cualquiera que lo tenga puede verla.',txt:'Te hice una tarjeta. Ábrela con los dedos:'},
en:{load:'Getting your card ready…',pay:'Confirming your payment…',none:'This card is not available. Ask the person who sent it for the link again.',net:'The card would not open. Check your connection.',late:'Your payment is still being confirmed. Wait a minute and tap the button. If it does not open, write to hello@thelaunchera.com.',again:'Try again',h:'Your card is ready!',p:'This is its private link. It is also on its way to your email.',send:'Send',copy:'Copy link',copied:'Link copied',see:'See the card',note:'Keep this link: it is the only way to open the card. Anyone who has it can see it.',txt:'I made you a card. Open it with your fingers:'}};
let w=W[es?'es':'en'];const link=location.origin+location.pathname+'?t='+token;
const say=(m,btn)=>{const e=$('wait'),b=e.querySelector('button');e.hidden=false;e.classList.toggle('stop',!!btn);e.querySelector('p').textContent=m;b.hidden=!btn;b.textContent=w.again;b.onclick=run};
const ask=async()=>{const r=await fetch(window.PP_API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'view',token})});if(r.status===404)return null;if(!r.ok)throw 0;return r.json()};
const get=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r};
const blobs=async art=>{const o={};await Promise.all(Object.entries(art).map(async([k,u])=>{o[k]=URL.createObjectURL(await(await get(u)).blob())}));return o};
const play=(card,files)=>{$('done').hidden=true;$('wait').hidden=true;$('card').replaceChildren();window.PPCard($('card'),card,{files})};
const ready=(card,files)=>{const d=document.createElement('div'),add=(t,p)=>{const e=Object.assign(document.createElement(t),p);d.append(e);return e};add('h1',{textContent:w.h});add('p',{textContent:w.p});add('input',{readOnly:true,value:link,ariaLabel:w.h,onfocus:e=>e.target.select()});
const c=async e=>{try{await navigator.clipboard.writeText(link);e.target.textContent=w.copied}catch{d.querySelector('input').select()}};
if(navigator.share)add('button',{type:'button',className:'k',textContent:w.send,onclick:()=>navigator.share({text:w.txt,url:link}).catch(()=>{})});add('button',{type:'button',className:navigator.share?'':'k',textContent:w.copy,onclick:c});add('button',{type:'button',textContent:w.see,onclick:()=>play(card,files)});add('small',{textContent:w.note});
$('done').replaceChildren(d);$('done').hidden=false;$('wait').hidden=true};
async function run(){if(!/^[0-9a-f]{48}$/.test(token))return say(w.none);say(fresh?w.pay:w.load);try{let r=await ask();for(let i=0;fresh&&r?.pending&&i<8;i++){await new Promise(y=>setTimeout(y,1500));r=await ask()}
if(!r||(!fresh&&r.pending)){say(w.none);$('wait').classList.add('stop');return}if(r.pending)return say(w.late,1);
if(r.lang in W){w=W[r.lang];document.documentElement.lang=r.lang}if(r.title)document.title=r.title;say(w.load);const[card,files]=await Promise.all([get(r.card).then(x=>x.json()),blobs(r.art)]);
if(fresh)history.replaceState(null,'',link);fresh?ready(card,files):play(card,files)}catch{say(w.net,1)}}
run()})();
