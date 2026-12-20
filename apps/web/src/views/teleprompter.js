import { sb } from '../supabase.js';
import { esc, $, toast } from '../ui.js';
import { params } from '../crud.js';

export async function teleprompter(root, q) {
  const { data: scripts } = await sb.from('scripts').select('id,title,hook,body,cta,teleprompter_wpm').order('updated_at', { ascending: false });
  const list = scripts || [];
  const id = params(q).id;
  const cur = list.find((s) => s.id === id);
  if (!cur) {
    root.innerHTML = `<div class="kicker">Teleprompter</div><h1>Teleprompter</h1><p class="lead">Elige un guion para leerlo a pantalla completa mientras grabas.</p>
      <div class="list" style="margin-top:18px">${list.length ? list.map((s) => `<a class="item" style="text-decoration:none" href="#/app/teleprompter?id=${s.id}"><div class="t">${esc(s.title)}</div><div class="m">${esc((s.hook || s.body || '').slice(0, 90))}</div></a>`).join('') : '<div class="empty"><b>Sin guiones</b>Escribe uno en “Hooks y guiones” y aparecerá aquí.</div>'}</div>`;
    return;
  }
  let wpm = cur.teleprompter_wpm || 140, size = 40, mirror = false, play = false, raf = 0, pos = 0, last = 0;
  const text = [cur.hook, cur.body, cur.cta].filter(Boolean).join('\n\n');
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const el = document.createElement('div');
  el.className = 'tp';
  el.innerHTML = `<div class="line"></div><div class="txt" id="txt" style="font-size:${size}px">${esc(text).replace(/\n/g, '<br>')}</div>
    <div class="ctl"><button class="btn pink" id="pp">▶ Iniciar</button>
    <label>Velocidad <button class="btn light" id="sl" aria-label="Más lento">−</button><b id="w">${wpm}</b> ppm <button class="btn light" id="fa" aria-label="Más rápido">+</button></label>
    <label>Tamaño <button class="btn light" id="s-" aria-label="Letra más pequeña">A−</button><button class="btn light" id="s+" aria-label="Letra más grande">A+</button></label>
    <button class="btn light" id="mi">Espejo</button><button class="btn light" id="top">⏮ Inicio</button><button class="btn ghost" id="x" style="color:#F3EBDD;border-color:#F3EBDD">Salir</button></div>`;
  document.body.appendChild(el);
  const txt = $('#txt', el);
  const tick = (t) => {
    if (!play || !el.isConnected) return;
    const dist = txt.scrollHeight - txt.clientHeight;
    const dur = (words / wpm) * 60; // segundos para recorrer todo el guion
    pos += ((t - last) / 1000) * (dist / dur);
    last = t;
    txt.scrollTop = pos;
    raf = requestAnimationFrame(tick);
  };
  const setPlay = (p) => {
    play = p; $('#pp', el).textContent = p ? '⏸ Pausa' : '▶ Iniciar';
    if (p) { pos = txt.scrollTop; last = performance.now(); raf = requestAnimationFrame(tick); } else cancelAnimationFrame(raf);
  };
  $('#pp', el).onclick = () => setPlay(!play);
  $('#sl', el).onclick = () => { wpm = Math.max(60, wpm - 10); $('#w', el).textContent = wpm; };
  $('#fa', el).onclick = () => { wpm = Math.min(300, wpm + 10); $('#w', el).textContent = wpm; };
  $('#s-', el).onclick = () => { size = Math.max(20, size - 4); txt.style.fontSize = size + 'px'; };
  $('#s+', el).onclick = () => { size = Math.min(96, size + 4); txt.style.fontSize = size + 'px'; };
  $('#mi', el).onclick = () => el.classList.toggle('mirror');
  $('#top', el).onclick = () => { txt.scrollTop = 0; pos = 0; };
  $('#x', el).onclick = async () => {
    setPlay(false); el.remove();
    if (wpm !== (cur.teleprompter_wpm || 140)) { await sb.from('scripts').update({ teleprompter_wpm: wpm }).eq('id', cur.id); toast('Velocidad guardada'); }
    location.hash = '#/app/scripts';
  };
  root.innerHTML = '';
}
