/* Planner gratis de Dailin Creates. Todo se guarda en este dispositivo; no se envía nada. */
'use strict';
(() => {
  const KEY = 'planner-creadora-v1';
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const SELLOS = { grabar: 'Grabar', editar: 'Editar', publicar: 'Publicar', aplicar: 'Aplicar' };
  const TIPOS = ['Hablando', 'Solo mis manos', 'Mi pantalla', 'Mi voz encima', 'Fotos'];
  const ESTADOS = ['Apliqué', 'Me contestaron', 'Me aceptaron', 'Esta vez no'];
  const GANCHOS = ['Si te pasa ___, esto te sirve para ___', 'Lo que hago antes de ___', 'Probé ___ y esto fue lo que pasó', 'Antes de comprar ___, fíjate en esto', 'Así se ve ___ de cerca', 'Tres cosas que uso para ___', 'No sabía ___ hasta que ___', 'Esto me salió mal al ___', '___ o ___: cuál escoger', 'Lo que no se ve cuando ___'];
  const METAS = ['Por ejemplo: publicar dos veces por semana', 'Por ejemplo: hacer mi portafolio', 'Por ejemplo: aplicar un ratito'];

  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k in n && k !== 'role') n[k] = v; else n.setAttribute(k, v); } n.append(...kids); return n; };
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const date = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const star = () => { const s = document.querySelector('header .star').cloneNode(true); return s; };

  const str = (v, n = 2000) => (typeof v === 'string' ? v.slice(0, n) : '');
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []).filter((x) => x && typeof x === 'object');
  const okDate = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
  /** Lee lo guardado o una copia: lo que no reconoce, no entra. */
  function read(v) {
    const o = v && typeof v === 'object' ? v : {}, out = { g: {}, d: {}, i: [], m: [] };
    const line = (x) => ({ t: str(x.t, 300), k: x.k === true });
    for (const [k, l] of Object.entries(o.g || {})) if (/^\d{4}-\d\d$/.test(k)) out.g[k] = arr(l, 3).map(line);
    const seals = (l) => Object.keys(SELLOS).filter((s) => Array.isArray(l) && l.includes(s));
    for (const [k, x] of Object.entries(o.d || {})) if (okDate(k) && x && typeof x === 'object') { const s = seals(x.s); out.d[k] = { s, k: seals(x.k).filter((z) => s.includes(z)), x: arr(x.x, 40).map(line), n: str(x.n) }; }
    out.i = arr(o.i, 500).map((x) => ({ t: str(x.t), f: TIPOS.includes(x.f) ? x.f : TIPOS[0], k: x.k === true }));
    out.m = arr(o.m, 500).map((x) => ({ b: str(x.b, 200), f: okDate(str(x.f)), s: ESTADOS.includes(x.s) ? x.s : ESTADOS[0] }));
    return out;
  }
  let st = read(null), saves = true;
  try { st = read(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { saves = false; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { if (saves) { saves = false; warn(); } } count(); };

  const now = new Date(), hoy = iso(now);
  // Desde el 25 se abre el mes que viene: es cuando una se sienta a planear.
  let mes = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 25 ? 1 : 0), 1);
  let tab = 'mes', sello = 'grabar', dia = hoy, hook = 0;
  const ym = () => iso(mes).slice(0, 7);
  const get = (k) => st.d[k] || { s: [], k: [], x: [], n: '' };
  const put = (k) => (st.d[k] = get(k));
  const won = (k) => { const d = get(k), x = d.x.filter((l) => l.t.trim()); return d.s.length + x.length > 0 && d.s.length === d.k.length && x.every((l) => l.k); };

  function count() {
    const n = Object.keys(st.d).filter((k) => k.startsWith(ym()) && won(k)).length;
    $('cuenta').textContent = n ? `${n} ${n === 1 ? 'estrella' : 'estrellas'}` : '';
  }
  function warn() {
    const a = $('aviso');
    if (!saves) a.textContent = 'Este navegador no deja guardar. Abre el planner en Safari o Chrome para no perder lo que escribes.';
    else if (/Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent)) a.textContent = 'Antes de llenarlo: toca los tres puntos y ábrelo en Safari o Chrome. Lo que escribas aquí adentro no pasa a tu navegador.';
    a.hidden = !a.textContent;
  }
  const box = (on, name, fn) => { const b = el('button', { className: 'ok', role: 'checkbox', 'aria-checked': on, 'aria-label': name }); b.onclick = fn; return b; };
  const kill = (name, fn) => { const b = el('button', { className: 'x', 'aria-label': name }, '×'); b.onclick = fn; return b; };
  const btn = (t, fn, o) => { const b = el('button', { className: o ? 'btn o' : 'btn' }, t); b.onclick = fn; return b; };
  const acc = (...k) => el('div', { className: 'acc' }, ...k);

  function linea(l, ph, name, after, quit) {
    const i = el('input', { type: 'text', value: l.t, placeholder: ph, maxLength: 300, 'aria-label': name });
    i.oninput = () => { l.t = i.value; after(); };
    const f = el('div', { className: 'fila' + (l.k ? ' si' : '') });
    const c = box(l.k, `Listo: ${name}`, () => { l.k = !l.k; c.setAttribute('aria-checked', l.k); f.classList.toggle('si', l.k); after(true); });
    f.append(c, i); if (quit) f.append(kill(`Quitar ${name}`, quit));
    return f;
  }

  const V = {
    mes(v) {
      const g = (st.g[ym()] ||= []); while (g.length < 3) g.push({ t: '', k: false });
      v.append(el('h2', {}, 'Tres cosas este mes'), ...g.map((l, i) => linea(l, METAS[i], `Meta ${i + 1}`, save)));
      v.append(el('h2', {}, 'Marca tus días'), el('p', { className: 'p' }, 'Escoge qué vas a hacer y toca los días. Cuando termines todo lo de un día, ese día se gana su estrella.'));
      const s = el('div', { className: 'sellos', role: 'radiogroup', 'aria-label': 'Qué vas a marcar' });
      for (const [k, t] of [...Object.entries(SELLOS), ['', 'Abrir un día']]) { const b = el('button', { className: k, role: 'radio', 'aria-checked': k === sello }, t); b.onclick = () => { sello = k; for (const o of s.children) o.setAttribute('aria-checked', o === b); }; s.append(b); }
      const c = el('div', { className: 'cal' }, ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => el('b', { 'aria-hidden': 'true' }, d)));
      for (let i = (mes.getDay() + 6) % 7; i--;) c.append(el('span'));
      const last = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
      for (let n = 1; n <= last; n++) {
        const k = `${ym()}-${p2(n)}`, b = el('button', { className: 'dia' + (k === hoy ? ' hoy' : '') });
        const pinta = () => {
          const d = get(k);
          b.replaceChildren(String(n), ...d.s.map((x) => el('span', { className: `b ${x}${d.k.includes(x) ? ' si' : ''}` }, SELLOS[x])));
          if (d.n.trim() || d.x.some((l) => l.t.trim())) b.append(el('span', { className: 'nota' }));
          if (won(k)) b.append(star());
          b.setAttribute('aria-label', [`${n} de ${MESES[mes.getMonth()]}`, ...d.s.map((x) => SELLOS[x]), won(k) ? 'con estrella' : ''].filter(Boolean).join(', '));
        };
        b.onclick = () => {
          if (!sello) { dia = k; return ir('dia'); }
          const d = put(k);
          if (d.s.includes(sello)) { d.s = d.s.filter((x) => x !== sello); d.k = d.k.filter((x) => x !== sello); } else d.s = Object.keys(SELLOS).filter((x) => x === sello || d.s.includes(x));
          save(); pinta();
        };
        pinta(); c.append(b);
      }
      v.append(s, c, acc(btn('Imprimir o guardar en PDF', () => print()), btn('Guardar una copia', copia, true), btn('Abrir una copia', abre, true)));
    },
    dia(v) {
      const f = date(dia), d = put(dia);
      const mueve = (n) => { f.setDate(f.getDate() + n); dia = iso(f); mes = new Date(f.getFullYear(), f.getMonth(), 1); pinta(); };
      v.append(el('h2', {}, (dia === hoy ? 'Hoy, ' : '') + (dia === hoy ? DIAS[f.getDay()] : DIAS[f.getDay()][0].toUpperCase() + DIAS[f.getDay()].slice(1)) + ` ${f.getDate()} de ${MESES[f.getMonth()]}`));
      const g = el('div');
      const gana = () => g.replaceChildren(...(won(dia) ? [el('div', { className: 'gano', role: 'status' }, star(), 'Listo. Este día se ganó su estrella.')] : []));
      const after = () => { save(); gana(); };
      if (!d.s.length) v.append(el('p', { className: 'vacio' }, 'Este día está libre. Agrega algo aquí abajo o márcalo en el mes.'));
      for (const s of d.s) v.append(el('div', { className: `tarea b-${s} ${s}` }, box(d.k.includes(s), SELLOS[s], (e) => { d.k = d.k.includes(s) ? d.k.filter((x) => x !== s) : [...d.k, s]; e.currentTarget.setAttribute('aria-checked', d.k.includes(s)); after(); }), SELLOS[s], kill(`Quitar ${SELLOS[s]}`, () => { d.s = d.s.filter((x) => x !== s); d.k = d.k.filter((x) => x !== s); save(); pinta(); })));
      d.x.forEach((l, i) => v.append(linea(l, 'Escribe qué vas a hacer', `Tarea ${i + 1}`, after, () => { d.x.splice(i, 1); save(); pinta(); })));
      v.append(g, acc(btn('Agregar algo', () => { d.x.push({ t: '', k: false }); save(); pinta(); const q = $('vista').querySelectorAll('.fila input'); q[q.length - 1].focus(); }), btn('Día anterior', () => mueve(-1), true), btn('Día siguiente', () => mueve(1), true)));
      const t = el('textarea', { value: d.n, maxLength: 2000, placeholder: 'Qué salió bien, qué no y qué cambio la próxima.', 'aria-label': 'Notas del día' }); t.oninput = () => { d.n = t.value; save(); };
      v.append(el('h2', {}, 'Notas'), t); gana();
    },
    ideas(v) {
      v.append(el('h2', {}, 'Mis ideas'), el('p', { className: 'p' }, 'Si no sabes cómo empezar, pide un inicio y llena los espacios con lo tuyo.'));
      const add = (t) => { st.i.unshift({ t, f: TIPOS[0], k: false }); save(); pinta(); $('vista').querySelector('.carta textarea').focus(); };
      const a = acc(btn('Dame un inicio', () => add(GANCHOS[hook++ % GANCHOS.length])), btn('Escribir una idea', () => add(''), true)); a.classList.add('arriba'); v.append(a, el('h3', { className: 'sep' }));
      if (!st.i.length) v.append(el('p', { className: 'vacio' }, 'Aquí se guardan tus ideas.'));
      st.i.forEach((x, i) => {
        const t = el('textarea', { value: x.t, maxLength: 2000, rows: 2, placeholder: 'Tu idea', 'aria-label': `Idea ${i + 1}` }); t.oninput = () => { x.t = t.value; save(); };
        const f = el('select', { 'aria-label': 'Cómo la grabo' }, ...TIPOS.map((o) => el('option', { value: o }, o))); f.value = x.f; f.onchange = () => { x.f = f.value; save(); };
        const c = box(x.k, 'Ya la hice', () => { x.k = !x.k; c.setAttribute('aria-checked', x.k); save(); });
        v.append(el('div', { className: 'carta' }, t, el('div', { className: 'pie' }, c, f, kill('Quitar idea', () => { st.i.splice(i, 1); save(); pinta(); }))));
      });
    },
    marcas(v) {
      v.append(el('h2', {}, 'Dónde apliqué'), el('p', { className: 'p' }, 'Anótalo el mismo día, para no perderte cuando te contesten.'));
      const a = acc(btn('Anotar una marca', () => { st.m.unshift({ b: '', f: hoy, s: ESTADOS[0] }); save(); pinta(); $('vista').querySelector('.carta input').focus(); })); a.classList.add('arriba'); v.append(a, el('h3', { className: 'sep' }));
      if (!st.m.length) v.append(el('p', { className: 'vacio' }, 'Todavía no has anotado ninguna. Con diez minutos empiezas.'));
      st.m.forEach((x, i) => {
        const b = el('input', { type: 'text', value: x.b, maxLength: 200, placeholder: 'Marca o campaña', 'aria-label': `Marca ${i + 1}` }); b.oninput = () => { x.b = b.value; save(); };
        const f = el('input', { type: 'date', value: x.f, 'aria-label': 'Fecha' }); f.onchange = () => { x.f = f.value; save(); };
        const s = el('select', { 'aria-label': 'Cómo va' }, ...ESTADOS.map((o) => el('option', { value: o }, o))); s.value = x.s; s.onchange = () => { x.s = s.value; save(); };
        v.append(el('div', { className: 'carta' }, b, el('div', { className: 'pie' }, f, s, kill('Quitar marca', () => { st.m.splice(i, 1); save(); pinta(); }))));
      });
    }
  };
  function copia() {
    const u = URL.createObjectURL(new Blob([JSON.stringify(st)], { type: 'application/json' }));
    el('a', { href: u, download: `mi-planner-${hoy}.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  function abre() {
    const i = el('input', { type: 'file', accept: '.json,application/json' });
    i.onchange = async () => {
      try { const o = JSON.parse(await i.files[0].text()); if (!o || !o.d || !o.g) throw 0; if (!confirm('La copia reemplaza lo que tienes ahora en este planner. ¿La abro?')) return; st = read(o); save(); pinta(); } catch { alert('Ese archivo no es una copia de este planner.'); }
    };
    i.click();
  }
  const TABS = { mes: 'Mes', dia: 'Día', ideas: 'Ideas', marcas: 'Marcas' };
  function pinta() {
    $('mes').textContent = `de ${MESES[mes.getMonth()]}`; $('anio').textContent = mes.getFullYear();
    for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t === tab);
    const v = $('vista'); v.replaceChildren(); V[tab](v); count();
  }
  function ir(t) { tab = t; pinta(); const y = document.querySelector('header').offsetHeight; if (scrollY > y) scrollTo(0, y); }
  $('tabs').setAttribute('role', 'tablist');
  for (const [k, t] of Object.entries(TABS)) { const b = el('button', { role: 'tab' }, t); b.dataset.t = k; b.onclick = () => { if (k === 'dia' && tab !== 'dia') dia = hoy; ir(k); }; $('tabs').append(b); }
  const cambia = (n) => { mes = new Date(mes.getFullYear(), mes.getMonth() + n, 1); if (tab === 'dia') tab = 'mes'; pinta(); };
  $('ant').onclick = () => cambia(-1); $('sig').onclick = () => cambia(1);

  $('pie').append(el('h2', {}, 'Lo hice con Claude'),
    el('p', {}, 'Yo tenía un planner en PDF y solo se podía escribir encima. Le pedí a Claude, una inteligencia artificial, que lo hiciera interactivo: que yo tocara un día y se marcara. No escribí el código.'),
    el('p', {}, 'Si tú también estás empezando, es tuyo. Es gratis y no tienes que registrarte.'),
    el('p', {}, 'Agrégalo a tu pantalla de inicio (Compartir, y luego Agregar a inicio) y guarda una copia de vez en cuando. En iPhone, Safari puede borrar lo guardado si pasas días sin abrirlo.'),
    acc(el('a', { className: 'btn', href: 'https://www.instagram.com/dailincreatesugc/', target: '_blank', rel: 'noopener' }, 'Sígueme en Instagram'), el('a', { className: 'btn o', href: '../' }, 'Mira mi trabajo')),
    el('small', {}, 'Lo que escribes se queda en tu dispositivo: no me llega a mí. No es una colaboración con Claude ni con Anthropic.'));
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  warn(); pinta();
})();
