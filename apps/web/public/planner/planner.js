/* Planner gratis de Dailin Creates. Se guarda en este dispositivo y, con tu correo, en tu acceso (acceso.js). */
'use strict';
(() => {
  const KEY = 'planner-creadora-v1';
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const SELLOS = { grabar: 'Grabar', editar: 'Editar', publicar: 'Publicar', aplicar: 'Aplicar' };
  const TEMAS = { rosa: 'Rosa', flor: 'Flores', vino: 'Vino', verde: 'Verde', azul: 'Azul', durazno: 'Durazno' };
  const { recetas: RECETAS, rutinas: RUTINAS } = window.PLANNER;
  const COMIDAS = { d: 'Desayuno', a: 'Almuerzo', c: 'Cena', s: 'Merienda' };
  const receta = (id) => RECETAS.find((r) => r.id === id), rutina = (id) => RUTINAS.find((r) => r.id === id);
  const TIPOS = ['Hablando', 'Solo mis manos', 'Mi pantalla', 'Mi voz encima', 'Fotos'];
  const ESTADOS = ['Apliqué', 'Me contestaron', 'Me aceptaron', 'Esta vez no'];
  const GANCHOS = ['Si te pasa ___, esto te sirve para ___', 'Lo que hago antes de ___', 'Probé ___ y esto fue lo que pasó', 'Antes de comprar ___, fíjate en esto', 'Así se ve ___ de cerca', 'Tres cosas que uso para ___', 'No sabía ___ hasta que ___', 'Esto me salió mal al ___', '___ o ___: cuál escoger', 'Lo que no se ve cuando ___'];
  const METAS = ['Publicar dos veces por semana', 'Hacer mi portafolio', 'Aplicar un ratito'];
  const HABITOS = ['Aplicar 10 minutos', 'Escribir una idea', 'Grabar aunque sea una toma', 'Descansar'];
  const DIB = {
    inicio: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', dia: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', habitos: 'm5 13 4 4L19 7', mas: 'M12 5v14M5 12h14',
    ideas: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500c1 1 1 1.500 1 2.500h6c0-1 0-1.500 1-2.500A6 6 0 0 0 12 3z', marcas: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16', copia: 'M12 4v11M8 11l4 4 4-4M5 20h14', abre: 'M12 16V5M8 9l4-4 4 4M5 20h14', comida: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7s1 3 3 3v8', gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', tapa: 'M6 3h12v18H6zM9 3v18M12 8h3', centro: 'm12 3 9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5', tazon: 'M3 11h18a9 9 0 0 1-6 8v2H9v-2a9 9 0 0 1-6-8zM14 7l4-5M10 7l2-4', nota: 'M20 11v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9M7 9h6M7 13h4M12 15l1-4 7-7 3 3-7 7z', meta: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M17 4v3h3', color: 'M12 3a9 9 0 0 0 0 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7.500 12h.01M10 8h.01M15 8h.01', antes: 'm15 5-7 7 7 7', luego: 'm9 5 7 7-7 7'
  };
  /* Stickers (s/): los que la persona pega en sus días y los que adornan el planner. */
  const STICKERS = {
    Bonitos: { lazo: 'Lazo', lazolila: 'Lazo lila', flor: 'Flor', florblanca: 'Flor blanca', tulipan: 'Tulipán', hortensia: 'Hortensia', ramo: 'Ramo', loto: 'Loto', brillitos: 'Brillitos', corazon: 'Corazón', corazones: 'Corazones', cuadritos: 'Corazón con lazo', sol: 'Sol', luna: 'Luna', rama: 'Rama', regadera: 'Regadera', planta: 'Planta', suculenta: 'Suculenta' },
    Contenido: { camara: 'Cámara', tripode: 'Celular con trípode', microfono: 'Micrófono', paquete: 'Paquete', carta: 'Carta', lista: 'Lista', tablero: 'Tablero', robot: 'Robot', serum: 'Serum', perfume: 'Perfume', maquillaje: 'Maquillaje', laptop: 'Laptop', camaralila: 'Cámara lila', paleta: 'Paleta', lapiz: 'Lápiz', calendario: 'Calendario' },
    Frases: { victorias: 'Pequeñas victorias', tomanota: 'Toma nota', teleo: 'Te leo', shootday: 'Shoot day', edit: 'Edit', deadline: 'Deadline', prioridad: 'Top priority', metime: 'Me time', reset: 'Reset day', joys: 'Little joys', selfcare: 'Self care', descanso: 'Rest day' },
    Avatares: { avsaluda: 'Saludando', avcafe: 'Con su café', avlaptop: 'Con laptop', avcelular: 'Con el celular', avfoto: 'Con su cámara', avestudio: 'Fotógrafa', avlibreta: 'Escribiendo', avtablet: 'Con la tablet', avenvios: 'Con paquetes', avpodcast: 'Podcast', avmusica: 'Con música', avlectora: 'Con un libro', avplanta: 'Con su planta', avmercado: 'Del mercado', avbolso: 'Lista para salir', avsilla: 'En su silla', avperrita: 'Con su perrito', avte: 'Con su té' },
    Cuidarme: { cafe: 'Café', latte: 'Latte', te: 'Té', macaron: 'Macaron', limon: 'Agua con limón', agua: 'Agua', pesas: 'Pesas', mat: 'Mat', yoga: 'Yoga', audifonos: 'Audífonos', vela: 'Vela', manta: 'Manta', libros: 'Libros', libro: 'Libro', hamaca: 'Hamaca', montanas: 'Montañas' },
    Metas: { meta: 'Meta', idea: 'Idea', trofeo: 'Trofeo', escalera: 'Escalera', crecer: 'Crecer', reloj: 'Reloj de arena', alcancia: 'Alcancía', monedas: 'Monedas', billetera: 'Billetera', hecho: 'Hecho' }
  };
  const NOMBRES = Object.assign({}, ...Object.values(STICKERS)), TOPE = 8;
  const DE_SELLO = { grabar: 'camara', editar: 'laptop', publicar: 'tripode', aplicar: 'carta' };
  const DE_TEMA = { rosa: ['lazo', 'flor', 'brillitos'], flor: ['tulipan', 'macaron', 'corazones'], vino: ['perfume', 'cuadritos', 'serum'], verde: ['planta', 'te', 'rama'], azul: ['hortensia', 'lazolila', 'camaralila'], durazno: ['cafe', 'sol', 'vela'] };
  /** Broche y marcapáginas: cada quien escoge; sin escoger, van con la portada. */
  const BROCHES = { flores: 'Flores', hebilla: 'Hebilla', salvia: 'Salvia', azul: 'Azul', cuero: 'Cuero' }, MARCAS = { corazon: 'Corazón', flor: 'Flor', vino: 'Vino', salvia: 'Salvia', marfil: 'Marfil' };
  /** Sus 20 portadas: nombre, colores de adentro, broche y marcapáginas que le van. */
  const PORTADAS = {
    coquette: ['Coquette', 'rosa', 'flores', 'corazon'], cerezas: ['Cerezas', 'vino', 'cuero', 'vino'], matcha: ['Matcha', 'verde', 'salvia', 'salvia'], cuero: ['Cuero elegante', 'durazno', 'cuero', 'marfil'], domingo: ['Domingo azul', 'azul', 'azul', 'marfil'],
    leopardo: ['Leopardo rosa', 'flor', 'cuero', 'flor'], atardecer: ['Atardecer', 'durazno', 'cuero', 'marfil'], silvestre: ['Flores silvestres', 'rosa', 'flores', 'salvia'], cafe: ['Café parisino', 'durazno', 'cuero', 'marfil'], mar: ['Brisa de mar', 'azul', 'azul', 'marfil'],
    luna: ['Luna y estrellas', 'azul', 'cuero', 'marfil'], fresas: ['Fresas con leche', 'rosa', 'hebilla', 'corazon'], biblioteca: ['Biblioteca', 'verde', 'cuero', 'marfil'], petalos: ['Pétalos', 'flor', 'hebilla', 'flor'], lavanda: ['Lavanda', 'rosa', 'flores', 'corazon'],
    minimal: ['Minimal', 'durazno', 'cuero', 'marfil'], marmol: ['Mármol rosa', 'rosa', 'hebilla', 'flor'], retro: ['Margaritas retro', 'verde', 'salvia', 'marfil'], collage: ['Collage', 'rosa', 'flores', 'flor'], calma: ['Domingo de calma', 'durazno', 'cuero', 'salvia']
  };
  const DE_BROCHE = { rosa: 'flores', flor: 'hebilla', vino: 'cuero', verde: 'salvia', azul: 'azul', durazno: 'cuero' }, DE_MARCA = { rosa: 'corazon', flor: 'flor', vino: 'vino', verde: 'salvia', azul: 'marfil', durazno: 'marfil' };
  const DE_HOJA = { dia: ['calendario', 'cafe', 'brillitos'], habitos: ['regadera', 'agua', 'loto'], mas: ['lazo', 'libros', 'brillitos'], comidas: ['limon', 'macaron', 'cafe'], ejercicios: ['pesas', 'mat', 'agua'], ideas: ['idea', 'lapiz', 'brillitos'], marcas: ['carta', 'paquete', 'corazon'], centro: ['tablero', 'camara', 'brillitos'] };
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k in n && k !== 'role') n[k] = v; else n.setAttribute(k, v); } n.append(...kids); return n; };
  const svg = (d, box = '0 0 24 24', cls = '') => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); p.setAttribute('d', d); s.append(p); return s; };
  const pega = (n, cls = '') => el('img', { className: `st ${cls}`, src: `s/${n}.webp`, alt: '', draggable: false });
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const date = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  const str = (v, n = 2000) => (typeof v === 'string' ? v.slice(0, n) : '');
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []).filter((x) => x && typeof x === 'object');
  const okDate = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : '');
  /** Lee lo guardado o una copia: lo que no reconoce, no entra. */
  function read(v) {
    const o = v && typeof v === 'object' ? v : {}, out = { g: {}, d: {}, h: [], i: [], m: [], c: {}, r: {}, p: {}, b: [], y: str(o.y, 30), z: Object.keys(TEMAS).includes(o.z) ? o.z : 'rosa', u: Object.hasOwn(PORTADAS, o.u) ? o.u : v ? '' : 'coquette', q: Object.keys(BROCHES).includes(o.q) ? o.q : '', l: Object.keys(MARCAS).includes(o.l) ? o.l : '' };
    const line = (x) => ({ t: str(x.t, 300), k: x.k === true, z: /^\d\d:\d\d$/.test(x.z) ? x.z : '' });
    for (const [k, l] of Object.entries(o.g || {})) if (/^\d{4}-\d\d$/.test(k)) out.g[k] = arr(l, 3).map(line);
    const seals = (l) => Object.keys(SELLOS).filter((s) => Array.isArray(l) && l.includes(s));
    for (const [k, x] of Object.entries(o.d || {})) if (okDate(k) && x && typeof x === 'object') { const s = seals(x.s); out.d[k] = { s, k: seals(x.k).filter((z) => s.includes(z)), x: arr(x.x, 40).map(line), n: str(x.n), f: str(x.f, 120) }; }
    out.h = arr(o.h, 8).map((x) => ({ t: str(x.t, 80), d: (Array.isArray(x.d) ? x.d : []).filter((z) => typeof z === 'string' && okDate(z)).slice(-800) }));
    for (const [k, x] of Object.entries(o.c || {})) if (okDate(k) && x && typeof x === 'object') { const q = {}; for (const m of Object.keys(COMIDAS)) if (receta(x[m])) q[m] = x[m]; out.c[k] = q; }
    for (const [k, x] of Object.entries(o.r || {})) if (okDate(k) && Array.isArray(x)) out.r[k] = x.filter((q) => rutina(q)).slice(0, 15);
    for (const [k, x] of Object.entries(o.p || {})) if (okDate(k) && Array.isArray(x)) { const q = [...new Set(x)].filter((n) => typeof n === 'string' && Object.hasOwn(NOMBRES, n)).slice(0, TOPE); if (q.length) out.p[k] = q; }
    out.b = arr(o.b, 300).map((x) => ({ t: str(x.t, 120), w: okDate(str(x.w)), k: x.k === true, a: x.a === true }));
    out.i = arr(o.i, 500).map((x) => ({ t: str(x.t), f: TIPOS.includes(x.f) ? x.f : TIPOS[0], k: x.k === true }));
    out.m = arr(o.m, 500).map((x) => ({ b: str(x.b, 200), f: okDate(str(x.f)), v: okDate(str(x.v)), s: ESTADOS.includes(x.s) ? x.s : ESTADOS[0] }));
    return out;
  }
  let st = read(null), saves = true;
  try { st = read(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { saves = false; }
  const app = (window.PLANNER.app = {});
  const save = () => { if (app.alGuardar) app.alGuardar(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { if (saves) { saves = false; warn(); } } };

  const now = new Date(), hoy = iso(now);
  // Desde el 25 se abre el mes que viene: es cuando una se sienta a planear.
  let mes = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 25 ? 1 : 0), 1);
  let tab = 'inicio', sello = 'grabar', dia = hoy, hook = 0, timer = 0, sub = '', ver = '', tipo = 'd', nivel = 'Para empezar', reloj = 0, luz = null;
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
    else if (/Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent)) a.textContent = 'Estás dentro de la app. Lo tuyo queda en tu acceso: otro día entra con el mismo correo desde Safari o Chrome.';
    a.hidden = !a.textContent;
  }
  function di(t) { const n = $('nota'); n.textContent = t; n.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => n.classList.remove('on'), 2200); }
  function petalos() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    for (let i = 0; i < 18; i++) { const p = pega(DE_TEMA[st.z][i % 3], 'petalo'); p.style.left = `${Math.random() * 100}%`; p.style.setProperty('--dx', `${Math.random() * 160 - 80}px`); p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`); p.style.animationDelay = `${Math.random() * .7}s`; p.style.width = `${24 + Math.random() * 22}px`; p.onanimationend = () => p.remove(); document.body.append(p); }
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
  /** El banner de cristal de cada hoja: un sticker detrás del vidrio y dos delante. */
  const banner = (ceja, t, s, ...k) => el('div', { className: 'banner malla' }, el('div', { className: 'placa' }, el('p', { className: 'ceja' }, ceja), el('h1', {}, t), ...k), pega(s[0], 'uno'), pega(s[1], 'dos'), pega(s[2], 'tras'));
  const hoja = (v, ceja, t, s = DE_HOJA[tab] || DE_TEMA[st.z]) => v.append(banner(ceja, t, s));
  const pegados = (k) => st.p[k] || [];
  const ponSticker = (k, n) => { const l = pegados(k); if (l.includes(n)) { st.p[k] = l.filter((x) => x !== n); if (!st.p[k].length) delete st.p[k]; } else if (l.length >= TOPE) return di(`Caben ${TOPE} por día`); else st.p[k] = [...l, n]; save(); };
  const tresDe = (k) => { const l = [...pegados(k)].reverse(); return [...l, ...DE_HOJA.dia.filter((n) => !l.includes(n))].slice(0, 3); };
  /** Los stickers del día, pegados en su hoja. Tocar uno lo despega. `al` avisa a la bandeja. */
  function pegadas(k, al) {
    const c = el('div', { className: 'pegadas', role: 'group', 'aria-label': 'Stickers pegados' });
    c.pon = (nuevo) => {
      const l = pegados(k); c.classList.toggle('nada', !l.length);
      c.replaceChildren(...(l.length ? l.map((n) => { const b = el('button', { type: 'button', 'aria-label': `Despegar ${NOMBRES[n].toLowerCase()}`, className: n === nuevo ? 'nuevo' : '' }, pega(n)); b.onclick = () => { ponSticker(k, n); c.pon(); if (al) al(); }; return b; }) : [el('p', {}, 'Aquí se pegan los que toques.')]));
      const t = tresDe(k); ['uno', 'dos', 'tras'].forEach((x, i) => { const g = $('vista').querySelector(`.deldia .${x}`); if (g) g.src = `s/${t[i]}.webp`; });
    };
    c.pon(); return c;
  }
  const montones = (k) => { const l = pegados(k); return l.length ? [el('span', { className: `pila n${Math.min(4, l.length)}`, 'aria-hidden': 'true' }, ...l.slice(-4).map((n) => pega(n)))] : []; };
  /** La bandeja: seis grupos y sus stickers. `on` dice cuáles están puestos o escogidos. */
  function bandeja(t, on, fn) {
    const c = el('div', { className: 'bandeja' });
    const dib = () => { const g = el('div', { className: 'pliego' }); for (const [n, x] of Object.entries(STICKERS[grupoSt])) { const b = el('button', { type: 'button', 'aria-label': `Sticker ${x.toLowerCase()}`, 'aria-pressed': on(n) }, pega(n)); b.onclick = () => { fn(n); dib(); }; g.append(b); } const y = (c.querySelector('.pliego') || {}).scrollLeft || 0; c.replaceChildren(el('p', { className: 'p' }, t), filtro('Grupo de stickers', Object.keys(STICKERS).map((x) => [x, x]), grupoSt, (x) => { grupoSt = x; dib(); c.querySelector('.pliego').scrollLeft = 0; }), g); g.scrollLeft = y; const f = c.querySelector('.sellos'), q = f.querySelector('[aria-checked=true]'); if (q) f.scrollLeft = q.offsetLeft - f.offsetLeft - f.clientWidth / 2 + q.clientWidth / 2; };
    dib(); requestAnimationFrame(dib); c.dib = dib; return c;
  }
  const DE_ICONO = { ideas: 'idea', marcas: 'carta', comida: 'limon', gym: 'pesas', habitos: 'regadera', tapa: 'libro', color: 'paleta', copia: 'libros', abre: 'paquete' };
  const tarjeta = (i, n, x, to) => { const q = el('button', {}, pega(DE_ICONO[i]), el('span', {}, n), el('small', {}, x)); q.onclick = () => { if (to === 'comidas' || to === 'ejercicios') { dia = hoy; sub = ''; } ir(to); }; return q; };
  const deHoy = () => { const c = Object.values(st.c[hoy] || {}).length, r = (st.r[hoy] || []).length; return [tarjeta('comida', 'Mis comidas', c ? `Hoy: ${c} de 4` : 'Recetas y compras', 'comidas'), tarjeta('gym', 'Mis ejercicios', r ? 'Hoy ya te moviste' : 'Rutinas de 8 a 15 min', 'ejercicios')]; };
  const filtro = (nombre, l, on, fn) => { const f = el('div', { className: 'sellos', role: 'radiogroup', 'aria-label': nombre }); for (const [k, t] of l) { const b = el('button', { role: 'radio', 'aria-checked': k === on }, t); b.dataset.s = ''; b.onclick = () => fn(k); f.append(b); } return f; };
  const foto = (r) => r.f ? el('img', { src: `r/${r.id}.webp`, alt: '', loading: 'lazy' }) : el('span', { className: 'sinfoto' }, svg(DIB.comida));
  const tira = (va) => { const w = el('div', { className: 'semana' }); for (const k of semana(dia)) { const n = date(k), b = el('button', { 'aria-label': `${DIAS[n.getDay()]} ${n.getDate()}`, 'aria-current': k === dia }, DIAS[n.getDay()].slice(0, 3), el('strong', {}, String(n.getDate()))); b.onclick = () => va(k); w.append(b); } return w; };
  const corre = (n) => { const x = date(dia); x.setDate(x.getDate() + n); return iso(x); };
  const nomDia = (k) => { const n = date(k); return k === hoy ? 'hoy' : `${DIAS[n.getDay()].toLowerCase()} ${n.getDate()}`; };
  /** Las cuatro comidas de un día: vacía, se escoge; puesta, se abre o se quita. */
  function platos(k) {
    const l = el('div', { className: 'platos' });
    for (const [m, t] of Object.entries(COMIDAS)) {
      const r = receta((st.c[k] || {})[m]), b = el('button', { className: r ? 'plato' : 'plato vac' }, r ? foto(r) : el('span', { className: 'sinfoto' }, svg(DIB.mas)), el('span', {}, el('small', {}, t), r ? r.t : 'Escoger'));
      b.onclick = () => { dia = k; viene = r ? { k, m } : null; if (r) { ver = r.id; sub = 'receta'; } else { tipo = m; sub = 'recetas'; } ir('comidas', false); };
      const f = el('div', { className: 'fplato' }, b); if (r) f.append(kill(`Quitar ${t}`, () => { delete st.c[k][m]; save(); pinta(); })); l.append(f);
    }
    return l;
  }

  /* El panel de Inicio. Todo sale de lo que la persona ya escribió aquí, con reglas fijas; nada se envía. */
  const GRUPOS = { contenido: 'Contenido', marcas: 'Marcas', comidas: 'Comidas', cuidarme: 'Cuidarme' };
  const PREG = { hoy: '¿Qué hago hoy?', grabo: '¿Qué grabo?', como: '¿Qué como hoy?', falta: '¿Qué me falta comprar?', escribo: '¿A quién le escribo?', semana: '¿Cómo va mi semana?', muevo: '¿Cuándo me muevo?', libre: '¿Cuándo descanso?' };
  let grupo = '', pregunta = '', masCosas = false, arma = false, nVideos = '2', diaGraba = '6', puso = null;
  const salta = new Set();
  const mueveDia = (k, n) => { const x = date(k); x.setDate(x.getDate() + n); return iso(x); };
  const dias = (a, b) => Math.round((date(b) - date(a)) / 864e5);
  const corto = (t, n = 60) => (t.length > n ? `${t.slice(0, n - 1).trim()}…` : t);
  const hechasDe = (k) => { const d = get(k); return d.k.length + d.x.filter((l) => l.k && l.t.trim()).length + st.h.filter((h) => h.t.trim() && h.d.includes(k)).length + (st.r[k] || []).length; };
  const racha = () => { let k = hechasDe(hoy) ? hoy : mueveDia(hoy, -1), n = 0; while (n < 800 && hechasDe(k)) { n++; k = mueveDia(k, -1); } return n; };
  const compras = () => { const w = semana(hoy), T = new Set(); for (const k of w) for (const id of Object.values(st.c[k] || {})) for (const [t, , u] of receta(id).i) T.add(`${t}|${u}`); const ya = new Set(st.b.filter((x) => x.w === w[0] && x.k).map((x) => x.t)); return [...[...T].filter((t) => !ya.has(t)).map((t) => t.split('|')[0]), ...st.b.filter((x) => x.w === w[0] && x.a && !x.k).map((x) => x.t)]; };
  const aEscribir = () => st.m.filter((x) => x.s === ESTADOS[0] && x.b.trim() && x.f && dias(x.v || x.f, hoy) >= 7);
  const abreEn = (t, x = '') => () => { dia = hoy; sub = x; ir(t); };
  /** Lo que toca, en orden. `m`: es de hoy, está atrasado o espera respuesta. Lo demás es si hay tiempo. */
  function cosas() {
    const l = [], idea = st.i.find((x) => !x.k && x.t.trim());
    const deDia = (k) => {
      const d = get(k), tarde = k !== hoy, cuando = tarde ? `Quedó del ${nomDia(k)}` : '', pasar = (fn) => ['Pasar a hoy', () => { fn(put(hoy)); save(); di('Ahora está en hoy'); }];
      for (const s of d.s.filter((x) => !d.k.includes(x))) l.push({
        id: `${k}${s}`, g: s === 'aplicar' ? 'marcas' : 'contenido', c: s, m: true, tarde, t: SELLOS[s], x: cuando || (s === 'grabar' && idea ? `Tu idea: ${corto(idea.t)}` : 'Lo marcaste para hoy'),
        si: () => { const y = put(k); y.k = [...y.k, s]; },
        ve: tarde ? pasar((h) => { const y = put(k); y.s = y.s.filter((q) => q !== s); if (!h.s.includes(s)) h.s = Object.keys(SELLOS).filter((q) => q === s || h.s.includes(q)); else h.k = h.k.filter((q) => q !== s); }) : s === 'aplicar' ? ['Anotar la marca', abreEn('marcas')] : s === 'grabar' ? [idea ? 'Ver mis ideas' : 'Buscar una idea', abreEn('ideas')] : ['Abrir mi día', abreEn('dia')]
      });
      for (const y of d.x.filter((q) => q.t.trim() && !q.k).sort((a, b) => (a.z || '99').localeCompare(b.z || '99'))) l.push({ id: `${k}${y.t}`, g: deTarea(y) ? 'cuidarme' : 'contenido', m: true, tarde, t: y.t.startsWith(EJ) && deTarea(y) ? y.t.slice(EJ.length) : y.t, x: cuando || (deTarea(y) ? `Tu rutina de hoy, ${deTarea(y).m} minutos` : y.z ? `Hoy a las ${y.z}` : 'En tu día'), si: () => { y.k = true; }, ve: tarde ? pasar((h) => { const o = put(k); o.x.splice(o.x.indexOf(y), 1); if (!h.x.some((q) => q.t === y.t)) h.x.push(y); }) : deTarea(y) ? ['Empezar', () => { dia = hoy; ver = deTarea(y).id; sub = 'sesion'; ir('ejercicios', false); }] : ['Abrir mi día', abreEn('dia')] });
    };
    deDia(hoy); for (let n = 1; n <= 7; n++) deDia(mueveDia(hoy, -n));
    for (const x of aEscribir()) l.push({ id: `m${x.b}${x.f}`, g: 'marcas', c: 'aplicar', m: true, t: `Escríbele a ${corto(x.b, 40)}`, x: `${x.v ? 'Le escribiste' : 'Aplicaste'} hace ${dias(x.v || x.f, hoy)} días`, si: () => { x.v = hoy; }, ve: ['Ver mis marcas', abreEn('marcas')] });
    const hoyc = st.c[hoy] || {}, faltan = compras();
    if (!Object.keys(hoyc).length) l.push({ id: 'comer', g: 'comidas', t: 'Escoge qué comes hoy', x: 'Todavía no has puesto nada', ve: ['Llenar mi semana', () => { llenaComidas(hoy); }] });
    if (faltan.length) l.push({ id: 'compras', g: 'comidas', t: `Te falta${faltan.length === 1 ? '' : 'n'} ${faltan.length} ${faltan.length === 1 ? 'cosa' : 'cosas'} por comprar`, x: corto(faltan.slice(0, 3).join(', '), 70), ve: ['Ver la lista', abreEn('comidas', 'compras')] });
    for (const h of st.h.filter((q) => q.t.trim() && !q.d.includes(hoy))) l.push({ id: `h${h.t}`, g: 'cuidarme', t: h.t, x: 'Tu hábito de hoy', si: () => { h.d.push(hoy); }, ve: ['Ver mis hábitos', abreEn('habitos')] });
    if (!seMueve(hoy)) { const q = RUTINAS.filter((r) => r.l === RUTINAS[0].l), r = q[dias('2026-01-01', hoy) % q.length]; l.push({ id: 'mover', g: 'cuidarme', t: `Muévete ${r.m} minutos`, x: `${r.t}, en casa`, ve: ['Ver la rutina', () => { dia = hoy; ver = r.id; sub = 'rutina'; ir('ejercicios', false); }] }); }
    for (const y of (st.g[hoy.slice(0, 7)] || []).filter((q) => q.t.trim() && !q.k)) l.push({ id: `g${y.t}`, g: 'contenido', t: y.t, x: `Tu meta de ${MESES[now.getMonth()]}`, si: () => { y.k = true; } });
    return l;
  }
  /** Reparte el mes: graba el día que ella dice, edita al siguiente y publica después. Solo agrega. */
  function llenaMes() {
    const n = +nVideos, gd = +diaGraba, ed = (gd + 1) % 7, pu = { 1: [3], 2: [2, 4], 3: [1, 3, 5] }[n], ap = [4, 2, 1, 3, 5].find((x) => x !== gd && x !== ed && !pu.includes(x));
    const fin = iso(new Date(mes.getFullYear(), mes.getMonth() + 1, 0)); let k = `${ym()}-01`; if (k < hoy) k = hoy;
    if (fin < hoy) return di('Ese mes ya pasó. Escoge otro arriba.');
    let grabo = Object.keys(st.d).some((q) => q < k && dias(q, k) <= 10 && st.d[q].s.includes('grabar')), edito = grabo; puso = []; const suma = {};
    for (; k <= fin; k = mueveDia(k, 1)) {
      const w = date(k).getDay(), q = [];
      if (edito && pu.includes(w)) q.push('publicar'); if (w === ap) q.push('aplicar'); if (w === ed && grabo) { q.push('editar'); edito = true; } if (w === gd) { q.push('grabar'); grabo = true; }
      for (const s of q) { const d = put(k); if (!d.s.includes(s)) { d.s = Object.keys(SELLOS).filter((x) => x === s || d.s.includes(x)); puso.push([k, s]); suma[s] = (suma[s] || 0) + 1; } }
    }
    arma = false; save(); if (!puso.length) { puso = null; return di('Ya estaba lleno'); }
    puso.t = `${cap(MESES[mes.getMonth()])} está listo: ${Object.keys(SELLOS).filter((s) => suma[s]).map((s) => `${SELLOS[s].toLowerCase()} ${suma[s]}`).join(', ')}.`; petalos();
  }
  /* Poner comidas y rutinas en cualquier día. Una rutina puesta es una tarea «Ejercicio: …» del día. */
  const EJ = 'Ejercicio: ';
  const rutinasDe = (k) => get(k).x.filter((x) => x.t.startsWith(EJ) && RUTINAS.some((r) => EJ + r.t === x.t));
  const deTarea = (x) => RUTINAS.find((r) => EJ + r.t === x.t);
  const ponRutina = (r, k) => { const d = put(k), t = EJ + r.t; if (d.x.some((x) => x.t === t)) return false; d.x.push({ t, k: false, z: '' }); return true; };
  const quitaRutina = (r, k) => { const d = put(k); d.x = d.x.filter((x) => x.t !== EJ + r.t); };
  const seMueve = (k) => rutinasDe(k).length > 0 || (st.r[k] || []).length > 0;
  /** Cuánto pesa un día para moverse: lo que ya tiene, más si graba, y mejor sin dos días seguidos. */
  const peso = (k) => cuenta(k)[1] + (get(k).s.includes('grabar') ? 2 : 0) + (seMueve(k) ? 20 : 0) + (seMueve(mueveDia(k, -1)) || seMueve(mueveDia(k, 1)) ? 3 : 0);
  const mejor = (l, f) => l.reduce((a, k) => (f(k) < f(a) ? k : a), l[0]);
  const proximos = (n = 7) => Array.from({ length: n }, (_, i) => mueveDia(hoy, i));
  const razon = (k) => { const n = cuenta(k)[1]; return !n ? 'está libre' : n === 1 ? 'solo tienes una cosa' : 'es el más tranquilo'; };
  let hecho = null, viene = null, vecesMueve = '3', pegado = 'lazo', grupoSt = 'Bonitos';
  const deshacer = () => { if (!hecho || hecho.en !== tab) return []; const h = hecho, b = el('button', {}, 'Deshacer'); b.onclick = () => { h.fn(); hecho = null; save(); pinta(); }; return [el('p', { className: 'puso', role: 'status' }, h.t, b)]; };
  /** Dos semanas a la vista, a partir de hoy, y adelante sin límite. Se escogen uno o varios días. */
  function escoge({ de, nota, dice, choca, botones }) {
    const c = el('section', { className: 'escoge', 'aria-label': 'Escoger día' }), sel = new Set([de]); let ini = 0;
    while (dias(mueveDia(hoy, ini + 14), de) >= 0) ini += 14;
    const dib = () => {
      const g = el('div', { className: 'dosem' }), l = Array.from({ length: 14 }, (_, i) => mueveDia(hoy, ini + i));
      for (const k of l) {
        const d = date(k), n = nota(k), b = el('button', { className: `${n ? 'con' : ''}${k === dice.k ? ' sug' : ''}`, 'aria-pressed': sel.has(k), 'aria-label': `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}${n ? `, ${n}` : ''}` }, el('small', {}, k === hoy ? 'Hoy' : DIAS[d.getDay()].slice(0, 3)), el('strong', {}, String(d.getDate())), el('small', { className: 'nt' }, n || ' '));
        b.onclick = () => { if (sel.has(k)) sel.delete(k); else sel.add(k); dib(); }; g.append(b);
      }
      const a = date(l[0]), z = date(l[13]), q = [...sel].sort(), av = q.map(choca).filter(Boolean);
      const fl = (t, n, name, off) => { const b = el('button', { className: 'mm', 'aria-label': name, disabled: off }, t); b.onclick = () => { ini += n; dib(); }; return b; };
      const s = dice.t ? el('p', { className: 'p' }, dice.t) : '';
      c.replaceChildren(el('h2', {}, '¿Qué día?'), s, el('div', { className: 'rango' }, fl('‹', -14, 'Días antes', ini === 0), el('strong', {}, `${a.getDate()} de ${MESES[a.getMonth()].slice(0, 3)} al ${z.getDate()} de ${MESES[z.getMonth()].slice(0, 3)}`), fl('›', 14, 'Días después', false)), g,
        ...av.slice(0, 2).map((t) => el('p', { className: 'p choca' }, t)), acc(...botones.map(([t, fn, o]) => { const b = btn(q.length > 1 ? `${t} ${q.length} días` : q.length ? (nomDia(q[0]) === 'hoy' ? `${t} hoy` : `${t} el ${nomDia(q[0])}`).replace(' a el ', ' al ') : 'Escoge un día', () => fn(q), o); b.disabled = !q.length; return b; })));
    };
    dib(); return c;
  }
  /** El calendario para escoger sale al tocar el botón, arriba, sin bajar por toda la receta o la rutina. */
  const abreDias = (t, caja) => { caja.hidden = true; const b = btn(t, () => { caja.hidden = !caja.hidden; b.setAttribute('aria-expanded', String(!caja.hidden)); }, true); b.setAttribute('aria-expanded', 'false'); return b; };
  const lista2 = (q) => (q.length === 1 ? nomDia(q[0]) : `${q.length} días`);
  /** Reparte rutinas en la semana, en los días más tranquilos y sin repetir. */
  function llenaRutinas(k0, n) {
    const w = semana(k0).filter((k) => k >= hoy), pon = [], L = RUTINAS.filter((r) => r.l === nivel); let hay = semana(k0).filter(seMueve).length;
    while (hay < n) {
      const libres = w.filter((k) => !seMueve(k)); if (!libres.length) break;
      const k = mejor(libres, peso), ya = new Set(semana(k0).flatMap((q) => [...rutinasDe(q).map((x) => deTarea(x).id), ...(st.r[q] || [])]));
      const r = L.find((x) => !ya.has(x.id)) || L[pon.length % L.length]; ponRutina(r, k); pon.push([r, k]); hay++;
    }
    save();
    if (!pon.length) return di(w.length ? 'Tu semana ya tiene eso o más' : 'Esa semana ya pasó');
    hecho = { en: 'ejercicios', t: `Listo: ${pon.map(([, k]) => k).sort().map(nomDia).join(', ')}.`, fn: () => { for (const [r, k] of pon) quitaRutina(r, k); } };
  }
  /** Llena lo vacío: no repite lo de los días cercanos y, si ese día graba, pone lo más rápido. */
  function llenaComidas(k0) {
    const pon = [];
    for (const k of semana(k0)) if (k >= hoy) for (const m of ['d', 'a', 'c']) {
      const q = (st.c[k] ||= {}); if (q[m]) continue;
      const cerca = (id) => [1, 2, 3].reduce((a, n) => a + ((st.c[mueveDia(k, -n)] || {})[m] === id ? 40 - n * 10 : 0) + ((st.c[mueveDia(k, n)] || {})[m] === id ? 40 - n * 10 : 0), 0), graba = get(k).s.includes('grabar');
      const L = RECETAS.filter((x) => x.k === m), g = dias('2026-01-01', k);
      q[m] = mejor(L, (x) => cerca(x.id) + (graba ? x.m : 0) + ((L.indexOf(x) - g) % L.length + L.length) % L.length / 10).id; pon.push([k, m, q[m]]);
    }
    save(); if (!pon.length) return di('Tu semana ya estaba llena');
    hecho = { en: 'comidas', t: `Puse ${pon.length} comidas. Cambia la que quieras.${semana(k0).some((k) => pon.some((x) => x[0] === k) && get(k).s.includes('grabar')) ? ' El día que grabas van las más rápidas.' : ''}`, fn: () => { for (const [k, m, id] of pon) if (st.c[k][m] === id) delete st.c[k][m]; } };
    di('Tu semana está puesta');
  }
  function responde(q) {
    const l = cosas(), must = l.filter((x) => x.m);
    if (q === 'hoy') return must.length ? { t: must.length === 1 ? 'Una sola cosa:' : `Son ${must.length}. Empieza por la primera:`, l: must.slice(0, 5).map((x) => (x.tarde ? `${x.t} (${x.x.toLowerCase()})` : x.t)), ve: ['Abrir mi día', abreEn('dia')], de: 'tu calendario y tus marcas' } : { t: 'No tienes nada pendiente. Puedes adelantar algo o descansar.', ve: ['Planear mi día', abreEn('dia')], de: 'tu calendario' };
    if (q === 'grabo') { const i = st.i.filter((x) => !x.k && x.t.trim()); return i.length ? { t: 'De tus ideas:', l: i.slice(0, 3).map((x) => `${corto(x.t, 90)} (${x.f.toLowerCase()})`), ve: ['Ver mis ideas', abreEn('ideas')], de: 'tus ideas' } : { t: `Todavía no tienes ideas guardadas. Prueba con esta: «${GANCHOS[hook % GANCHOS.length]}».`, ve: ['Guardarla y llenarla', () => { st.i.unshift({ t: GANCHOS[hook++ % GANCHOS.length], f: TIPOS[0], k: false }); save(); ir('ideas'); }], de: 'los inicios del planner' }; }
    if (q === 'como') { const c = Object.entries(COMIDAS).filter(([m]) => receta((st.c[hoy] || {})[m])); return c.length ? { t: 'Hoy tienes:', l: c.map(([m, t]) => `${t}: ${receta(st.c[hoy][m]).t}`), ve: ['Ver mis comidas', abreEn('comidas')], de: 'tus comidas' } : { t: 'Hoy no has puesto nada. Te lleno la semana y cambias lo que quieras.', ve: ['Llenar mi semana', () => { llenaComidas(hoy); }], de: 'tus comidas' }; }
    if (q === 'falta') { const f = compras(); return f.length ? { t: `${f.length} ${f.length === 1 ? 'cosa' : 'cosas'} esta semana:`, l: [...f.slice(0, 6).map(cap), ...(f.length > 6 ? [`y ${f.length - 6} más`] : [])], ve: ['Ver la lista', abreEn('comidas', 'compras')], de: 'las comidas de tu semana' } : { t: 'Nada por ahora.', ve: ['Abrir mis comidas', abreEn('comidas')], de: 'las comidas de tu semana' }; }
    if (q === 'escribo') { const f = aEscribir(), e = st.m.filter((x) => x.s === ESTADOS[0] && x.b.trim()); return f.length ? { t: 'Ya pasó una semana con:', l: f.slice(0, 5).map((x) => x.b), ve: ['Ver mis marcas', abreEn('marcas')], de: 'dónde aplicaste' } : { t: e.length ? 'A nadie todavía. Dales una semana antes de volver a escribir.' : 'No tienes marcas esperando respuesta.', ve: [e.length ? 'Ver mis marcas' : 'Anotar una marca', abreEn('marcas')], de: 'dónde aplicaste' }; }
    if (q === 'semana') { const w = semana(hoy).reduce((a, k) => a + hechasDe(k), 0), p = semana(mueveDia(hoy, -7)).reduce((a, k) => a + hechasDe(k), 0); return { t: `Llevas ${w} ${w === 1 ? 'cosa hecha' : 'cosas hechas'}.${p ? ` La semana pasada fueron ${p}.` : ''}${w > p && p ? ' Vas mejor.' : ''}`, ve: ['Ver mis hábitos', abreEn('habitos')], de: 'lo que has marcado' }; }
    if (q === 'muevo') {
      const p = proximos().filter((k) => rutinasDe(k).some((x) => !x.k));
      if (p.length) return { t: 'Ya lo tienes puesto:', l: p.slice(0, 4).map((k) => `${cap(nomDia(k))}: ${rutinasDe(k).filter((x) => !x.k).map((x) => x.t.slice(EJ.length)).join(', ')}`), ve: ['Ver mis rutinas', abreEn('ejercicios')], de: 'tu calendario' };
      const k = mejor(proximos(), peso), r = RUTINAS.filter((x) => x.l === nivel)[0];
      return { t: `Te conviene ${k === hoy ? 'hoy' : `el ${nomDia(k)}`}: ${razon(k)}.`, ve: [`Poner ${r.t}`, () => { ponRutina(r, k); di(`${r.t}: ${nomDia(k)}`); }], de: 'tu calendario' };
    }
    const f = []; for (let n = 0; n < 7; n++) { const k = mueveDia(hoy, n); if (!cuenta(k)[1]) f.push(k); }
    return f.length ? { t: 'Tienes libre:', l: f.slice(0, 4).map((k) => cap(nomDia(k))), de: 'tu calendario' } : { t: 'No hay ningún día libre en los próximos siete. Mueve algo y guárdate uno.', ve: ['Abrir mi día', abreEn('dia')], de: 'tu calendario' };
  }
  function dona(a) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), L = 2 * Math.PI * 33, T = a.reduce((q, [n]) => q + n, 0); let va = 0; s.setAttribute('viewBox', '0 0 74 74'); s.setAttribute('aria-hidden', 'true');
    for (const [n, c] of [[1, 'nada'], ...a]) { if (!n) continue; const o = document.createElementNS(NS, 'path'), f = c === 'nada' ? 1 : n / T; o.setAttribute('d', 'M37 4a33 33 0 1 1 0 66a33 33 0 1 1 0-66'); o.setAttribute('class', c); o.setAttribute('stroke-dasharray', `${Math.max(0, L * f - (f < 1 ? 3 : 0))} ${L}`); o.setAttribute('stroke-dashoffset', String(-va * L)); s.append(o); if (c !== 'nada') va += f; }
    return s;
  }
  const armaMes = (todo) => el('div', { className: 'arma' }, el('h2', {}, 'Que se llene solo'), el('p', {}, 'Contesta dos cosas y te armo el mes.'), el('h3', {}, '¿Cuántos videos por semana?'), filtro('Videos por semana', [['1', '1'], ['2', '2'], ['3', '3']], nVideos, (k) => { nVideos = k; todo(); }), el('h3', {}, '¿Qué día grabas?'), filtro('Día de grabar', [1, 2, 3, 4, 5, 6, 0].map((n) => [String(n), DIAS[n].slice(0, 3)]), diaGraba, (k) => { diaGraba = k; todo(); }), btn(`Llenar ${MESES[mes.getMonth()]}`, () => { llenaMes(); todo(); }));
  const avisoPuso = (todo) => { const b = el('button', {}, 'Deshacer'); b.onclick = () => { for (const [k, s] of puso) { const d = put(k); d.s = d.s.filter((x) => x !== s); d.k = d.k.filter((x) => x !== s); } puso = null; save(); todo(); }; return el('p', { className: 'puso', role: 'status' }, puso.t, b); };
  function panelDe(p, todo) {
    const l = cosas(), must = l.filter((x) => x.m), vacia = !Object.keys(st.d).some((k) => k >= hoy && cuenta(k)[1]) && !must.length, y = st.y.trim(), foco = get(hoy).f.trim();
    const haz = (fn) => () => { const t = tab; fn(); save(); if (tab === t) todo(); };
    const si = (x, nodo) => { const antes = won(hoy); nodo.classList.add('seva'); x.si(); save(); setTimeout(() => { if (p.isConnected) todo(); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 380); if (won(hoy) && !antes) lista(); else di('Una menos'); };
    const r = racha(), chips = el('div', { className: 'chips' }); if (r > 1) chips.append(el('span', {}, `${r} días seguidos`)); if (foco) chips.append(el('span', { className: 'fo' }, `Lo importante: ${foco}`));
    const h = now.getHours(), s = h < 12 ? ['cafe', 'sol', DE_TEMA[st.z][0]] : h < 19 ? DE_TEMA[st.z] : ['luna', 'vela', DE_TEMA[st.z][0]];
    const out = [banner(`${y ? `Hola, ${y}. ` : ''}Hoy es ${DIAS[now.getDay()].toLowerCase()} ${now.getDate()} de ${MESES[now.getMonth()]}`, must.length ? (must.length === 1 ? 'Te espera una cosa' : `Te esperan ${must.length} cosas`) : vacia ? 'Vamos a llenarlo' : 'Hoy vas al día', s, ...(chips.children.length ? [chips] : []))];
    if (puso) out.push(avisoPuso(todo));
    if (vacia || arma) {
      const f = armaMes(todo);
      out.push(f);
    }
    const x = l.find((q) => !salta.has(q.id)) || l[0];
    if (x && !vacia) {
      const c = el('div', { className: 'ahora' }, ...(x.c ? [pega(DE_SELLO[x.c], 'gira')] : []), el('small', {}, x.m ? 'Haz esto ahora' : 'Si te da tiempo'), el('strong', {}, x.t), el('span', {}, x.x)), a = el('div', { className: 'acc' });
      if (x.si) { const b = el('button', { className: 'gordo', 'aria-label': `Listo: ${x.t}` }, svg(DIB.habitos)); b.onclick = () => si(x, c); c.append(b); }
      if (x.ve) { const b = el('button', {}, x.ve[0]); b.onclick = haz(x.ve[1]); a.append(b); }
      if (l.length > 1) { const b = el('button', { className: 'li' }, 'Otra cosa'); b.onclick = () => { salta.add(x.id); if (l.every((q) => salta.has(q.id))) salta.clear(); todo(); }; a.append(b); }
      c.append(a); out.push(c);
    }
    const w = semana(hoy), hechas = w.reduce((a, k) => a + hechasDe(k), 0), tarde = must.filter((q) => q.tarde).length, porv = w.filter((k) => k >= hoy).reduce((a, k) => { const [q, z] = cuenta(k); return a + z - q; }, 0);
    if (hechas + tarde + porv) out.push(el('div', { className: 'resumen' }, dona([[hechas, 'he'], [porv, 'po'], [tarde, 'ta']]), el('ul', {}, el('li', { className: 'ti' }, 'Tu semana'), el('li', { className: 'he' }, el('b', {}, String(hechas)), hechas === 1 ? ' hecha' : ' hechas'), el('li', { className: 'po' }, el('b', {}, String(porv)), ' por hacer'), el('li', { className: 'ta' }, el('b', {}, String(tarde)), tarde === 1 ? ' se quedó atrás' : ' se quedaron atrás'))));
    if (vacia) return p.replaceChildren(...out);
    const pr = el('div', { className: 'preg', role: 'group', 'aria-label': 'Preguntas' }); for (const [k, t] of Object.entries(PREG)) { const b = el('button', { 'aria-pressed': k === pregunta }, t); b.onclick = () => { const s0 = pr.scrollLeft; pregunta = pregunta === k ? '' : k; todo(); p.querySelector('.preg[role=group]').scrollLeft = s0; }; pr.append(b); }
    out.push(el('h2', {}, 'Pregúntale a tu planner'), pr);
    if (pregunta) { const a = responde(pregunta), c = el('div', { className: 'resp', role: 'status' }, el('p', {}, a.t)); if (a.l) c.append(el('ul', {}, ...a.l.map((t) => el('li', {}, t)))); if (a.ve) { const b = btn(a.ve[0], haz(a.ve[1])); c.append(b); } c.append(el('small', {}, `Sale de ${a.de}.`)); out.push(c); }
    const g = l.filter((q) => !grupo || q.g === grupo), ve = masCosas ? g : g.slice(0, 3), t = el('div', { className: 'tablero' });
    for (const q of ve) {
      const c = el('article', { className: `cosa ${q.g} ${q.c || ''}` }, el('div', {}, el('strong', {}, q.t), el('span', {}, q.x)));
      if (q.si) { const b = box(false, `Listo: ${q.t}`, () => si(q, c)); c.append(b); }
      if (q.ve && q.ve[0] !== 'Abrir mi día') { const b = el('button', { className: 'paso' }, q.ve[0]); b.onclick = haz(q.ve[1]); c.append(b); }
      t.append(c);
    }
    if (!g.length) t.append(el('p', { className: 'vacio' }, 'Aquí no falta nada.'));
    const fi = filtro('Filtrar tablero', [['', `Todo ${l.length}`], ...Object.entries(GRUPOS).map(([k, n]) => [k, `${n} ${l.filter((q) => q.g === k).length}`])], grupo, (k) => { const s0 = fi.scrollLeft; grupo = k; masCosas = false; todo(); p.querySelector('.sellos.preg').scrollLeft = s0; }); fi.classList.add('preg'); out.push(el('h2', {}, 'Tu tablero'), fi, t);
    if (g.length > 3) out.push(btn(masCosas ? 'Ver menos' : `Ver ${g.length - 3} más`, () => { masCosas = !masCosas; todo(); }, true));
    p.replaceChildren(...out);
  }

  const V = {
    inicio(v, alDia) {
      const panel = el('section', { className: 'panel noimp', 'aria-label': 'Hoy' }), dibs = [];
      const vivo = () => { panelDe(panel, todo); };
      function todo() { vivo(); for (const f of dibs) f(); vista(); caja.replaceChildren(...(alDia && arma ? [armaMes(todo)] : []), ...(alDia && puso ? [avisoPuso(todo)] : [])); }
      const caja = el('div', { className: 'noimp' }); if (alDia) alMarcar = () => { for (const f of dibs) f(); vista(); };
      const s = el('div', { className: 'sellos', role: 'radiogroup', 'aria-label': 'Qué vas a marcar' });
      const bj = el('div', { className: 'noimp' }), saca = () => bj.replaceChildren(...(sello === 'sticker' ? [bandeja('Escoge uno y toca los días. Tócalo otra vez para quitarlo.', (n) => n === pegado, (n) => { pegado = n; })] : []));
      for (const [k, t] of [...Object.entries(SELLOS), ['sticker', 'Stickers'], ['', 'Abrir un día']]) { const b = el('button', { className: k, role: 'radio', 'aria-checked': k === sello }, ...(k ? [pega(DE_SELLO[k] || 'lazo')] : []), t); b.dataset.s = k; b.onclick = () => { sello = k; for (const o of s.children) o.setAttribute('aria-checked', o === b); saca(); }; s.append(b); }
      saca();
      const c = el('div', { className: 'cal' }, ...['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => el('b', { 'aria-hidden': 'true' }, d)));
      const antes = (mes.getDay() + 6) % 7, last = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate(), pasa = new Date(mes.getFullYear(), mes.getMonth(), 0).getDate();
      const fuera = (n) => el('span', { className: 'dia fuera', 'aria-hidden': 'true' }, String(n));
      for (let i = antes; i--;) c.append(fuera(pasa - i));
      const extra = el('div', { className: 'noimp' });
      for (let n = 1; n <= last; n++) {
        const k = `${ym()}-${p2(n)}`, b = el('button');
        const dib = () => {
          const d = get(k); b.className = 'dia' + (k === hoy ? ' hoy' : '') + (alDia && k === dia ? ' este' : '') + (won(k) ? ' win' : '');
          b.replaceChildren(String(n), el('span', { className: 'bs' }, ...d.s.map((x) => el('span', { className: `b ${x}${d.k.includes(x) ? ' si' : ''}` }, pega(DE_SELLO[x]), el('em', {}, SELLOS[x])))), ...montones(k));
          const co = Object.keys(st.c[k] || {}).length > 0, mu = seMueve(k); if (co || mu) b.append(el('span', { className: 'pt', 'aria-hidden': 'true' }, ...(co ? [svg(DIB.comida)] : []), ...(mu ? [svg(DIB.gym)] : [])));
          b.setAttribute('aria-label', [`${n} de ${MESES[mes.getMonth()]}`, ...d.s.map((x) => SELLOS[x]), co ? 'comidas' : '', mu ? 'ejercicio' : '', won(k) ? 'completo' : '', ...pegados(k).map((n) => `sticker ${NOMBRES[n].toLowerCase()}`)].filter(Boolean).join(', '));
        };
        b.onclick = () => {
          if (!sello) { dia = k; return alDia ? alDia() : ir('dia'); }
          if (sello === 'sticker') { ponSticker(k, pegado); if (alDia) { dia = k; return alDia(); } return dib(); }
          const d = put(k);
          if (d.s.includes(sello)) { d.s = d.s.filter((x) => x !== sello); d.k = d.k.filter((x) => x !== sello); } else d.s = Object.keys(SELLOS).filter((x) => x === sello || d.s.includes(x));
          save(); if (alDia) { dia = k; return alDia(); } dib(); vista(); vivo();
        };
        dib(); dibs.push(dib); c.append(b);
      }
      for (let n = 1; (antes + last + n - 1) % 7; n++) c.append(fuera(n));
      function vista() {
        const dd = Object.keys(st.d).filter((k) => k.startsWith(ym()) && cuenta(k)[1]), g = dd.filter(won).length;
        extra.replaceChildren(el('div', { className: 'gana' }, el('div', {}, 'Pequeñas victorias', el('span', { id: 'victorias' }, `${g} de ${dd.length}`)), barra(g, dd.length), el('span', { className: 'p' }, 'Cada día que completas se gana su medalla.')));
      }
      const g = (st.g[ym()] ||= []); while (g.length < 3) g.push({ t: '', k: false, z: '' });
      const solo = btn('Que se llene solo', () => { arma = alDia ? !arma : true; puso = null; todo(); const q = (alDia ? caja : panel).querySelector('.arma'); if (q) q.scrollIntoView({ block: 'center' }); }, true); solo.classList.add('noimp');
      if (alDia) todo(); else { vivo(); vista(); }
      v.append(...(alDia ? [] : [panel]), el('div', { id: 'mesn', className: 'mesn' }, el('h2', {}, `${cap(MESES[mes.getMonth()])} ${mes.getFullYear()}`), solo), caja, el('p', { className: 'p' }, 'Escoge qué vas a hacer y toca los días.'), s, bj, c, extra, el('h2', {}, 'Tres cosas este mes'), ...g.map((l, i) => linea(l, METAS[i], `Meta ${i + 1}`, () => { save(); vivo(); })));
    },
    dia(v) {
      const f = date(dia), d = put(dia);
      hoja(v, dia === hoy ? 'Hoy' : 'Mi día', `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`, tresDe(dia)); v.querySelector('.banner').classList.add('deldia');
      const va = (k) => { dia = k; const n = date(k); mes = new Date(n.getFullYear(), n.getMonth(), 1); pinta(); };
      const w = el('div', { className: 'semana' }); for (const k of semana(dia)) { const n = date(k), b = el('button', { 'aria-label': `${DIAS[n.getDay()]} ${n.getDate()}`, 'aria-current': k === dia }, DIAS[n.getDay()].slice(0, 3), el('strong', {}, String(n.getDate()))); b.onclick = () => va(k); w.append(b); }
      const mueve = (n) => { const x = date(dia); x.setDate(x.getDate() + n); va(iso(x)); };
      const fi = el('input', { id: 'foco', type: 'text', value: d.f, maxLength: 120, placeholder: 'Una sola cosa' }); fi.oninput = () => { d.f = fi.value; save(); };
      const foco = el('div', { className: 'foco' }, el('label', { htmlFor: 'foco' }, 'Lo más importante'), fi);
      v.append(w, dos(btn('Semana anterior', () => mueve(-7), true), btn('Semana siguiente', () => mueve(7), true)), foco, el('h2', {}, 'Mi agenda'));
      let ya = won(dia); const after = () => { save(); if (alMarcar) alMarcar(); const g = won(dia); if (g && !ya) lista(); ya = g; };
      if (!d.s.length && !d.x.length) v.append(el('p', { className: 'vacio' }, 'Este día está libre.'));
      for (const s of d.s) { const r = el('div', { className: `fila ${s}${d.k.includes(s) ? ' si' : ''}` }); r.append(box(d.k.includes(s), SELLOS[s], (b) => { d.k = d.k.includes(s) ? d.k.filter((x) => x !== s) : [...d.k, s]; b.setAttribute('aria-checked', d.k.includes(s)); r.classList.toggle('si', d.k.includes(s)); after(); }), el('span', {}, pega(DE_SELLO[s]), SELLOS[s]), kill(`Quitar ${SELLOS[s]}`, () => { d.s = d.s.filter((x) => x !== s); d.k = d.k.filter((x) => x !== s); save(); pinta(); })); v.append(r); }
      d.x.forEach((l, i) => v.append(linea(l, '¿Qué vas a hacer?', `Tarea ${i + 1}`, after, () => { d.x.splice(i, 1); save(); pinta(); }, true)));
      v.append(acc(btn('Agregar', () => { d.x.push({ t: '', k: false, z: '' }); save(); pinta(); const q = $('vista').querySelectorAll('.fila input[type=text]'); q[q.length - 1].focus(); })));
      const t = el('textarea', { className: 'rayas', value: d.n, maxLength: 2000, placeholder: 'Qué salió bien, qué no y qué cambio la próxima.', 'aria-label': 'Notas del día' }); const alto = () => { t.style.height = 'auto'; t.style.height = `${Math.max(216, t.scrollHeight)}px`; }; t.oninput = () => { d.n = t.value; save(); alto(); };
      const hechas = st.r[dia] || [], g = el('button', { className: 'btn o' }, 'Escoger una rutina'); g.onclick = () => { viene = null; sub = ''; ir('ejercicios', false); };
      v.append(el('h2', {}, 'Mis comidas'), platos(dia), el('h2', {}, 'Mi ejercicio'), hechas.length ? el('p', { className: 'hecho' }, svg(DIB.habitos), hechas.map((x) => rutina(x).t).join(', ')) : el('p', { className: 'p' }, rutinasDe(dia).length ? `Puesta: ${rutinasDe(dia).map((x) => x.t.slice(EJ.length)).join(', ')}.` : 'Todavía nada para este día.'), g);
      if (!abierto()) { const h = pegadas(dia, () => m.dib()), m = bandeja('Toca los que quieras pegar. Para despegar uno, tócalo arriba.', (n) => pegados(dia).includes(n), (n) => { ponSticker(dia, n); h.pon(n); }); v.append(el('h2', {}, 'Stickers de este día'), h, m); }
      else if (pegados(dia).length) v.append(el('h2', {}, 'Stickers de este día'), pegadas(dia, () => pinta()));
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
      const t = (i, n, x, to) => { const q = el('button', {}, pega(DE_ICONO[i]), el('span', {}, n), el('small', {}, x)); q.onclick = () => ir(to); return q; };
      v.append(el('div', { className: 'vista' }, t('ideas', 'Mis ideas', 'Lo que quieres grabar', 'ideas'), t('marcas', 'Dónde apliqué', 'Tus marcas y cómo van', 'marcas'), ...deHoy()));
      const l = el('div', { className: 'lista' }); const f = (i, n, fn) => { const b = el('button', {}, pega(DE_ICONO[i]), n); b.onclick = fn; l.append(b); };
      f('tapa', 'Cambiar mi portada', () => $('cerrar').click()); f('color', 'Cambiar el color', () => $('color').click()); f('copia', 'Guardar una copia', copia); f('abre', 'Abrir una copia', abre);
      v.append(el('h2', {}, 'Mi planner'), l, el('p', { className: 'p' }), el('p', { className: 'p' }, 'Para abrirlo más rápido, agrégalo a tu pantalla de inicio: Compartir y luego Agregar a inicio.'), el('h2', {}, 'Mi acceso'), window.PLANNER.acceso(el, btn),
        el('p', { className: 'firma' }, 'Un regalo de ', el('a', { href: '../' }, 'Dailin Creates'), ' · ', el('a', { href: 'https://www.instagram.com/dailincreatesugc/', target: '_blank', rel: 'noopener' }, '@dailincreatesugc')));
    },
    comidas(v) {
      const pon = (r, k, m) => { (st.c[k] ||= {})[m] = r.id; save(); di(`${COMIDAS[m]} de ${nomDia(k)}: listo`); sub = ''; dia = k; ir('comidas', true); };
      if (sub === 'receta') {
        const r = receta(ver); let por = 1;
        hoja(v, `${COMIDAS[r.k]} · ${r.m} minutos`, r.t); if (r.f) v.append(el('div', { className: 'fotogrande' }, foto(r))); const caja = el('div'); v.append(el('p', { className: 'p' }, r.n), acc(abreDias(viene ? 'Cambiar de día' : 'Poner en un día', caja), btn('Ver recetas', () => { tipo = r.k; viene = null; sub = 'recetas'; ir('comidas', true); }, true)), caja);
        const l = el('ul', { className: 'ingr' }), n = el('strong', {}), dib = () => { n.textContent = por === 1 ? 'Para 1 persona' : `Para ${por} personas`; l.replaceChildren(...r.i.map(([t, q, u]) => el('li', {}, el('span', {}, cap(t)), el('b', {}, `${q * por}${u ? ` ${u}` : ''}`)))); };
        const mm = (t, d, a) => { const b = el('button', { className: 'mm', 'aria-label': a }, t); b.onclick = () => { por = Math.min(6, Math.max(1, por + d)); dib(); }; return b; };
        v.append(el('h2', {}, 'Ingredientes'), el('div', { className: 'por' }, mm('−', -1, 'Menos personas'), n, mm('+', 1, 'Más personas')), l, el('h2', {}, 'Cómo se hace'), el('ol', { className: 'pasos' }, ...r.p.map((p) => el('li', {}, p)))); dib();
        let m = viene ? viene.m : sub === 'receta' && tipo ? tipo : r.k;
        const arma = () => {
          const hay = (k) => receta((st.c[k] || {})[m]), otra = (k) => [1, 2].some((n) => Object.values(st.c[mueveDia(k, -n)] || {}).includes(r.id) || Object.values(st.c[mueveDia(k, n)] || {}).includes(r.id));
          const libre = proximos(14).filter((k) => !hay(k)), rapida = r.m <= 10, k = libre.length ? mejor(libre, (q) => (otra(q) ? 20 : 0) + (rapida && get(q).s.includes('grabar') ? -5 : 0) + dias(hoy, q) / 10) : '';
          const va = (q) => { for (const x of q) (st.c[x] ||= {})[m] = r.id; save(); di(`${COMIDAS[m]}, ${lista2(q)}: listo`); dia = q[0]; sub = ''; viene = null; ir('comidas', true); };
          const mv = viene, de = mv ? mv.k : dia >= hoy && !hay(dia) ? dia : k || hoy;
          const f = filtro('Comida', Object.entries(COMIDAS), m, (x) => { m = x; arma(); });
          caja.replaceChildren(f, escoge({ de: mv && mv.k < hoy ? hoy : de, nota: (q) => (hay(q) ? corto(hay(q).t, 14) : ''), dice: { k, t: k ? `Te sugiero ${k === hoy ? 'hoy' : `el ${nomDia(k)}`}: ${rapida && get(k).s.includes('grabar') ? 'ese día grabas y esta es rápida' : `no tienes ${COMIDAS[m].toLowerCase()} puesto`.replace('cena puesto', 'cena puesta').replace('merienda puesto', 'merienda puesta')}. Puedes escoger varios.` : 'Puedes escoger varios días.' }, choca: (q) => (hay(q) && hay(q).id !== r.id ? `${cap(nomDia(q))} tiene ${hay(q).t}. Se cambia por esta.` : ''),
            botones: mv ? [['Mover a', (q) => { if (!(q.includes(mv.k) && m === mv.m)) delete st.c[mv.k][mv.m]; va(q); }], ['Repetir', va, true]] : [['Poner', va]] }));
        };
        arma();
        return;
      }
      hoja(v, `Semana del ${date(semana(dia)[0]).getDate()} de ${MESES[date(semana(dia)[0]).getMonth()]}`, 'Mis comidas');
      v.append(filtro('Comidas', [['', 'Mi semana'], ['recetas', 'Recetas'], ['compras', 'Compras']], sub, (k) => { sub = k; pinta(); }));
      if (sub === 'recetas') {
        v.append(filtro('Tipo de comida', Object.entries(COMIDAS), tipo, (k) => { tipo = k; pinta(); }), tira((k) => { dia = k; pinta(); }), el('p', { className: 'p' }, `«Poner» la guarda en ${nomDia(dia)}. Toca la receta para escoger otro día o varios.`));
        const g = el('div', { className: 'recetas' });
        for (const r of RECETAS.filter((x) => x.k === tipo)) { const b = el('button', { className: 'abre' }, foto(r), el('span', {}, r.t, el('small', {}, `${r.m} min`))); b.onclick = () => { ver = r.id; viene = null; sub = 'receta'; ir('comidas', false); }; const p = btn('Poner', () => pon(r, dia, tipo)); p.setAttribute('aria-label', `Poner ${r.t}`); g.append(el('div', { className: 'rec' }, b, p)); }
        v.append(g); return;
      }
      if (sub === 'compras') {
        const w = semana(dia), T = new Map(), marca = st.b.filter((x) => x.w === w[0]);
        for (const k of w) for (const id of Object.values(st.c[k] || {})) for (const [t, q, u] of receta(id).i) { const z = `${t}|${u}`; T.set(z, (T.get(z) || 0) + q); }
        const fila = (t, x, on, fn, quit) => { const f = el('div', { className: 'fila' + (on ? ' si' : '') }); f.append(box(on, t, (b) => { const n = fn(); b.setAttribute('aria-checked', n); f.classList.toggle('si', n); }), el('span', { className: 'liso' }, cap(t)), x); if (quit) f.append(kill(`Quitar ${t}`, quit)); return f; };
        v.append(el('p', { className: 'p' }, 'Sale sola de las comidas de tu semana, para una persona.'));
        if (!T.size && !marca.some((x) => x.a)) v.append(el('p', { className: 'vacio' }, 'Pon comidas en tu semana y aquí sale lo que necesitas.'));
        for (const [z, q] of [...T].sort((a, b) => a[0].localeCompare(b[0], 'es'))) { const [t, u] = z.split('|'); v.append(fila(t, el('small', { className: 'cant' }, `${q}${u ? ` ${u}` : ''}`), marca.some((x) => x.t === z && x.k), () => { const y = st.b.find((x) => x.w === w[0] && x.t === z); if (y) y.k = !y.k; else st.b.push({ t: z, w: w[0], k: true, a: false }); save(); return y ? y.k : true; })); }
        for (const x of marca.filter((y) => y.a)) v.append(fila(x.t, '', x.k, () => { x.k = !x.k; save(); return x.k; }, () => { st.b.splice(st.b.indexOf(x), 1); save(); pinta(); }));
        const i = el('input', { type: 'text', maxLength: 100, placeholder: 'Agregar algo más', 'aria-label': 'Agregar a la lista' }), f = el('form', { className: 'foco masc' }, i, el('button', { className: 'btn' }, 'Agregar')); f.onsubmit = (e) => { e.preventDefault(); const t = i.value.trim().replaceAll('|', ' '); if (!t) return; st.b.push({ t, w: w[0], k: false, a: true }); save(); pinta(); };
        v.append(f); return;
      }
      const va = (k) => { dia = k; pinta(); };
      v.append(tira(va), dos(btn('Semana anterior', () => va(corre(-7)), true), btn('Semana siguiente', () => va(corre(7)), true)), ...deshacer(), ...(semana(dia)[6] >= hoy ? [btn('Llenar mi semana', () => { llenaComidas(dia); pinta(); })] : []), el('h2', {}, cap(nomDia(dia))), platos(dia));
      const n = semana(dia).reduce((q, k) => q + Object.keys(st.c[k] || {}).length, 0); v.append(el('div', { className: 'gana' }, el('div', {}, 'Comidas planeadas', el('span', {}, `${n} de 28`)), barra(n, 28)));
    },
    ejercicios(v) {
      if (sub === 'rutina') {
        const r = rutina(ver); hoja(v, `${r.k} · ${r.m} minutos · ${r.l}`, r.t);
        const caja = el('div'); v.append(el('p', { className: 'p' }, r.n), acc(btn('Empezar', () => { sub = 'sesion'; ir('ejercicios', false); }), abreDias(viene ? 'Cambiar de día' : 'Poner en un día', caja), btn('Otras rutinas', () => { sub = ''; ir('ejercicios', true); }, true)), caja, el('h2', {}, 'Movimientos'));
        v.append(el('ol', { className: 'pasos mov' }, ...r.e.map(([t, c, q]) => el('li', {}, el('strong', {}, t), el('span', {}, c), el('small', {}, `${q} segundos`)))), el('p', { className: 'p' }, 'Muévete a tu ritmo. Si algo te duele o te mareas, para.'));
        const libre = proximos(), k = mejor(libre, peso), puesto = viene && viene.r === r.id ? viene.k : '';
        const va = (q) => { const n = q.filter((x) => ponRutina(r, x)).length; save(); di(n ? `${r.t}, ${lista2(q)}: listo` : 'Ya estaba puesta'); dia = q[0]; sub = ''; viene = null; ir('ejercicios', true); };
        caja.append(escoge({ de: puesto && puesto >= hoy ? puesto : dia > hoy ? dia : k, nota: (q) => { const x = rutinasDe(q)[0], n = cuenta(q)[1]; return x ? corto(x.t.slice(EJ.length), 14) : get(q).s.includes('grabar') ? 'Grabas' : n ? `${n} ${n === 1 ? 'cosa' : 'cosas'}` : ''; }, dice: { k, t: `Te sugiero ${k === hoy ? 'hoy' : `el ${nomDia(k)}`}: ${razon(k)}. Puedes escoger varios.` }, choca: (q) => (rutinasDe(q).some((x) => deTarea(x).id !== r.id) ? `${cap(nomDia(q))} ya tiene otra rutina. Se quedan las dos.` : ''),
          botones: puesto ? [['Mover a', (q) => { if (!q.includes(puesto)) quitaRutina(r, puesto); va(q); }], ['Repetir', va, true]] : [['Poner', va]] }));
        return;
      }
      if (sub === 'sesion') return sesion(v, rutina(ver));
      hoja(v, 'En casa y a tu ritmo', 'Mis ejercicios');
      const w = semana(dia), va = (k) => { dia = k; pinta(); }, n = w.filter((k) => (st.r[k] || []).length || rutinasDe(k).some((x) => x.k)).length, p = w.filter(seMueve).length;
      v.append(tira(va), dos(btn('Semana anterior', () => va(corre(-7)), true), btn('Semana siguiente', () => va(corre(7)), true)), ...deshacer(), el('h2', {}, cap(nomDia(dia))));
      const hoyr = rutinasDe(dia), sueltas = (st.r[dia] || []).filter((x) => !hoyr.some((q) => deTarea(q).id === x));
      for (const x of hoyr) { const r = deTarea(x), a = el('button', { className: 'plato' }, el('span', { className: 'sinfoto' }, svg(DIB.gym)), el('span', {}, el('small', {}, x.k ? 'Hecha' : `${r.m} minutos`), r.t)); a.onclick = () => { ver = r.id; viene = { k: dia, r: r.id }; sub = 'rutina'; ir('ejercicios', false); }; v.append(el('div', { className: 'fplato' }, a, kill(`Quitar ${r.t}`, () => { quitaRutina(r, dia); save(); pinta(); }))); }
      if (sueltas.length) v.append(el('p', { className: 'hecho' }, svg(DIB.habitos), sueltas.map((x) => rutina(x).t).join(', ')));
      if (!hoyr.length && !sueltas.length) v.append(el('p', { className: 'p' }, 'Nada puesto. Escoge una abajo o deja que se llene sola.'));
      if (hoyr.length) v.append(el('p', { className: 'p' }, 'Tócala para empezar o cambiarla de día.'));
      if (w[6] >= hoy) v.append(el('div', { className: 'arma' }, el('h3', {}, '¿Cuántos días quieres moverte?'), filtro('Días para moverte', ['2', '3', '4', '5'].map((x) => [x, x]), vecesMueve, (k) => { vecesMueve = k; pinta(); }), btn('Llenar mi semana', () => { llenaRutinas(dia, +vecesMueve); pinta(); })));
      v.append(el('div', { className: 'gana' }, el('div', {}, 'Tu semana', el('span', {}, `${n} de ${p} ${p === 1 ? 'día' : 'días'}`)), barra(n, p)), el('h2', {}, 'Rutinas'));
      v.append(filtro('Nivel', [...new Set(RUTINAS.map((r) => r.l))].map((l) => [l, l]), nivel, (k) => { nivel = k; pinta(); }));
      for (const r of RUTINAS.filter((x) => x.l === nivel)) { const b = el('button', { className: 'rutina' }, el('em', {}, String(r.m), el('small', {}, 'min')), el('span', {}, r.t, el('small', {}, `${r.k}. ${r.n}`))); b.onclick = () => { ver = r.id; viene = null; sub = 'rutina'; ir('ejercicios', false); }; v.append(b); }
      v.append(el('p', { className: 'p' }), el('p', { className: 'p' }, 'Son para moverte suave en casa. Si tienes una lesión o una condición, pregúntale antes a tu médico.'));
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
  /** Un movimiento a la vez. El tiempo sale del reloj, así no se atrasa si el teléfono va lento. */
  function sesion(v, r) {
    let i = 0, queda = r.e[0][2] * 1000, desde = 0;
    const NS = 'http://www.w3.org/2000/svg', c = el('p', { className: 'ceja' }), t = el('h1', { className: 'cent' }), q = el('p', { className: 'cue' }), n = el('strong', { className: 'cuenta', role: 'timer' }), f = document.createElementNS(NS, 'svg');
    f.setAttribute('viewBox', '0 0 100 100'); f.setAttribute('aria-hidden', 'true'); f.setAttribute('class', 'flor');
    const pe = Array.from({ length: 12 }, (_, k) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M50 50C40 34 42 5 50 3s10 31 0 47z'); p.setAttribute('transform', `rotate(${k * 30} 50 50)`); p.setAttribute('class', 'pe'); f.append(p); return p; });
    const falta = () => (desde ? Math.max(0, queda - (performance.now() - desde)) : queda);
    const dib = () => { const x = falta(), h = 1 - x / (r.e[i][2] * 1000); n.textContent = String(Math.ceil(x / 1000)); pe.forEach((p, k) => p.setAttribute('class', k < Math.round(h * 12) ? 'pe on' : 'pe')); if (desde && x <= 0) va(i + 1, true); };
    const despierta = async (on) => { try { if (on) luz = await navigator.wakeLock.request('screen'); else if (luz) { await luz.release(); luz = null; } } catch { /* sin esto la pantalla se apaga normal */ } };
    const para = () => { queda = falta(); desde = 0; clearInterval(reloj); reloj = 0; b.textContent = 'Seguir'; void despierta(false); };
    const sigue = () => { desde = performance.now(); clearInterval(reloj); reloj = setInterval(() => { if (tab !== 'ejercicios' || sub !== 'sesion' || !f.isConnected) { clearInterval(reloj); void despierta(false); return; } dib(); }, 200); b.textContent = 'Pausa'; void despierta(true); };
    const b = btn('Empezar', () => (desde ? para() : sigue()));
    function va(k, solo) {
      if (k >= r.e.length) { clearInterval(reloj); void despierta(false); const l = (st.r[hoy] ||= []); if (!l.includes(r.id)) l.push(r.id); const x = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => get(mueveDia(hoy, -n)).x.find((y) => y.t === EJ + r.t && !y.k)).find(Boolean); if (x) x.k = true; dia = hoy; save(); sub = ''; ir('ejercicios', true); di('Rutina completa. Te dedicaste tiempo.'); petalos(); return; }
      const iba = solo || desde; i = Math.max(0, k); queda = r.e[i][2] * 1000; desde = 0; c.textContent = `${r.t} · ${i + 1} de ${r.e.length}`; t.textContent = r.e[i][0]; q.textContent = r.e[i][1]; sg.textContent = i === r.e.length - 1 ? 'Terminar' : 'Siguiente'; if (iba) sigue(); dib();
    }
    const sg = btn('Siguiente', () => va(i + 1), true);
    v.append(c, t, q, el('div', { className: 'relojflor' }, f, n), el('div', { className: 'acc trio' }, btn('Anterior', () => va(i - 1), true), b, sg), el('p', { className: 'p cent' }, 'A tu ritmo. Si algo te duele o te mareas, para.'));
    const s = btn('Salir', () => { clearInterval(reloj); void despierta(false); sub = 'rutina'; ir('ejercicios', true); }, true); v.append(el('p', { className: 'cent' }, s)); va(0);
  }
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
  const DE_MENU = { inicio: 'cuadritos', dia: 'calendario', habitos: 'flor', mas: 'lazo' }, DE_BARRA = { inicio: 'cuadritos', calendario: 'calendario', ejercicios: 'pesas', comidas: 'limon', centro: 'tablero', ideas: 'lapiz' };
  const MENU = { inicio: 'Inicio', dia: 'Mi día', habitos: 'Hábitos', mas: 'Más' };
  /* iPad o computadora en horizontal: el cuaderno se abre en dos páginas. En vertical y en el teléfono sigue la hoja sola. */
  const abierto = () => document.documentElement.classList.contains('abierto');
  const BARRA = { inicio: ['inicio', 'Inicio'], calendario: ['dia', 'Calendario'], ejercicios: ['gym', 'Workout'], comidas: ['tazon', 'Meal Planner'], centro: ['centro', 'Command Center'], ideas: ['nota', 'Mis notas'] };
  const deBarra = (t) => ({ dia: 'calendario', habitos: 'centro', mas: 'centro', marcas: 'ideas' })[t] || t;
  let alMarcar = null, ultima = '';
  const titulo = (t, s) => el('div', { className: 'raya' }, pega(s[0]), el('h1', {}, t), pega(s[1]));
  const lamina = (n) => el('img', { className: 'lamina', src: `t/espacio-${n}.webp`, alt: '' });
  /** Lo que ya está puesto para publicar, de hoy en adelante. */
  const porSalir = (n) => Object.keys(st.d).filter((k) => k >= hoy && st.d[k].s.includes('publicar') && !st.d[k].k.includes('publicar')).sort().slice(0, n);
  const diaCorto = (k) => { const d = date(k); return k === hoy ? 'Hoy' : `${DIAS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
  const abreDia = (k) => { dia = k; const n = date(k); mes = new Date(n.getFullYear(), n.getMonth(), 1); ir('calendario', false); };
  const bloque = (cls, i, t, ...k) => el('section', { className: `bloque ${cls}`, 'aria-label': t }, el('h2', {}, pega({ dia: 'calendario', meta: 'meta' }[i]), t), el('div', { className: 'cuerpo' }, ...k));
  function mesChico() {
    const c = el('div', { className: 'chico' }), mv = (n, i, t) => { const b = el('button', { 'aria-label': t }, svg(DIB[i])); b.onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() + n, 1); pinta(); }; return b; };
    const g = el('div', { className: 'chicos' }, ...['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => el('b', { 'aria-hidden': 'true' }, d)));
    const antes = (mes.getDay() + 6) % 7, last = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    for (let i = antes; i--;) g.append(el('i'));
    for (let n = 1; n <= last; n++) {
      const k = `${ym()}-${p2(n)}`, d = get(k), b = el('button', { className: `${k === hoy ? 'hoy' : ''}${won(k) ? ' win' : ''}`, 'aria-label': [`${n} de ${MESES[mes.getMonth()]}`, ...d.s.map((x) => SELLOS[x])].join(', ') }, el('span', {}, String(n)), el('span', { className: 'ptos', 'aria-hidden': 'true' }, ...d.s.map((x) => el('i', { className: x }))), ...montones(k));
      b.onclick = () => abreDia(k); g.append(b);
    }
    while ((g.children.length - 7) % 7) g.append(el('i'));
    c.append(el('div', { className: 'cabeza' }, mv(-1, 'antes', 'Mes anterior'), el('h2', {}, `${MESES[mes.getMonth()]} ${mes.getFullYear()}`), mv(1, 'luego', 'Mes siguiente')), g); return c;
  }
  /** Lo de hoy, corto: marcar, escribir algo nuevo y abrir lo demás en el calendario. */
  function deHoyChico() {
    const c = el('div', { className: 'renglones' }), d = put(hoy);
    const dib = () => {
      const antes = won(hoy), fila = (t, z, on, fn, abre) => { const f = el('div', { className: 'renglon' + (on ? ' si' : '') }), b = el('button', { className: 'txt' }, t); b.onclick = abre; f.append(box(on, t, () => { fn(); save(); dib(); if (won(hoy) && !antes) lista(); }), b, el('small', {}, z)); return f; };
      const l = [...d.x.filter((x) => x.t.trim()).sort((a, b) => (a.z || '99').localeCompare(b.z || '99')).map((x) => { const r = deTarea(x); return fila(r ? r.t : x.t, x.z || (r ? `${r.m} min` : ''), x.k, () => { x.k = !x.k; }, () => { if (!r) return abreDia(hoy); dia = hoy; ver = r.id; viene = { k: hoy, r: r.id }; sub = 'rutina'; ir('ejercicios', false); }); }), ...d.s.map((s) => fila(SELLOS[s], '', d.k.includes(s), () => { d.k = d.k.includes(s) ? d.k.filter((x) => x !== s) : [...d.k, s]; }, () => abreDia(hoy)))];
      const i = el('input', { type: 'text', maxLength: 300, placeholder: l.length ? 'Agregar algo más' : '¿Qué vas a hacer hoy?', 'aria-label': 'Agregar a hoy', enterKeyHint: 'done' }), f = el('form', { className: 'renglon nuevo' }, svg(DIB.mas), i);
      f.onsubmit = (e) => { e.preventDefault(); const t = i.value.trim(); if (!t) return i.blur(); i.value = ''; d.x.push({ t, k: false, z: '' }); save(); dib(); c.querySelector('input').focus(); };
      i.onblur = () => { const t = i.value.trim(); if (t) { i.value = ''; d.x.push({ t, k: false, z: '' }); save(); dib(); } };
      c.replaceChildren(...l, f);
    };
    dib(); return c;
  }
  const DE_ESPACIO = { gym: ['pesas', 'mat', 'agua'], comida: ['limon', 'macaron', 'cafe'], centro: ['tablero', 'camara', 'idea'] };
  const DOS = {
    inicio(a, b) {
      const g = (st.g[ym()] ||= []); while (g.length < 3) g.push({ t: '', k: false, z: '' });
      a.append(titulo(`Mi planner ${mes.getFullYear()}`, DE_TEMA[st.z]), mesChico(), bloque('hoyes', 'dia', 'Hoy', deHoyChico()), bloque('prio', 'meta', 'Mis prioridades', ...g.map((l, i) => linea(l, METAS[i], `Meta ${i + 1}`, save))));
      const hoyc = Object.keys(st.c[hoy] || {}).length, mv = semana(hoy).filter((k) => (st.r[k] || []).length).length, falta = cosas().filter((x) => x.m).length;
      const esp = (n, i, t, x, to) => { const q = btn('Abrir', () => { dia = hoy; sub = ''; viene = hecho = null; ir(to, false); }); q.setAttribute('aria-label', `Abrir ${t}`); q.append(svg(DIB.luego)); const c = el('article', { className: 'espacio' }, el('span', { className: `trio3 malla e-${n}`, 'aria-hidden': 'true' }, ...DE_ESPACIO[n].map((q) => pega(q))), el('div', {}, el('h2', {}, t), el('p', {}, x), q)); c.onclick = (e) => { if (!e.target.closest('button')) q.click(); }; return c; };
      const sale = porSalir(1)[0], idea = st.i.find((x) => !x.k && x.t.trim()), p = el('button', { className: 'sale' }, pega('tripode'), el('strong', {}, 'Próxima publicación'), el('em', {}, sale ? diaCorto(sale) : 'Borrador'), el('span', {}, idea ? idea.t : sale ? 'Escoge qué vas a publicar' : 'Ponle día en tu calendario')); p.onclick = () => { if (sale) abreDia(sale); else { dia = hoy; ir(idea ? 'calendario' : 'ideas', false); } };
      b.append(titulo('Mis espacios', ['brillitos', DE_TEMA[st.z][1]]), esp('gym', 'gym', 'Workout', mv ? `Te moviste ${mv} ${mv === 1 ? 'día' : 'días'} esta semana` : 'Rutinas y progreso', 'ejercicios'), esp('comida', 'tazon', 'Meal Planner', hoyc ? `Hoy: ${hoyc} de 4 comidas` : 'Menú semanal y compras', 'comidas'), esp('centro', 'centro', 'Command Center', falta ? `Te espera${falta === 1 ? ' una cosa' : `n ${falta} cosas`}` : 'Ideas, publicaciones y planificación', 'centro'), p);
    },
    calendario(a, b) { V.inicio(a, pinta); V.dia(b); },
    centro(a, b) {
      hoja(a, 'Ideas, publicaciones y planificación', 'Command Center');
      const t = (i, n, x, to) => tarjeta(i, n, x, to), l = porSalir(4), u = el('div', { className: 'lista' }), n = st.i.filter((x) => !x.k && x.t.trim()).length, m = st.m.filter((x) => x.b.trim()).length;
      for (const k of l) { const q = el('button', {}, svg(DIB.dia), cap(nomDia(k)), el('small', { className: 'cant' }, dias(hoy, k) ? `en ${dias(hoy, k)} ${dias(hoy, k) === 1 ? 'día' : 'días'}` : '')); q.onclick = () => abreDia(k); u.append(q); }
      a.append($('idea') || idea0, el('div', { className: 'vista' }, t('ideas', 'Mis ideas', n ? `${n} por grabar` : 'Lo que quieres grabar', 'ideas'), t('marcas', 'Dónde apliqué', m ? `${m} ${m === 1 ? 'marca' : 'marcas'}` : 'Tus marcas y cómo van', 'marcas'), t('habitos', 'Hábitos', 'Tu flor de la semana', 'habitos'), t('tapa', 'Mi planner', 'Portada, copia y acceso', 'mas')), el('h2', {}, 'Lo que sale pronto'), l.length ? u : el('p', { className: 'p' }, 'Todavía no hay nada puesto. Marca «Publicar» en tu calendario o deja que el mes se llene solo.'), btn('Abrir mi calendario', () => ir('calendario', true), true));
      const p = el('section', { className: 'panel', 'aria-label': 'Hoy' }), todo = () => panelDe(p, todo); b.append(p); todo();
    },
    ideas(a, b) { V.ideas(a); a.querySelector('.banner').after($('idea') || idea0); V.marcas(b); }
  };
  DOS.dia = DOS.calendario; DOS.marcas = DOS.ideas;
  /** Dónde se parte cada hoja: lo que va a la página derecha empieza aquí. */
  function corta(a) {
    const k = [...a.children], h = k.map((x, i) => (x.tagName === 'H2' ? i : -1)).filter((i) => i > 0), de = (q) => k.findIndex((x) => x.matches(q));
    if (tab === 'habitos') return k.indexOf(a.querySelectorAll('.hab')[2]);
    if (tab === 'mas') return h[0];
    if (tab === 'comidas') return sub === 'recetas' ? de('.recetas') : sub === 'receta' ? h[h.length - 1] : sub === 'compras' ? de('.fila,.vacio,.masc') : h[0];
    return sub === 'sesion' ? de('.relojflor') : h[h.length - 1];
  }
  const idea0 = $('idea');
  function dosPaginas() {
    const v = $('vista'), clave = tab + sub + ver, antes = ultima === clave ? [...v.querySelectorAll('.pag')].map((p) => p.scrollTop) : [], a = el('div', { className: `pag izq ${tab}` }), b = el('div', { className: `pag der ${tab}` });
    v.replaceChildren(a, b); ultima = clave;
    if (DOS[tab]) DOS[tab](a, b);
    else {
      V[tab](a); const n = corta(a); if (n > 0) b.append(...[...a.children].slice(n));
      if (tab === 'comidas' && sub !== 'receta') a.append(lamina('comida')); if (sub === 'sesion' || sub === 'rutina') a.append(lamina('gym'));
    }
    // Si la hoja es larga, las ramas y ondas de abajo se quitan para que nada quede escrito encima.
    [a, b].forEach((p, i) => { p.classList.toggle('largo', p.scrollHeight > p.clientHeight + 4); p.scrollTop = antes[i] || 0; });
  }
  function pinta() {
    alMarcar = null; $('marcad').hidden = tab !== 'inicio';
    if (!abierto() && (tab === 'calendario' || tab === 'centro')) tab = 'inicio';
    $('marca').textContent = st.y.trim() ? `El planner de ${st.y.trim()}` : 'Mi planner';
    for (const b of $('menu').children) b.setAttribute('aria-current', b.dataset.t === (MENU[tab] ? tab : 'mas'));
    for (const b of $('barra').children) b.setAttribute('aria-current', b.dataset.t === deBarra(tab));
    [...$('meses').children].forEach((b, i) => b.setAttribute('aria-current', i === mes.getMonth()));
    if (abierto()) return dosPaginas();
    if (idea0.nextElementSibling !== $('meses')) $('meses').before(idea0);
    const m = $('meses'), b = m.children[mes.getMonth()]; if (m.scrollWidth > m.clientWidth) m.scrollLeft = b.offsetLeft - m.offsetLeft - 60;
    const v = $('vista'); v.replaceChildren(); V[tab](v);
  }
  // Se abre en dos páginas desde 960 px de ancho, acostado. Si está escribiendo, espera: el teclado no debe cambiarle la hoja.
  const acostado = matchMedia('(min-width:960px) and (min-aspect-ratio:11/10) and (min-height:560px)');
  function gira() {
    if (acostado.matches === abierto()) return;
    if (!$('dentro').hidden && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox') return document.activeElement.addEventListener('blur', () => setTimeout(gira, 250), { once: true });
    document.documentElement.classList.toggle('abierto', acostado.matches); if (!$('dentro').hidden) pinta();
  }
  acostado.addEventListener('change', gira);
  const ORDEN = ['inicio', 'calendario', 'dia', 'habitos', 'mas', 'ejercicios', 'comidas', 'centro', 'ideas', 'marcas'];
  function pasa(atras) { const v = $('vista'); v.classList.remove('pasa', 'vuelve'); void v.offsetWidth; v.classList.add(atras ? 'vuelve' : 'pasa'); }
  function ir(t, atras = ORDEN.indexOf(t) < ORDEN.indexOf(tab)) { tab = t; pinta(); pasa(atras); scrollTo(0, 0); }
  function nombre() { const y = st.y.trim(); $('tapanom').textContent = $('primnom').textContent = y; $('forronom').textContent = y || 'mí'; $('medida').textContent = st.y || $('nombre').placeholder; }
  for (const a of document.querySelectorAll('.aros')) for (let i = 0; i < 13; i++) a.append(el('b'));
  $('cerrar').append(svg(DIB.tapa));
  const herraje = (t, n) => `h/${t}-${n}.webp`, cub = () => PORTADAS[st.u], miBroche = () => st.q || (cub() ? cub()[2] : DE_BROCHE[st.z]), miMarca = () => st.l || (cub() ? cub()[3] : DE_MARCA[st.z]);
  let parte = 'z';
  /** Lo que se escoge en la entrada: portada, broche o marcapáginas. */
  function escoges() {
    const c = $('temas'); c.replaceChildren(); c.dataset.v = parte; c.setAttribute('aria-label', { z: 'Portada y color', q: 'Broche', l: 'Marcapáginas' }[parte]);
    for (const b of $('elige').children) b.setAttribute('aria-pressed', b.dataset.v === parte);
    if (parte === 'z') for (const [k, [t, z]] of Object.entries(PORTADAS)) {
      const b = el('button', { role: 'radio', 'aria-label': `Portada ${t.toLowerCase()}` }, el('img', { src: `k/${k}-m.webp`, alt: '', draggable: false }));
      b.className = 'foto'; b.dataset.c = k; b.onclick = () => { st.u = k; st.z = z; save(); tema(); }; c.append(b);
    }
    for (const [k, t] of Object.entries({ z: TEMAS, q: BROCHES, l: MARCAS }[parte])) {
      const b = el('button', { role: 'radio', 'aria-label': `${{ z: 'Portada', q: 'Broche', l: 'Marcapáginas' }[parte]} ${t.toLowerCase()}` }, parte === 'z' ? pega(DE_TEMA[k][0]) : el('img', { src: herraje(parte === 'q' ? 'b' : 'm', k), alt: '', draggable: false }));
      b.className = 'malla'; b.dataset.c = k; if (parte === 'z') b.dataset.tema = k; b.onclick = () => { st[parte] = k; if (parte === 'z') st.u = ''; save(); tema(); }; c.append(b);
    }
    tema(); const on = c.querySelector('[aria-checked=true]'); if (on) c.scrollLeft = on.offsetLeft - c.clientWidth / 2 + on.clientWidth / 2;
  }
  for (const b of $('elige').children) b.onclick = () => { parte = b.dataset.v; escoges(); };
  function tema() {
    document.documentElement.dataset.tema = st.z; $('libro').classList.toggle('foto', !!st.u); $('portada').hidden = !st.u; if (st.u) $('portada').src = `k/${st.u}.webp`; ['ps1', 'ps2'].forEach((n, i) => { $(n).src = `s/${DE_TEMA[st.z][i + 1]}.webp`; }); $('broche').src = herraje('b', miBroche()); $('marcap').src = $('marcad').src = herraje('m', miMarca()); $('nombre').value = st.y; $('tapaanio').textContent = $('primanio').textContent = mes.getFullYear(); $('primmes').textContent = cap(MESES[mes.getMonth()]); $('primhoy').textContent = `Hoy es ${DIAS[now.getDay()].toLowerCase()} ${now.getDate()}`; nombre();
    for (const b of $('temas').children) b.setAttribute('aria-checked', b.dataset.c === { z: st.u || st.z, q: miBroche(), l: miMarca() }[parte]);
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--f').trim();
  }
  escoges();
  for (const [k, [i, t]] of Object.entries(BARRA)) { const b = el('button', { 'aria-label': t }, pega(DE_BARRA[k]), el('span', {}, t)); b.dataset.t = k; b.onclick = () => { if (k !== deBarra(tab)) dia = hoy; sub = ''; viene = hecho = null; ir(k); }; $('barra').append(b); }
  for (const [k, t] of Object.entries(MENU)) { const b = el('button', {}, pega(DE_MENU[k]), t); b.dataset.t = k; b.onclick = () => { if (k !== tab) dia = hoy; sub = ''; viene = hecho = null; ir(k); }; $('menu').append(b); }
  MESES.forEach((n, i) => { const b = el('button', { 'aria-label': cap(n) }, n.slice(0, 3).toUpperCase()); b.onclick = () => { const a = i < mes.getMonth(); mes = new Date(mes.getFullYear(), i, 1); if (abierto()) { if (deBarra(tab) === 'calendario') dia = `${ym()}-01`; return ir(tab === 'inicio' ? 'inicio' : 'calendario', a); } ir('inicio', a); $('mesn').scrollIntoView(); }; $('meses').append(b); });
  $('nombre').oninput = () => { st.y = $('nombre').value; nombre(); save(); };
  $('color').onclick = () => { const l = Object.keys(TEMAS); st.z = l[(l.indexOf(st.z) + 1) % l.length]; save(); tema(); const y = scrollY; pinta(); scrollTo(0, y); };
  $('idea').onsubmit = (e) => { e.preventDefault(); const i = $('ideain'), t = i.value.trim(); if (!t) return; st.i.unshift({ t, f: TIPOS[0], k: false }); save(); i.value = ''; i.blur(); di('Guardada en Mis ideas'); if (tab === 'ideas' || abierto()) pinta(); else if (tab === 'inicio') { const y = scrollY; pinta(); scrollTo(0, y); } };
  function abrir(ya) {
    const listo = () => { $('tapa').hidden = true; $('tapa').classList.remove('abre'); $('dentro').hidden = $('menu').hidden = false; gira(); pinta(); scrollTo(0, 0); };
    try { sessionStorage.setItem(KEY, '1'); } catch { /* sin memoria, se abre igual */ }
    if (ya || matchMedia('(prefers-reduced-motion:reduce)').matches) return listo();
    $('tapa').classList.add('abre'); setTimeout(listo, 1400);
  }
  $('libro').onclick = $('abrir').onclick = () => window.PLANNER.entra && window.PLANNER.entra(() => abrir());
  const cierra = $('cerrar').onclick = () => { try { sessionStorage.removeItem(KEY); } catch { /* nada */ } $('dentro').hidden = $('menu').hidden = true; $('tapa').hidden = false; $('tapa').classList.remove('abre'); tema(); scrollTo(0, 0); };
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!/\/planner\/?$/.test(location.pathname) || /\/tarjetas\//.test(location.pathname)) history.replaceState(null, '', document.baseURI);
  // Pone al día la copia guardada del sitio, para que la próxima vez /planner/ abra directo.
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
  const pon = (v) => { st = v; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sigue en tu acceso */ } tema(); if (!$('dentro').hidden) pinta(); };
  Object.assign(app, { ver: () => st, lee: read, pon, di, cierra, abrir, vacia: () => { st = read(null); try { localStorage.removeItem(KEY); } catch { /* nada */ } } });
  gira(); warn(); tema();
  /** Si ya entró y solo recargó la página, sigue adentro. */
  app.listo = (ya) => { let vio = false; try { vio = sessionStorage.getItem(KEY) === '1'; } catch { /* nada */ } if (vio && ya) abrir(true); };
})();
