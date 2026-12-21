import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ClauseEditor } from '../components/ClauseEditor';
import { ContractPaper } from '../components/ContractPaper';
import { buildSnapshot, CTYPE, CTYPE_SHORT, CTYPES, loadTemplates, saveTemplate, templateFor, typeData, type Clause, type ContractTemplates, type ContractType } from '../lib/contracts';
import { EMPTY_BUSINESS, EMPTY_DATA, loadBusiness, today, type Business, type Lang } from '../lib/docs';
import { useToast } from '../lib/toast';
import { createDoc } from './Documents';
import './docs.css';
import './emailstudio.css';

/** Edita una de las cuatro plantillas. Los contratos ya creados sin cambios propios la siguen; los enviados no cambian. */
export function PlantillaContrato() {
  const type = useParams().type as ContractType;
  const toast = useToast();
  const nav = useNavigate();
  const [lang, setLang] = useState<Lang>('es');
  const [own, setOwn] = useState<ContractTemplates | null>(null);
  const [biz, setBiz] = useState<Business>(EMPTY_BUSINESS);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const todo = useRef<{ t: ContractType; l: Lang; c: Clause[] | null } | null>(null);

  useEffect(() => {
    loadTemplates().then(setOwn, (e: Error) => toast(e.message, 'error'));
    void loadBusiness().then(setBiz);
  }, [toast]);

  async function flush() {
    window.clearTimeout(timer.current);
    const x = todo.current;
    if (!x) return;
    todo.current = null;
    setSaved('saving');
    const err = await saveTemplate(x.t, x.l, x.c).catch((e: Error) => e.message);
    if (err) { todo.current ??= x; toast(`No se guardó: ${err}`, 'error'); }
    setSaved(err ? 'err' : 'ok');
  }
  const ref = useRef(flush);
  ref.current = flush;
  useEffect(() => () => void ref.current(), []);

  if (!CTYPES.includes(type)) return <Navigate to="/centro/contratos" replace />;
  if (!own) return <div className="skeleton" />;
  const clauses = templateFor(type, lang, own);
  function change(c: Clause[] | null) {
    setOwn({ ...own, [type]: { ...own?.[type], [lang]: c ?? undefined } });
    todo.current = { t: type, l: lang, c };
    setSaved('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void ref.current(), 800);
  }
  async function pickLang(l: Lang) { await flush(); setLang(l); }
  async function use() {
    await flush();
    try {
      nav(`/centro/documentos/${await createDoc('contract', { ctype: type, lang })}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  const sample = buildSnapshot({ number: 'C-0000-000', lang, title: null, currency: 'USD', issued_on: today(), data: { ...EMPTY_DATA, ...typeData(type), items: [] } }, biz, clauses);

  return (
    <div className="docs">
      <p><Link to="/centro/contratos" className="muted">← Contratos</Link></p>
      <h1 className="h1">{CTYPE_SHORT[type]}</h1>
      <p className="lead">{CTYPE[type].hint} Lo que cambies aquí sale en los próximos contratos; los que ya enviaste no cambian.</p>
      <div className="es-filter">
        {(['es', 'en'] as const).map((l) => <button key={l} className={lang === l ? 'on' : ''} aria-pressed={lang === l} onClick={() => void pickLang(l)}>{l === 'es' ? 'Español' : 'English'}</button>)}
        <span className={`es-save ${saved}`} role="status" aria-live="polite" style={{ alignSelf: 'center' }}>{saved === 'saving' ? 'Guardando…' : saved === 'ok' ? 'Guardado' : saved === 'err' ? 'No se pudo guardar' : ''}</span>
      </div>
      <div className="doc-actions">
        <button className="btn pink" onClick={() => void use()}>Usar esta plantilla</button>
        <button className="btn ghost" onClick={() => window.confirm('¿Volver al texto original? Se borran tus cambios en este idioma.') && change(null)}>Texto original</button>
      </div>
      <div className="doc-grid">
        <div className="card form doc-form"><ClauseEditor clauses={clauses} onChange={change} /></div>
        <div className="doc-preview"><ContractPaper c={sample} /></div>
      </div>
      <p className="muted">Son plantillas base, no asesoría legal. Para un contrato grande, pídele a un abogado que lo revise.</p>
    </div>
  );
}
