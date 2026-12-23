import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ACCOUNT_STATUS, PLATFORMS, cleanHandle, loadAccounts, platformName, profileUrl, type Account } from '../lib/accounts';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import './cuentas.css';

type Form = { id: string | null; brand: string; newBrand: string; platform: string; handle: string; display_name: string; bio: string; status: string; notes: string };
type Due = { id: string; title: string; starts_at: string; account_id: string };
const NEW = 'nueva';
const BLANK: Form = { id: null, brand: '', newBrand: '', platform: 'tiktok', handle: '', display_name: '', bio: '', status: 'planned', notes: '' };

/** Todas tus cuentas de redes, separadas por marca. */
export function Cuentas() {
  const toast = useToast();
  const [list, setList] = useState<Account[] | null>(null);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [due, setDue] = useState<Due[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const [a, b, c] = await Promise.all([
        loadAccounts(),
        supabase.from('brands').select('id,name').order('name'),
        supabase.from('calendar_items').select('id,title,starts_at,account_id').not('account_id', 'is', null).eq('done', false).gte('starts_at', start.toISOString()).order('starts_at')
      ]);
      const bad = b.error ?? c.error;
      if (bad) throw new Error(bad.message);
      setList(a);
      setBrands((b.data ?? []) as { id: string; name: string }[]);
      setDue((c.data ?? []) as Due[]);
      setError('');
    } catch {
      setError('No pude cargar tus cuentas. Revisa tu internet y toca «Actualizar» arriba.');
    }
  }, []);
  useEffect(() => void load(), [load]);

  const groups = useMemo(() => {
    const m = new Map<string, Account[]>();
    for (const a of list ?? []) {
      const k = a.brand?.name ?? '';
      m.set(k, [...(m.get(k) ?? []), a]);
    }
    return [...m].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, 'es')));
  }, [list]);

  function open(f: Form) {
    setForm(f);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form || busy) return;
    const handle = cleanHandle(form.handle);
    if (!handle) return toast('Escribe el usuario de la cuenta.', 'error');
    setBusy(true);
    try {
      let brand_id: string | null = form.brand || null;
      if (form.brand === NEW) {
        const name = form.newBrand.trim();
        const same = brands.find((b) => b.name.toLowerCase() === name.toLowerCase());
        if (same) brand_id = same.id;
        else {
          const { data, error: e1 } = await supabase.from('brands').insert({ name, stage: 'active' }).select('id').single();
          if (e1) throw e1;
          brand_id = (data as { id: string }).id;
          // Si lo siguiente falla, al reintentar no se crea la marca otra vez.
          setBrands((x) => [...x, { id: brand_id as string, name }]);
        }
      }
      const row = { brand_id, platform: form.platform, handle, display_name: form.display_name.trim() || null, bio: form.bio.trim() || null, status: form.status, notes: form.notes.trim() || null };
      const { error: e2 } = form.id ? await supabase.from('social_accounts').update(row).eq('id', form.id) : await supabase.from('social_accounts').insert(row);
      if (e2) {
        toast(e2.code === '23505' ? `Ya tienes @${handle} en ${platformName(form.platform)}.` : 'No se pudo guardar la cuenta.', 'error');
        return;
      }
      toast('Cuenta guardada');
      setForm(null);
      await load();
    } catch {
      toast('No se pudo guardar la cuenta.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function status(a: Account, v: string) {
    setList((x) => x?.map((y) => (y.id === a.id ? { ...y, status: v } : y)) ?? x);
    const { error: e } = await supabase.from('social_accounts').update({ status: v }).eq('id', a.id);
    if (e) {
      toast('No se pudo cambiar el estado.', 'error');
      await load();
    }
  }

  async function remove(a: Account) {
    if (!window.confirm(`¿Borrar @${a.handle} del Centro? Tu cuenta de ${platformName(a.platform)} no se borra. Sus fechas se quedan en el calendario, sin cuenta.`)) return;
    const { error: e } = await supabase.from('social_accounts').delete().eq('id', a.id);
    toast(e ? 'No se pudo borrar.' : 'Cuenta borrada del Centro', e ? 'error' : undefined);
    await load();
  }

  const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  return (
    <>
      <h1 className="h1">Cuentas</h1>
      <p className="lead">Tus cuentas y las que abres para cada marca. Cada una con sus fechas.</p>
      {error && <div className="error" role="alert">{error}</div>}
      {!form && <button type="button" className="btn pink" onClick={() => open(BLANK)}>Añadir cuenta</button>}

      {form && (
        <form className="card form" onSubmit={save}>
          <h2>{form.id ? 'Editar cuenta' : 'Añadir cuenta'}</h2>
          <label>
            ¿De quién es?
            <select value={form.brand} onChange={(e) => set({ brand: e.target.value })}>
              <option value="">Mía</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              <option value={NEW}>+ Marca nueva</option>
            </select>
          </label>
          {form.brand === NEW && (
            <label>
              Nombre de la marca
              <input required value={form.newBrand} onChange={(e) => set({ newBrand: e.target.value })} />
            </label>
          )}
          <label>
            Red
            <select value={form.platform} onChange={(e) => set({ platform: e.target.value })}>
              {PLATFORMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label>
            Usuario
            <input required autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@usuario o enlace del perfil" value={form.handle} onChange={(e) => set({ handle: e.target.value })} />
          </label>
          <label>
            Estado
            <select value={form.status} onChange={(e) => set({ status: e.target.value })}>
              {ACCOUNT_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label>
            Nombre del perfil
            <input value={form.display_name} onChange={(e) => set({ display_name: e.target.value })} />
          </label>
          <label>
            Bio
            <textarea rows={2} value={form.bio} onChange={(e) => set({ bio: e.target.value })} />
          </label>
          <label>
            Reglas y notas
            <textarea rows={3} placeholder="Qué pide la marca para esta cuenta" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
          <p className="muted">No escribas contraseñas aquí.</p>
          <div className="actions">
            <button className="btn pink" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </form>
      )}

      {!list && !error && <div className="skeleton" />}
      {list?.length === 0 && !form && <div className="empty">Aún no tienes cuentas aquí. Añade la tuya o la de una marca.</div>}

      {groups.map(([name, accounts]) => (
        <section key={name || 'mias'}>
          <h2 className="cu-group">{name || 'Mis cuentas'}</h2>
          <div className="cu-grid">
            {accounts.map((a) => {
              const mine = due.filter((d) => d.account_id === a.id);
              const url = profileUrl(a);
              return (
                <div key={a.id} className="card cu-card">
                  <span className="cu-net">{platformName(a.platform)}</span>
                  <h3>@{a.handle}</h3>
                  {a.bio && <p className="muted">{a.bio}</p>}
                  {a.notes && <p className="muted">{a.notes}</p>}
                  <label>
                    Estado
                    <select value={a.status} onChange={(e) => void status(a, e.target.value)}>
                      {ACCOUNT_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  </label>
                  <p className="cu-next">
                    {mine[0] ? <><b>{new Date(mine[0].starts_at).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}</b> · {mine[0].title}<br />{mine.length === 1 ? '1 fecha pendiente' : `${mine.length} fechas pendientes`}</> : 'Sin fechas pendientes'}
                  </p>
                  <div className="actions">
                    <Link className="btn dark small" to={`/centro/calendario?cuenta=${a.id}`}>Ver calendario</Link>
                    {url && a.status !== 'planned' && <a className="btn ghost small" href={url} target="_blank" rel="noopener noreferrer">Abrir perfil</a>}
                    <button type="button" className="btn ghost small" onClick={() => open({ id: a.id, brand: a.brand_id ?? '', newBrand: '', platform: a.platform, handle: a.handle, display_name: a.display_name ?? '', bio: a.bio ?? '', status: a.status, notes: a.notes ?? '' })}>Editar</button>
                    <button type="button" className="btn ghost small" onClick={() => void remove(a)}>Borrar</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
