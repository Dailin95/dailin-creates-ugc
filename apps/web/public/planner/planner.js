/* Planner gratis de Dailin Creates. Todo se guarda en este dispositivo; no se envía nada. */
'use strict';
(() => {
  const KEY = 'planner-creadora-v1';
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const SELLOS = { grabar: 'Grabar', editar: 'Editar', publicar: 'Publicar', aplicar: 'Aplicar' };
  const TEMAS = { rosa: 'Rosa', flor: 'Flores', vino: 'Vino', verde: 'Verde', azul: 'Azul', durazno: 'Durazno' };
  const APPS = [['comida', 'Mis comidas', 'Recetas y lista de compras', 'https://gym.thelaunchera.com/eating/'], ['gym', 'Mis ejercicios', 'Rutinas cortas para empezar', 'https://gym.thelaunchera.com/workout/']];
  const TIPOS = ['Hablando', 'Solo mis manos', 'Mi pantalla', 'Mi voz encima', 'Fotos'];
  const ESTADOS = ['Apliqué', 'Me contestaron', 'Me aceptaron', 'Esta vez no'];
  const GANCHOS = ['Si te pasa ___, esto te sirve para ___', 'Lo que hago antes de ___', 'Probé ___ y esto fue lo que pasó', 'Antes de comprar ___, fíjate en esto', 'Así se ve ___ de cerca', 'Tres cosas que uso para ___', 'No sabía ___ hasta que ___', 'Esto me salió mal al ___', '___ o ___: cuál escoger', 'Lo que no se ve cuando ___'];
  const METAS = ['Publicar dos veces por semana', 'Hacer mi portafolio', 'Aplicar un ratito'];
  const HABITOS = ['Aplicar 10 minutos', 'Escribir una idea', 'Grabar aunque sea una toma', 'Descansar'];
  const DIB = {
    inicio: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', dia: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', habitos: 'm5 13 4 4L19 7', mas: 'M12 5v14M5 12h14',
    ideas: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500c1 1 1 1.500 1 2.500h6c0-1 0-1.500 1-2.500A6 6 0 0 0 12 3z', marcas: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16', copia: 'M12 4v11M8 11l4 4 4-4M5 20h14', abre: 'M12 16V5M8 9l4-4 4 4M5 20h14', pdf: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', comida: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7s1 3 3 3v8', gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', tapa: 'M6 3h12v18H6zM9 3v18M12 8h3'
  };
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k in n && k !== 'role') n[k] = v; else n.setAttribute(k, v); } n.append(...kids); return n; };
  const svg = (d, box = '0 0 24 24', cls = '') => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); p.setAttribute('d', d); s.append(p); return s; };
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const date = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  const str = (v, n = 2000) => (typeof v === 'string' ? v.slice(0, n) : '');
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []).filter((x) => x && typeof x === 'object');
  const okDate = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
  /** Lee lo guardado o una copia: lo que no reconoce, no entra. */
  function read(v) {
    const o = v && typeof v === 'object' ? v : {}, out = { g: {}, d: {}, h: [], i: [], m: [], y: str(o.y, 30), c: Object.keys(TEMAS).includes(o.c) ? o.c : 'rosa' };
    const line = (x) => ({ t: str(x.t, 300), k: x.k === true, z: /^\d\d:\d\d$/.test(x.z) ? x.z : '' });
    for (const [k, l] of Object.entries(o.g || {})) if (/^\d{4}-\d\d$/.test(k)) out.g[k] = arr(l, 3).map(line);
    const seals = (l) => Object.keys(SELLOS).filter((s) => Array.isArray(l) && l.includes(s));
    for (const [k, x] of Object.entries(o.d || {})) if (okDate(k) && x && typeof x === 'object') { const s = seals(x.s); out.d[k] = { s, k: seals(x.k).filter((z) => s.includes(z)), x: arr(x.x, 40).map(line), n: str(x.n), f: str(x.f, 120) }; }
    out.h = arr(o.h, 8).map((x) => ({ t: str(x.t, 80), d: (Array.isArray(x.d) ? x.d : []).filter((z) => typeof z === 'string' && okDate(z)).slice(-800) }));
    out.i = arr(o.i, 500).map((x) => ({ t: str(x.t), f: TIPOS.includes(x.f) ? x.f : TIPOS[0], k: x.k === true }));
    out.m = arr(o.m, 500).map((x) => ({ b: str(x.b, 200), f: okDate(str(x.f)), s: ESTADOS.includes(x.s) ? x.s : ESTADOS[0] }));
    return out;
  }
  let st = read(null), saves = true;
  try { st = read(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { saves = false; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { if (saves) { saves = false; warn(); } } };

  const now = new Date(), hoy = iso(now);
  // Desde el 25 se abre el mes que viene: es cuando una se sienta a planear.
  let mes = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 25 ? 1 : 0), 1);
  let tab = 'inicio', sello = 'grabar', dia = hoy, hook = 0, timer = 0;
  const ym = () => iso(mes).slice(0, 7);
  const get = (k) => st.d[k] || { s: [], k: [], x: [], n: '', f: '' };
  const put = (k) => (st.d[k] = get(k));
  const cuenta = (k) => { const d = get(k), x = d.x.filter((l) => l.t.trim()); return [d.k.length + x.filter((l) => l.k).length, d.s.length + x.length]; };
  const won = (k) => { const [a, b] = cuenta(k); return b > 0 && a === b; };
  const semana = (k) => { const a = date(k); a.setDate(a.getDate() - (a.getDay() + 6) % 7); return Array.from({ length: 7 }, (_, i) => { const d = new Date(a); d.setDate(a.getDate() + i); return iso(d); }); };
  const habitos = () => { while (st.h.length < 4) st.h.push({ t: '', d: [] }); return st.h; };

  function warn() {
    const a = $('aviso');
    if (!saves) a.textContent = 'Este navegador no deja guardar. Abre el planner en Safari o Chrome para no perder lo que escribes.';
    else if (/Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent)) a.textContent = 'Antes de llenarlo: toca los tres puntos y ábrelo en Safari o Chrome. Lo que escribas aquí adentro no pasa a tu navegador.';
    a.hidden = !a.textContent;
  }
  function di(t) { const n = $('nota'); n.textContent = t; n.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => n.classList.remove('on'), 2200); }
  function petalos() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    for (let i = 0; i < 18; i++) { const p = el('i', { className: 'petalo' }); p.style.left = `${Math.random() * 100}%`; p.style.setProperty('--dx', `${Math.random() * 160 - 80}px`); p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`); p.style.animationDelay = `${Math.random() * .7}s`; p.style.opacity = .55 + Math.random() * .4; p.onanimationend = () => p.remove(); document.body.append(p); }
  }
  const lista = () => { di('Día completo. Bien hecho.'); petalos(); };
  const box = (on, name, fn) => { const b = el('button', { className: 'ok', role: 'checkbox', 'aria-checked': on, 'aria-label': name }); b.onclick = () => fn(b); return b; };
  const kill = (name, fn) => { const b = el('button', { className: 'x', 'aria-label': name }, '×'); b.onclick = fn; return b; };
  const btn = (t, fn, o) => { const b = el('button', { className: o ? 'btn o' : 'btn' }, t); b.onclick = fn; return b; };
  const acc = (...k) => el('div', { className: 'acc' }, ...k);
  const dos = (...k) => el('div', { className: 'acc dos' }, ...k);
  const barra = (a, b) => { const i = el('i'); i.style.width = `${b ? Math.round(a / b * 100) : 0}%`; return el('div', { className: 'barra' }, i); };
  function linea(l, ph, name, after, quit, hora) {
    const i = el('input', { type: 'text', value: l.t, placeholder: ph, maxLength: 300, 'aria-label': name });
    i.oninput = () => { l.t = i.value; after(); };
    const f = el('div', { className: 'fila' + (l.k ? ' si' : '') });
    const c = box(l.k, `Listo: ${name}`, () => { l.k = !l.k; c.setAttribute('aria-checked', l.k); f.classList.toggle('si', l.k); after(); });
    f.append(c, i);
    if (hora) { const h = el('input', { type: 'time', value: l.z || '', 'aria-label': `Hora de ${name}` }); h.onchange = () => { l.z = h.value; after(); }; f.append(h); }
    if (quit) f.append(kill(`Quitar ${name}`, quit));
    return f;
  }
  const hoja = (v, ceja, t) => v.append(el('p', { className: 'ceja' }, ceja), el('h1', {}, t));
  const enlaces = () => APPS.map(([i, t, n, u]) => el('a', { href: u, target: '_blank', rel: 'noopener' }, svg(DIB[i]), el('span', {}, t), el('small', {}, `${n}. Se entra con tu correo.`)));
  const aro = (a, b) => { const L = 2 * Math.PI * 33, q = 'M37 4a33 33 0 1 1 0 66a33 33 0 1 1 0-66', s = svg(q, '0 0 74 74'), o = s.firstChild.cloneNode(); o.setAttribute('stroke-dasharray', L); o.setAttribute('stroke-dashoffset', L * (1 - (b ? a / b : 0))); s.append(o); return el('div', { className: 'aro' }, s, b ? `${a}/${b}` : String(now.getDate())); };

  const V = {
    inicio(v) {
      hoja(v, `Hoy es ${DIAS[now.getDay()].toLowerCase()} ${now.getDate()} de ${MESES[now.getMonth()]}`, `${cap(MESES[mes.getMonth()])} ${mes.getFullYear()}`);
      const arriba = el('section', { className: 'hoyes', 'aria-label': 'Hoy' });
      const pintaHoy = () => {
        const d = get(hoy), [a, b] = cuenta(hoy), t = el('div', { className: 'tareas' });
        const toca = (n, on, c, fn) => { const q = el('button', { className: c, role: 'checkbox', 'aria-checked': on }, el('span', {}, n)); q.onclick = () => { const ya = won(hoy); fn(); save(); if (won(hoy) && !ya) lista(); pintaHoy(); vista(); }; t.append(q); };
        for (const s of d.s) toca(SELLOS[s], d.k.includes(s), s, () => { d.k = d.k.includes(s) ? d.k.filter((x) => x !== s) : [...d.k, s]; });
        for (const l of d.x.filter((x) => x.t.trim()).slice(0, 4)) toca(l.t, l.k, '', () => { l.k = !l.k; });
        const ver = el('button', { className: 'ver' }, b ? 'Abrir mi día' : 'Planear mi día'); ver.onclick = () => { dia = hoy; ir('dia'); }; t.append(ver);
        arriba.replaceChildren(aro(a, b), el('h2', {}, d.f.trim() || (st.y.trim() ? `Hola, ${st.y.trim()}` : 'Tu día')), el('p', { className: 'p' }, !b ? 'Hoy está libre. ¿Qué te gustaría hacer?' : a === b ? 'Terminaste todo lo de hoy.' : `Te ${b - a === 1 ? 'falta una cosa' : `faltan ${b - a} cosas`}.`), t);
      };
      const s = el('div', { className: 'sellos', role: 'radiogroup', 'aria-label': 'Qué vas a marcar' });
      for (const [k, t] of [...Object.entries(SELLOS), ['', 'Abrir un día']]) { const b = el('button', { className: k, role: 'radio', 'aria-checked': k === sello }, t); b.dataset.s = k; b.onclick = () => { sello = k; for (const o of s.children) o.setAttribute('aria-checked', o === b); }; s.append(b); }
      const c = el('div', { className: 'cal' }, ...['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => el('b', { 'aria-hidden': 'true' }, d)));
      const antes = (mes.getDay() + 6) % 7, last = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate(), pasa = new Date(mes.getFullYear(), mes.getMonth(), 0).getDate();
      const fuera = (n) => el('span', { className: 'dia fuera', 'aria-hidden': 'true' }, String(n));
      for (let i = antes; i--;) c.append(fuera(pasa - i));
      const extra = el('div');
      for (let n = 1; n <= last; n++) {
        const k = `${ym()}-${p2(n)}`, b = el('button');
        const dib = () => {
          const d = get(k); b.className = 'dia' + (k === hoy ? ' hoy' : '') + (won(k) ? ' win' : '');
          b.replaceChildren(String(n), ...d.s.map((x) => el('span', { className: `b ${x}${d.k.includes(x) ? ' si' : ''}` }, SELLOS[x])));
          b.setAttribute('aria-label', [`${n} de ${MESES[mes.getMonth()]}`, ...d.s.map((x) => SELLOS[x]), won(k) ? 'completo' : ''].filter(Boolean).join(', '));
        };
        b.onclick = () => {
          if (!sello) { dia = k; return ir('dia'); }
          const d = put(k);
          if (d.s.includes(sello)) { d.s = d.s.filter((x) => x !== sello); d.k = d.k.filter((x) => x !== sello); } else d.s = Object.keys(SELLOS).filter((x) => x === sello || d.s.includes(x));
          save(); dib(); vista(); if (k === hoy) pintaHoy();
        };
        dib(); c.append(b);
      }
      for (let n = 1; (antes + last + n - 1) % 7; n++) c.append(fuera(n));
      function vista() {
        const [a, b] = cuenta(hoy), w = semana(hoy), H = habitos().filter((h) => h.t.trim()), hechos = H.reduce((q, h) => q + w.filter((x) => h.d.includes(x)).length, 0);
        const dd = Object.keys(st.d).filter((k) => k.startsWith(ym()) && cuenta(k)[1]), g = dd.filter(won).length;
        const t = (i, n, x, to) => { const q = el('button', {}, svg(DIB[i]), el('span', {}, n), el('em', {}, x)); q.onclick = () => { if (to === 'dia') dia = hoy; ir(to); }; return q; };
        extra.replaceChildren(el('div', { className: 'vista' }, t('habitos', 'Hábitos', H.length ? `${hechos} de ${H.length * 7}` : 'Escoge uno', 'habitos'), t('ideas', 'Ideas', String(st.i.length), 'ideas'), t('marcas', 'Marcas', String(st.m.length), 'marcas'), t('dia', 'Días planeados', String(dd.length), 'dia')),
          el('div', { className: 'gana' }, el('div', {}, 'Pequeñas victorias', el('span', { id: 'victorias' }, `${g} de ${dd.length}`)), barra(g, dd.length), el('span', { className: 'p' }, 'Cada día que completas se gana su flor.')), el('h2', {}, 'También para ti'), el('div', { className: 'vista par' }, ...enlaces()));
      }
      const g = (st.g[ym()] ||= []); while (g.length < 3) g.push({ t: '', k: false, z: '' });
      pintaHoy(); v.append(arriba, el('p', { className: 'p' }, 'Escoge qué vas a hacer y toca los días.'), s, c, el('h2', {}, 'Tres cosas este mes'), ...g.map((l, i) => linea(l, METAS[i], `Meta ${i + 1}`, save)), el('h2', { className: 'noimp' }, 'De un vistazo'), extra);
      extra.className = 'noimp'; vista();
    },
    dia(v) {
      const f = date(dia), d = put(dia);
      hoja(v, dia === hoy ? 'Hoy' : 'Mi día', `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`);
      const va = (k) => { dia = k; const n = date(k); mes = new Date(n.getFullYear(), n.getMonth(), 1); pinta(); };
      const w = el('div', { className: 'semana' }); for (const k of semana(dia)) { const n = date(k), b = el('button', { 'aria-label': `${DIAS[n.getDay()]} ${n.getDate()}`, 'aria-current': k === dia }, DIAS[n.getDay()].slice(0, 3), el('strong', {}, String(n.getDate()))); b.onclick = () => va(k); w.append(b); }
      const mueve = (n) => { const x = date(dia); x.setDate(x.getDate() + n); va(iso(x)); };
      const fi = el('input', { id: 'foco', type: 'text', value: d.f, maxLength: 120, placeholder: 'Una sola cosa' }); fi.oninput = () => { d.f = fi.value; save(); };
      const foco = el('div', { className: 'foco' }, el('label', { htmlFor: 'foco' }, 'Lo más importante'), fi);
      v.append(w, dos(btn('Semana anterior', () => mueve(-7), true), btn('Semana siguiente', () => mueve(7), true)), foco, el('h2', {}, 'Mi agenda'));
      let ya = won(dia); const after = () => { save(); const g = won(dia); if (g && !ya) lista(); ya = g; };
      if (!d.s.length && !d.x.length) v.append(el('p', { className: 'vacio' }, 'Este día está libre.'));
      for (const s of d.s) { const r = el('div', { className: `fila ${s}${d.k.includes(s) ? ' si' : ''}` }); r.append(box(d.k.includes(s), SELLOS[s], (b) => { d.k = d.k.includes(s) ? d.k.filter((x) => x !== s) : [...d.k, s]; b.setAttribute('aria-checked', d.k.includes(s)); r.classList.toggle('si', d.k.includes(s)); after(); }), el('span', {}, SELLOS[s]), kill(`Quitar ${SELLOS[s]}`, () => { d.s = d.s.filter((x) => x !== s); d.k = d.k.filter((x) => x !== s); save(); pinta(); })); v.append(r); }
      d.x.forEach((l, i) => v.append(linea(l, '¿Qué vas a hacer?', `Tarea ${i + 1}`, after, () => { d.x.splice(i, 1); save(); pinta(); }, true)));
      v.append(acc(btn('Agregar', () => { d.x.push({ t: '', k: false, z: '' }); save(); pinta(); const q = $('vista').querySelectorAll('.fila input[type=text]'); q[q.length - 1].focus(); })));
      const t = el('textarea', { className: 'rayas', value: d.n, maxLength: 2000, placeholder: 'Qué salió bien, qué no y qué cambio la próxima.', 'aria-label': 'Notas del día' }); const alto = () => { t.style.height = 'auto'; t.style.height = `${Math.max(216, t.scrollHeight)}px`; }; t.oninput = () => { d.n = t.value; save(); alto(); };
      v.append(el('h2', {}, 'Notas y reflexiones'), t); alto();
    },
    habitos(v) {
      const w = semana(dia), a = date(w[0]), z = date(w[6]);
      hoja(v, `Del ${a.getDate()} de ${MESES[a.getMonth()]} al ${z.getDate()} de ${MESES[z.getMonth()]}`, 'Hábitos');
      const tot = el('div', { className: 'gana' }), H = habitos();
      const suma = () => { const l = H.filter((h) => h.t.trim()), n = l.reduce((q, h) => q + w.filter((x) => h.d.includes(x)).length, 0); tot.replaceChildren(el('div', {}, 'Esta semana', el('span', {}, `${n} de ${l.length * 7}`)), barra(n, l.length * 7)); };
      const mueve = (n) => { const x = date(dia); x.setDate(x.getDate() + n); dia = iso(x); pinta(); };
      v.append(tot, dos(btn('Semana anterior', () => mueve(-7), true), btn('Semana siguiente', () => mueve(7), true)));
      v.append(el('p', { className: 'p' }, 'Cada día que marcas abre un pétalo.'));
      H.forEach((h, i) => {
        const n = el('input', { type: 'text', value: h.t, placeholder: HABITOS[i] || 'Otro hábito', maxLength: 80, 'aria-label': `Hábito ${i + 1}` }); n.oninput = () => { h.t = n.value; save(); suma(); };
        const NS = 'http://www.w3.org/2000/svg', flor = document.createElementNS(NS, 'svg'), dias = el('div'), f = el('div', { className: 'hab' }, n, flor, dias);
        flor.setAttribute('viewBox', '0 0 100 100'); flor.setAttribute('aria-hidden', 'true');
        const pe = w.map((_, q) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M50 50C34 34 36 6 50 5s16 29 0 45z'); p.setAttribute('transform', `rotate(${q * 360 / 7} 50 50)`); flor.append(p); return p; });
        const ce = document.createElementNS(NS, 'circle'); ce.setAttribute('cx', 50); ce.setAttribute('cy', 50); ce.setAttribute('r', 9); ce.setAttribute('class', 'ce'); flor.append(ce);
        const abre = () => { const c = w.filter((k) => h.d.includes(k)).length; pe.forEach((p, q) => p.setAttribute('class', q < c ? 'pe on' : 'pe')); f.classList.toggle('todo', c === 7); return c; };
        for (const k of w) { const x = date(k), b = el('button', { className: 'q', role: 'checkbox', 'aria-checked': h.d.includes(k), 'aria-label': `Hábito ${i + 1}, ${DIAS[x.getDay()]} ${x.getDate()}` }, DIAS[x.getDay()].slice(0, 3)); b.onclick = () => { if (!h.t.trim()) { h.t = HABITOS[i] || 'Mi hábito'; n.value = h.t; } const on = !h.d.includes(k); h.d = on ? [...h.d, k] : h.d.filter((q) => q !== k); b.setAttribute('aria-checked', on); save(); suma(); if (abre() === 7 && on) { di('Semana completa. Tu flor se abrió.'); petalos(); } }; dias.append(b); }
        abre();
        v.append(f);
      });
      if (H.length < 8) v.append(btn('Agregar un hábito', () => { H.push({ t: '', d: [] }); save(); pinta(); }, true));
      suma();
    },
    mas(v) {
      hoja(v, 'Todo lo demás', 'Más');
      const t = (i, n, x, to) => { const q = el('button', {}, svg(DIB[i]), el('span', {}, n), el('small', {}, x)); q.onclick = () => ir(to); return q; };
      v.append(el('div', { className: 'vista' }, t('ideas', 'Mis ideas', 'Lo que quieres grabar', 'ideas'), t('marcas', 'Dónde apliqué', 'Tus marcas y cómo van', 'marcas'), ...enlaces()));
      const l = el('div', { className: 'lista' }); const f = (i, n, fn) => { const b = el('button', {}, svg(DIB[i]), n); b.onclick = fn; l.append(b); };
      f('tapa', 'Cambiar mi portada', () => $('cerrar').click()); f('pdf', 'Imprimir o guardar en PDF', () => { ir('inicio'); print(); }); f('copia', 'Guardar una copia', copia); f('abre', 'Abrir una copia', abre);
      v.append(el('h2', {}, 'Mi planner'), l, el('p', { className: 'p' }), el('p', { className: 'p' }, 'Lo que escribes se queda en tu dispositivo. Agrégalo a tu pantalla de inicio (Compartir, y luego Agregar a inicio) y guarda una copia de vez en cuando: en iPhone, Safari puede borrar lo guardado si pasas días sin abrirlo.'),
        el('p', { className: 'firma' }, 'Un regalo de ', el('a', { href: '../' }, 'Dailin Creates'), ' · ', el('a', { href: 'https://www.instagram.com/dailincreatesugc/', target: '_blank', rel: 'noopener' }, '@dailincreatesugc')));
    },
    ideas(v) {
      hoja(v, 'Para grabar', 'Mis ideas');
      const add = (t) => { st.i.unshift({ t, f: TIPOS[0], k: false }); save(); pinta(); $('vista').querySelector('.carta textarea').focus(); };
      v.append(el('p', { className: 'p' }, 'Si no sabes cómo empezar, pide un inicio y llena los espacios con lo tuyo.'), acc(btn('Dame un inicio', () => add(GANCHOS[hook++ % GANCHOS.length])), btn('Escribir una', () => add(''), true)));
      if (!st.i.length) v.append(el('p', { className: 'vacio' }, 'Un espacio para lo que se te ocurra.'));
      st.i.forEach((x, i) => {
        const t = el('textarea', { value: x.t, maxLength: 2000, rows: 2, placeholder: 'Tu idea', 'aria-label': `Idea ${i + 1}` }); t.oninput = () => { x.t = t.value; save(); };
        const f = el('select', { 'aria-label': 'Cómo la grabo' }, ...TIPOS.map((o) => el('option', { value: o }, o))); f.value = x.f; f.onchange = () => { x.f = f.value; save(); };
        v.append(el('div', { className: 'carta' }, t, el('div', { className: 'pie' }, box(x.k, 'Ya la hice', (b) => { x.k = !x.k; b.setAttribute('aria-checked', x.k); save(); }), f, kill('Quitar idea', () => { st.i.splice(i, 1); save(); pinta(); }))));
      });
    },
    marcas(v) {
      hoja(v, 'Mis marcas', 'Dónde apliqué');
      v.append(el('p', { className: 'p' }, 'Anótalo el mismo día, para no perderte cuando te contesten.'), acc(btn('Anotar una marca', () => { st.m.unshift({ b: '', f: hoy, s: ESTADOS[0] }); save(); pinta(); $('vista').querySelector('.carta input').focus(); })));
      if (!st.m.length) v.append(el('p', { className: 'vacio' }, 'Con diez minutos empiezas.'));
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
      try { const o = JSON.parse(await i.files[0].text()); if (!o || !o.d || !o.g) throw 0; if (!confirm('La copia reemplaza lo que tienes ahora en este planner. ¿La abro?')) return; st = read(o); save(); tema(); ir('inicio'); di('Copia abierta'); } catch { alert('Ese archivo no es una copia de este planner.'); }
    };
    i.click();
  }
  const MENU = { inicio: 'Inicio', dia: 'Mi día', habitos: 'Hábitos', mas: 'Más' };
  function pinta() {
    $('marca').textContent = st.y.trim() ? `El planner de ${st.y.trim()}` : 'Mi planner';
    for (const b of $('menu').children) b.setAttribute('aria-current', b.dataset.t === (MENU[tab] ? tab : 'mas'));
    [...$('meses').children].forEach((b, i) => b.setAttribute('aria-current', i === mes.getMonth()));
    const m = $('meses'), b = m.children[mes.getMonth()]; if (m.scrollWidth > m.clientWidth) m.scrollLeft = b.offsetLeft - m.offsetLeft - 60;
    const v = $('vista'); v.replaceChildren(); V[tab](v);
  }
  const ORDEN = ['inicio', 'dia', 'habitos', 'mas', 'ideas', 'marcas'];
  function pasa(atras) { const v = $('vista'); v.classList.remove('pasa', 'vuelve'); void v.offsetWidth; v.classList.add(atras ? 'vuelve' : 'pasa'); }
  function ir(t, atras = ORDEN.indexOf(t) < ORDEN.indexOf(tab)) { tab = t; pinta(); pasa(atras); scrollTo(0, 0); }
  function nombre() { const y = st.y.trim(); $('tapanom').textContent = $('primnom').textContent = y; $('forronom').textContent = y || 'mí'; $('saludo').textContent = y ? `Hola, ${y}` : 'Tu mes empieza aquí'; }
  for (const a of document.querySelectorAll('.aros')) for (let i = 0; i < 11; i++) a.append(el('b'));
  $('cerrar').append(svg(DIB.tapa));
  function tema() {
    document.documentElement.dataset.tema = st.c; $('tapaimg').src = `t/${st.c}.webp`; $('nombre').value = st.y; $('tapaanio').textContent = $('primanio').textContent = mes.getFullYear(); $('primmes').textContent = cap(MESES[mes.getMonth()]); $('primhoy').textContent = `Hoy es ${DIAS[now.getDay()].toLowerCase()} ${now.getDate()}`; nombre();
    for (const b of $('temas').children) b.setAttribute('aria-checked', b.dataset.c === st.c);
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--f').trim();
  }
  for (const [k, t] of Object.entries(TEMAS)) { const b = el('button', { role: 'radio', 'aria-label': `Portada ${t.toLowerCase()}` }, el('img', { src: `t/${k}.webp`, alt: '' })); b.dataset.c = k; b.onclick = () => { st.c = k; save(); tema(); }; $('temas').append(b); }
  for (const [k, t] of Object.entries(MENU)) { const b = el('button', {}, svg(DIB[k]), t); b.dataset.t = k; b.onclick = () => { if (k !== tab) dia = hoy; ir(k); }; $('menu').append(b); }
  MESES.forEach((n, i) => { const b = el('button', { 'aria-label': cap(n) }, n.slice(0, 3).toUpperCase()); b.onclick = () => { const a = i < mes.getMonth(); mes = new Date(mes.getFullYear(), i, 1); ir('inicio', a); }; $('meses').append(b); });
  $('nombre').oninput = () => { st.y = $('nombre').value; nombre(); save(); };
  $('color').onclick = () => { const l = Object.keys(TEMAS); st.c = l[(l.indexOf(st.c) + 1) % l.length]; save(); tema(); };
  $('idea').onsubmit = (e) => { e.preventDefault(); const i = $('ideain'), t = i.value.trim(); if (!t) return; st.i.unshift({ t, f: TIPOS[0], k: false }); save(); i.value = ''; i.blur(); di('Guardada en Mis ideas'); if (tab === 'inicio' || tab === 'ideas') pinta(); };
  function abrir(ya) {
    const listo = () => { $('tapa').hidden = true; $('tapa').classList.remove('abre'); $('dentro').hidden = $('menu').hidden = false; pinta(); scrollTo(0, 0); };
    try { sessionStorage.setItem(KEY, '1'); } catch { /* sin memoria, se abre igual */ }
    if (ya || matchMedia('(prefers-reduced-motion:reduce)').matches) return listo();
    $('tapa').classList.add('abre'); setTimeout(listo, 1650);
  }
  $('libro').onclick = $('abrir').onclick = () => abrir();
  $('cerrar').onclick = () => { try { sessionStorage.removeItem(KEY); } catch { /* nada */ } $('dentro').hidden = $('menu').hidden = true; $('tapa').hidden = false; $('tapa').classList.remove('abre'); tema(); scrollTo(0, 0); };
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  warn(); tema(); let vio = false; try { vio = sessionStorage.getItem(KEY) === '1'; } catch { /* nada */ } if (vio) abrir(true);
})();
