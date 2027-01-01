/* Acceso al planner: correo, código y tu copia guardada en tu cuenta. Lo de cada persona va aparte (Edge Function "planner"). */
'use strict';
(() => {
  const URL = 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/planner', K = 'planner-creadora-acceso';
  const $ = (id) => document.getElementById(id), app = window.PLANNER.app;
  let a = {}; try { a = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch { /* sin memoria */ }
  const keep = () => { try { localStorage.setItem(K, JSON.stringify(a)); } catch { /* sigue en esta visita */ } };
  const dentro = () => Boolean(a.t || a.solo);
  async function pide(b, extra = {}) {
    const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), ...extra }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'server'), { code: j.error || 'server' });
    return j;
  }
  const DICE = { email: 'Revisa tu correo: le falta algo.', wait: 'Ya te mandé uno. Espera un minutito para pedir otro.', busy: 'Hay mucha gente entrando. Intenta en un ratito.', code: 'Ese código no es, o ya venció. Revísalo o pide otro.' };
  const di = (t) => { $('dice').textContent = t; };
  const lleno = (o) => Object.keys(o.d).length + Object.keys(o.g).length + Object.keys(o.c).length + Object.keys(o.r).length + Object.keys(o.p).length + o.h.length + o.i.length + o.m.length + o.b.length > 0;
  /** Junta dos copias: por día manda la de aquí; en las listas entra lo que falte. */
  function junta(alla, aqui) {
    const o = { ...alla, y: aqui.y || alla.y, z: aqui.z, u: aqui.u, q: aqui.q || alla.q, l: aqui.l || alla.l };
    for (const k of ['g', 'd', 'c', 'r', 'p']) o[k] = { ...alla[k], ...aqui[k] };
    for (const [k, id] of [['h', 't'], ['i', 't'], ['m', 'b'], ['b', 't']]) { const t = new Set(aqui[k].map((x) => x[id])); o[k] = [...aqui[k], ...alla[k].filter((x) => x[id] && !t.has(x[id]))]; }
    return o;
  }

  // ---------- Guardar en tu cuenta ----------
  let reloj = 0, yendo = false;
  function fuera() { a = {}; keep(); app.cierra(); pinta(); di('Escribe tu correo para volver a entrar. Lo tuyo sigue guardado.'); }
  async function sube(extra) {
    clearTimeout(reloj);
    if (!a.t || !a.s || yendo) return;
    yendo = true; a.s = false;
    try {
      let r = await pide({ action: 'save', token: a.t, data: app.ver(), rev: a.r || 0 }, extra);
      if (r.ok === false) { app.pon(junta(app.lee(r.data), app.ver())); r = await pide({ action: 'save', token: a.t, data: app.ver(), rev: r.rev }); }
      if (r.ok) a.r = r.rev; else a.s = true;
    } catch (e) { a.s = true; if (e.code === 'access') { yendo = false; return fuera(); } if (e.code !== 'big' && !document.hidden) reloj = setTimeout(sube, 20000); }
    yendo = false; keep();
    if (a.s && !document.hidden && !reloj) reloj = setTimeout(sube, 3000);
  }
  app.alGuardar = () => { if (!a.t) return; a.s = true; keep(); clearTimeout(reloj); reloj = setTimeout(sube, 1200); };
  async function baja() {
    if (!a.t) return;
    if (a.s) return sube();
    try {
      const r = await pide({ action: 'load', token: a.t }); a.n = r.news; a.e = r.email;
      if (r.data && r.rev > (a.r || 0) && !a.s && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { app.pon(app.lee(r.data)); a.r = r.rev; }
      keep();
    } catch (e) { if (e.code === 'access') fuera(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) sube(JSON.stringify(app.ver()).length < 50000 ? { keepalive: true } : {}); else baja(); });
  addEventListener('online', () => sube());

  // ---------- Portada ----------
  let paso = 'correo';
  function pinta() {
    const ya = dentro(), cod = !ya && paso === 'codigo';
    $('tapa').classList.toggle('pide', !ya); $('tapa').classList.toggle('cod', cod); $('acceso').hidden = ya; $('elige').hidden = $('temas').hidden = cod; $('pasocorreo').hidden = cod; $('pasocodigo').hidden = !cod;
    $('abrir').textContent = cod ? 'Entrar a mi planner' : 'Abrir mi planner'; cajas(); di('');
    if (cod) $('aquien').textContent = a.e;
  }
  /** El código se escribe en un solo campo, así el teléfono lo puede poner solo; las cajas solo lo enseñan. */
  function cajas() { const c = $('codigo').value.replace(/\D/g, ''); document.querySelectorAll('.cajas span').forEach((s, i) => { s.textContent = c[i] || ''; s.className = i === Math.min(c.length, 5) ? 'va' : ''; }); }
  async function manda() {
    const e = $('correo').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) { di('Escribe tu correo para darte tu acceso.'); return $('correo').focus(); }
    a.e = e; $('abrir').disabled = $('otro').disabled = true; di('Mandando tu código…');
    try { await pide({ action: 'ask', email: e, name: app.ver().y, news: $('news').checked }); paso = 'codigo'; pinta(); di(''); $('codigo').value = ''; cajas(); $('codigo').focus(); }
    catch (x) {
      if (x.code === 'wait') { paso = 'codigo'; pinta(); $('codigo').focus(); }
      di(DICE[x.code] || 'No pude mandar el código ahora.');
      // Si el correo falla, se puede empezar igual: se queda en este dispositivo y se conecta otro día.
      if (!['email', 'wait'].includes(x.code)) $('sin').hidden = false;
    }
    $('abrir').disabled = $('otro').disabled = false;
  }
  async function entra(abre) {
    const c = $('codigo').value.replace(/\D/g, '');
    if (c.length !== 6) { di('El código tiene 6 números.'); return $('codigo').focus(); }
    $('abrir').disabled = true; di('Entrando…');
    try {
      const r = await pide({ action: 'enter', email: a.e, code: c }), aqui = app.ver();
      a = { t: r.token, e: a.e, n: r.news, r: r.rev, s: false };
      if (r.data) { const x = app.lee(r.data); if (lleno(aqui)) { app.pon(junta(x, aqui)); a.s = true; } else app.pon({ ...x, y: aqui.y || x.y }); }
      else a.s = true;
      if (!app.ver().y && r.name) app.pon({ ...app.ver(), y: r.name });
      keep(); paso = 'correo'; pinta(); abre(); sube();
    } catch (x) { di(DICE[x.code] || 'No hay señal. Intenta otra vez.'); }
    $('abrir').disabled = false;
  }
  window.PLANNER.entra = (abre) => { if (dentro()) { abre(); baja(); } else if (paso === 'codigo') entra(abre); else manda(); };
  $('correo').onkeydown = $('codigo').onkeydown = (e) => { if (e.key === 'Enter') $('abrir').click(); };
  $('codigo').oninput = () => { cajas(); if ($('codigo').value.replace(/\D/g, '').length === 6) $('abrir').click(); };
  $('otro').onclick = manda; $('cambia').onclick = () => { paso = 'correo'; pinta(); $('correo').value = a.e || ''; $('correo').focus(); };
  $('sin').onclick = () => { a = { solo: true, e: a.e }; keep(); $('sin').hidden = true; pinta(); app.abrir(); };

  // ---------- Mi acceso (en Más) ----------
  window.PLANNER.acceso = (el, btn) => {
    const c = el('div', { className: 'miacceso' });
    if (a.solo) { c.append(el('p', { className: 'p' }, 'Este planner está solo en este dispositivo.'), btn('Conectarlo a mi correo', () => { a = { e: a.e }; keep(); app.cierra(); pinta(); $('correo').value = a.e || ''; }, true)); return c; }
    const q = el('button', { className: 'gusta', role: 'checkbox', 'aria-checked': String(a.n === true) }, 'Quiero recibir ideas y novedades');
    q.onclick = async () => { const on = !a.n; q.disabled = true; try { a.n = (await pide({ action: 'news', token: a.t, on })).news; keep(); q.setAttribute('aria-checked', String(a.n)); } catch { app.di('No hay señal. Intenta otra vez.'); } q.disabled = false; };
    const limpia = () => { a = {}; keep(); app.vacia(); app.cierra(); pinta(); };
    c.append(el('p', { className: 'p' }, `Entraste con ${a.e}. Lo que escribes se guarda en tu acceso y solo lo ves tú.`), q, el('div', { className: 'acc' },
      btn('Salir', async () => { await sube(); if (a.s && !confirm('No hay señal y falta guardar algo. Si sales ahora, se pierde. ¿Salir igual?')) return; pide({ action: 'out', token: a.t }).catch(() => {}); limpia(); }, true),
      btn('Borrar mi acceso', async () => { if (!confirm('Se borran tu correo y todo lo que escribiste. No se puede deshacer. ¿Lo borro?')) return; try { await pide({ action: 'erase', token: a.t }); limpia(); di('Listo. Borré tu correo y tu planner.'); } catch { app.di('No hay señal. Intenta otra vez.'); } }, true)));
    return c;
  };
  if (a.e) $('correo').value = a.e;
  pinta(); app.listo(dentro()); if (dentro()) baja();
})();
