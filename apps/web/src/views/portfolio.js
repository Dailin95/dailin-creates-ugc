import { sb } from '../supabase.js';
import { esc, $, toast } from '../ui.js';
import { crudView } from '../crud.js';

export async function portfolioEditor(root, q) {
  if (q === 'items') return crudView(root, 'portfolio_items', '');
  const { data: s } = await sb.from('portfolio_settings').select('*').maybeSingle();
  const v = s || {};
  const soc = v.socials || {};
  const pubUrl = location.origin + location.pathname + '#/';
  root.innerHTML = `<div class="kicker">Portfolio</div><h1>Portfolio <i>público</i></h1>
    <p class="lead">Lo que publiques aquí lo ve cualquiera en tu enlace. Solo se muestran las piezas marcadas como publicadas.</p>
    <div class="row"><form class="card" id="f">
      <label class="f"><span>Nombre público</span><input name="display_name" value="${esc(v.display_name)}"></label>
      <label class="f"><span>Titular</span><input name="headline" value="${esc(v.headline)}"></label>
      <label class="f"><span>Bio</span><textarea name="bio">${esc(v.bio)}</textarea></label>
      <label class="f"><span>Correo de contacto</span><input name="contact_email" type="email" value="${esc(v.contact_email)}"></label>
      <label class="f"><span>Instagram</span><input name="instagram" value="${esc(soc.instagram)}"></label>
      <label class="f"><span>TikTok</span><input name="tiktok" value="${esc(soc.tiktok)}"></label>
      <label class="f chk"><input name="is_published" type="checkbox"${v.is_published ? ' checked' : ''}><span>Portfolio publicado</span></label>
      <div class="err" id="err"></div>
      <div class="acts"><button class="btn pink" type="submit">Guardar</button><a class="btn ghost" href="#/app/portfolio_items">Gestionar piezas</a></div>
    </form>
    <section class="card"><h2>Tu enlace público</h2><p class="lead" style="word-break:break-all">${esc(pubUrl)}</p>
      <div class="acts"><a class="btn" href="#/" target="_blank" rel="noopener">Ver como visitante</a><button class="btn ghost" id="cp">Copiar enlace</button></div></section></div>`;
  $('#cp', root).onclick = async () => { await navigator.clipboard?.writeText(pubUrl); toast('Enlace copiado'); };
  $('#f', root).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const text = (n) => f[n].value.trim() || null;
    const { error } = await sb.from('portfolio_settings').upsert({
      display_name: text('display_name'), headline: text('headline'), bio: text('bio'), contact_email: text('contact_email'),
      socials: { instagram: f.instagram.value.trim(), tiktok: f.tiktok.value.trim() }, is_published: f.is_published.checked,
    }, { onConflict: 'owner_id' });
    if (error) { $('#err', root).textContent = error.message; return; }
    toast('Portfolio guardado');
  };
}

export async function publicPortfolio(root) {
  root.innerHTML = '<div class="pub"><p class="lead">Cargando…</p></div>';
  const [{ data: s }, { data: items }] = await Promise.all([
    sb.from('portfolio_settings').select('*').eq('is_published', true).limit(1).maybeSingle(),
    sb.from('portfolio_items').select('*').eq('is_published', true).order('sort_order'),
  ]);
  if (!s) {
    root.innerHTML = `<div class="pub"><div class="halo"></div><div class="brand"><span class="logo">d</span>Dailin Creates</div><h1 style="margin-top:40px">Portfolio <i>en construcción</i></h1><p class="lead">Muy pronto verás aquí mi trabajo.</p><p style="margin-top:28px"><a class="btn ghost" href="#/login">Entrar</a></p></div>`;
    return;
  }
  const ids = (items || []).map((i) => i.cover_asset_id).filter(Boolean);
  const { data: assets } = ids.length ? await sb.from('media_assets').select('id,path,mime_type').in('id', ids) : { data: [] };
  const media = (it) => {
    const a = (assets || []).find((x) => x.id === it.cover_asset_id);
    if (!a) return 'Sin portada';
    const url = sb.storage.from('portfolio').getPublicUrl(a.path).data.publicUrl;
    return a.mime_type?.startsWith('video') ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : `<img src="${esc(url)}" alt="${esc(it.title)}" loading="lazy">`;
  };
  const soc = s.socials || {};
  const link = (h, base) => h ? `<a href="${base}${esc(h.replace(/^@/, ''))}" target="_blank" rel="noopener">${esc(h)}</a>` : '';
  root.innerHTML = `<div class="pub"><div class="halo"></div>
    <div class="top"><div class="brand"><span class="logo">d</span>${esc(s.display_name || 'Dailin Creates')}</div><a class="btn ghost" href="#/login" style="min-height:40px;padding:0 16px">Entrar</a></div>
    <h1>${esc(s.headline || s.display_name || '')}</h1>
    ${s.bio ? `<p class="lead" style="font-size:18px;max-width:640px">${esc(s.bio)}</p>` : ''}
    <p style="margin-top:14px;display:flex;gap:16px;flex-wrap:wrap;font-weight:700">${s.contact_email ? `<a href="mailto:${esc(s.contact_email)}">${esc(s.contact_email)}</a>` : ''}${link(soc.instagram, 'https://instagram.com/')}${link(soc.tiktok, 'https://tiktok.com/@')}</p>
    <div class="works">${(items || []).length ? items.map((it) => `<article class="work"><div class="m">${media(it)}</div><div class="b"><b>${esc(it.title)}</b><div class="m" style="aspect-ratio:auto;display:block;background:none;margin-top:2px;font-size:13px;color:var(--mute)">${esc([it.brand_name, it.category].filter(Boolean).join(' · '))}</div>${it.description ? `<p style="font-size:14px;margin-top:6px">${esc(it.description)}</p>` : ''}</div></article>`).join('') : '<div class="empty" style="grid-column:1/-1">Pronto habrá trabajos publicados aquí.</div>'}</div></div>`;
}
