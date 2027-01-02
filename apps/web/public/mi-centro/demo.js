// Lo que se puede tocar en la página de venta: una copia pequeña de Mi Centro con datos de ejemplo. No guarda ni envía nada.
(() => {
  const $ = (q, r = document) => r.querySelector(q);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
  const add = (p, ...k) => { p.append(...k); return p; };
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const star = () => { const s = $('.star').cloneNode(true); return s; };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  const phone = $('#demo'), tip = $('#tip'), list = [...document.querySelectorAll('#list button')];
  let name = '', stop = () => undefined, view = 'casa';
  const body = el('div', 'd-in'), back = el('button', 'd-back', '‹ Inicio');
  const did = (k) => { const b = list.find((x) => x.dataset.go === k); if (b) { b.classList.add('ok'); b.setAttribute('aria-label', `${b.textContent}, hecho`); } };

  /* Inicio del teléfono: su nombre y las partes */
  function casa() {
    const hi = el('h3', '', name ? `Hola, ${name}` : 'Hola'), who = el('input', 'd-who'), day = el('button', 'd-glass d-day'), grid = el('div', 'd-apps');
    Object.assign(who, { id: 'who', type: 'text', maxLength: 18, value: name, placeholder: 'Escribe tu nombre', autocomplete: 'off' }); who.setAttribute('aria-label', '¿Cómo te llamas?');
    who.oninput = () => { name = who.value.trim(); hi.textContent = name ? `Hola, ${name}` : 'Hola'; };
    who.onchange = () => { const n = $('#f [name=name]'); if (n && !n.value) n.value = name; };
    add(day, el('span', 'd-sm', '¿Qué hago ahora?'), el('b', 'd-big', 'Graba: cómo ordeno mis tomas'), el('span', 'd-sm', '20 minutos ›')); day.onclick = () => go('hoy');
    for (const k of ['mes', 'guion', 'post', 'oferta']) { const b = el('button', 'd-app'), g = add(el('span', 'd-glass'), icon(V[k][2])); add(b, g, el('span', '', V[k][0])); b.onclick = () => go(k); grid.append(b); }
    add(body, hi, who, day, grid);
  }

  /* Hoy */
  const TASKS = { 10: [['Publica', 'Mi rutina de 10 minutos', 'El video, el texto y la fecha ya están listos.'], ['Contesta', 'Café Ejemplo', 'Te escribió hace dos días.']], 20: [['Graba', 'Cómo ordeno mis tomas', 'Tres tomas, con el guion encima de la cámara.'], ['Escribe', 'Lo que llevo en mi bolso', 'Ya tienes el gancho.']], 60: [['Edita', 'Mi escritorio antes y después', 'Las tomas ya están en orden.'], ['Graba varios', 'Tres videos seguidos', 'Misma ropa y misma luz.']] };
  let mins = 20, done = 0; const turn = { 10: 0, 20: 0, 60: 0 };
  function hoy() {
    const h = new Date().getHours();
    const hi = el('h3', '', `${h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}${name ? `, ${name}` : ''}`);
    const card = el('div', 'd-card'), row = el('div', 'd-row'), out = el('div');
    const show = () => {
      const t = TASKS[mins][turn[mins] % 2], next = el('button', 'd-b dark wide', 'Ya lo hice'), other = el('button', 'd-b wide', 'Otra cosa');
      next.onclick = () => { done = Math.min(5, done + 1); turn[mins]++; show(); week(); tip.textContent = done < 5 ? 'Siempre te enseña una sola cosa a la vez.' : 'Semana completa. Así se siente cerrar todo.'; };
      other.onclick = () => { turn[mins]++; show(); };
      out.replaceChildren(el('p', 'mini', t[0]), el('b', 'd-big', t[1]), el('p', 'd-sm', t[2]), next, other);
      out.firstChild.style.marginTop = '14px';
    };
    const opts = [[10, '10 min'], [20, '20 min'], [60, '1 hora']].map(([n, l]) => { const b = el('button', 'd-b', l); b.onclick = () => { mins = n; press(opts, b); show(); }; b.setAttribute('aria-pressed', String(n === mins)); return b; });
    const wk = el('div', 'd-card'), txt = el('p', 'd-sm'), bar = el('div', 'd-prog'), fill = el('i');
    const week = () => { fill.style.width = `${done * 20}%`; txt.textContent = `${done} de 5 hechas`; };
    add(card, el('p', 'mini', '¿Cuánto tiempo tienes?'), add(row, ...opts), out); row.style.marginTop = '9px'; show();
    add(wk, el('p', 'mini', 'Tu semana'), add(bar, fill), txt); week();
    add(body, hi, card, wk);
  }

  /* Mes: se toca un post y luego el día nuevo */
  const C = ['#f1e7d8', '#a9c8ea', '#13285a', '#f3c9d3', '#d9c3a5'];
  const posts = { 5: 0, 7: 1, 12: 2, 14: 3, 19: 4, 21: 1 };
  function mes() {
    const card = el('div', 'd-card'), cal = el('div', 'd-cal'); let sel = 0;
    const draw = (focus) => {
      cal.classList.toggle('pick', Boolean(sel));
      cal.replaceChildren(...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => el('span', '', x)), ...Array.from({ length: 4 }, () => el('span')));
      for (let d = 1; d <= 31; d++) {
        const b = el('button', `${d in posts ? 'has' : ''}${sel === d ? ' on' : ''}`, String(d));
        b.setAttribute('aria-label', d in posts ? `${d} de enero, con un post${sel === d ? ', elegido' : ''}` : `${d} de enero${sel ? ', mover aquí' : ''}`);
        if (d in posts) { const i = el('i'); i.style.background = C[posts[d]]; b.append(i); }
        b.onclick = () => {
          if (d in posts) { sel = sel === d ? 0 : d; tip.textContent = sel ? 'Ahora toca el día nuevo.' : 'Toca un post para moverlo.'; }
          else if (sel) { posts[d] = posts[sel]; delete posts[sel]; tip.textContent = `Listo: pasó del ${sel} al ${d} de enero.`; sel = 0; did('mes'); }
          else tip.textContent = 'Toca primero uno de los posts.';
          draw(d);
        };
        cal.append(b);
        if (focus === d) b.focus({ preventScroll: true });
      }
    };
    draw(); add(card, cal); add(body, el('h3', '', 'Enero'), card); card.style.padding = '10px 8px';
  }

  /* Guion: el teleprompter de verdad avanza por tiempo */
  function guion() {
    const cam = el('div', 'd-cam'), txt = el('div', 'd-txt'), sp = el('label', 'd-sp', 'Velocidad'), r = el('input'), go = el('button', 'd-b pink wide', 'Empezar');
    for (const l of ['Diez minutos. Es lo único que tengo.', 'Me levanto, pongo el café y abro la ventana.', 'Con esa luz grabo todo.', 'Y si sale movido, lo repito una vez y ya.', '¿Tú cuánto tiempo tienes?']) txt.append(el('p', '', l));
    Object.assign(r, { type: 'range', min: 15, max: 70, value: 34 });
    let y = 0, last = 0, id = 0;
    const halt = (l) => { cancelAnimationFrame(id); id = 0; go.textContent = l; };
    const step = (t) => {
      if (y > 12) did('guion');
      y += last ? Math.min(t - last, 100) / 1000 * r.value : 0; last = t;
      txt.style.transform = `translateY(${-y}px)`;
      if (y >= txt.offsetHeight - 50) { halt('Otra vez'); y = 0; return; }
      id = requestAnimationFrame(step);
    };
    go.onclick = () => { if (id) return halt('Seguir'); last = 0; go.textContent = 'Pausar'; id = requestAnimationFrame(step); };
    stop = () => cancelAnimationFrame(id);
    add(body, el('h3', '', 'Graba sin memorizar'), add(cam, el('i', 'd-line'), txt), add(sp, r), go);
  }

  /* Post: su frase y su color */
  let phrase = '', tone = 1;
  function post() {
    const p = el('div', 'd-post'), b = el('b'), card = el('div', 'd-card'), sw = el('div', 'd-sw'), inp = el('input');
    const draw = () => { b.textContent = phrase || 'Tu frase aquí'; b.style.fontSize = b.textContent.length > 26 ? '22px' : ''; p.style.background = C[tone]; p.style.color = tone === 2 ? '#fff' : ''; };
    Object.assign(inp, { type: 'text', maxLength: 42, value: phrase, placeholder: 'Escribe una frase' }); inp.setAttribute('aria-label', 'Frase del post');
    inp.oninput = () => { phrase = inp.value.trim(); draw(); if (phrase) did('post'); };
    const all = [['Crema', 0], ['Azul cielo', 1], ['Azul marino', 2], ['Rosa', 3]].map(([l, i]) => { const s = el('button'); s.style.background = C[i]; s.setAttribute('aria-label', l); s.setAttribute('aria-pressed', String(i === tone)); s.onclick = () => { tone = i; press(all, s); draw(); }; return s; });
    const sig = el('small', '', name ? `Por ${name}` : 'Por ti'); add(p, b, sig, star()); draw();
    add(body, el('h3', '', 'Haz tu post'), p, add(card, inp, add(sw, ...all)));
  }

  /* Ofertas: se lee el mensaje de una marca */
  function oferta() {
    const card = el('div', 'd-card'), msg = el('p', 'd-msg'), go = el('button', 'd-b dark wide', 'Leer la oferta'), got = el('div', 'd-got');
    [['¡Hola! Somos '], ['Café Ejemplo', 1], ['. Queremos '], ['2 videos', 1], [' por '], ['$200', 1], [', para usarlos en '], ['anuncios por 6 meses', 1], ['. Pagamos '], ['30 días después', 1], [' de la entrega.']].forEach(([t, m]) => msg.append(m ? el('mark', '', t) : t));
    go.onclick = () => {
      card.classList.add('read'); go.remove(); did('oferta');
      got.replaceChildren(...[['Pago', '$200'], ['Videos', '2'], ['Cada video', '$100'], ['Anuncios', '6 meses'], ['Te pagan', 'En 30 días'], ['Exclusividad', 'No lo dice']].map(([a, c], i) => { const d = add(el('div'), el('span', '', a), el('b', '', c)); d.style.animationDelay = `${i * 90}ms`; return d; }));
      tip.textContent = 'También te avisa lo que la marca no dijo.';
    };
    got.setAttribute('aria-live', 'polite');
    add(body, el('h3', '', '¿Qué te están pidiendo?'), add(card, el('p', 'mini', 'Mensaje de una marca'), msg, go, got));
  }

  const icon = (path) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), d = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); d.setAttribute('d', path); s.append(d); return s; };
  const V = {
    casa: ['Inicio', casa, '', 'Toca el teléfono. Es una demostración con datos de ejemplo.'],
    hoy: ['Hoy', hoy, '', 'Escoge cuánto tiempo tienes y te dice qué toca.'],
    mes: ['Mes', mes, 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4M8 14h2M14 14h2M8 17h2', 'Toca un post y luego el día nuevo para moverlo.'],
    guion: ['Grabar', guion, 'M4 6h16v12H4zM10 9.5v5l4.5-2.5z', 'El guion avanza solo encima de tu cámara.'],
    post: ['Post', post, 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15 9h.01', 'Escribe tu frase y cambia el color.'],
    oferta: ['Ofertas', oferta, 'M3.5 6h17v12.5h-17zM4 7l8 6 8-6', 'Lee el mensaje de una marca y saca lo importante.']
  };
  const go = (k) => {
    stop(); stop = () => undefined; view = k; phone.classList.toggle('in', k !== 'casa'); back.hidden = k === 'casa';
    body.replaceChildren(); body.scrollTop = 0; V[k][1](); tip.textContent = V[k][3];
  };
  back.onclick = () => go('casa');
  phone.replaceChildren(add(el('div', 'd-bar'), el('span', '', '10:24'), back), body); go('casa');
  for (const b of list) b.onclick = () => { go(b.dataset.go); if (innerWidth < 700) phone.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); };

  /* Fotos que se abren */
  const tiles = [...document.querySelectorAll('#trae button')];
  for (const b of tiles) b.onclick = () => { const on = b.getAttribute('aria-expanded') !== 'true'; tiles.forEach((x) => x.setAttribute('aria-expanded', String(on && x === b))); };

  /* Equipo */
  const faces = [...document.querySelectorAll('#faces button')];
  for (const b of faces) b.onclick = () => { press(faces, b); $('#bub').textContent = b.dataset.say; };

  /* Botón de comprar: sale al bajar y se quita al llegar al formulario */
  const bar = $('#bar'), seen = { hero: true, buy: false };
  const look = new IntersectionObserver((l) => { for (const e of l) seen[e.target.id === 'comprar' ? 'buy' : 'hero'] = e.isIntersecting; bar.hidden = seen.hero || seen.buy; });
  look.observe($('.hero')); look.observe($('#comprar'));
})();
