import { useState } from 'react';
import type { Shot } from '../lib/scriptSections';
import { ScenePics } from './ScenePics';

const place = (at: number) => (at < 0 ? 'Foto del post' : at === 0 ? 'Portada' : `Lámina ${at + 1}`);
/** Las fotos reales que pide el guion («Foto: …»): cuáles faltan, y un botón para poner cada una en su lámina. */
export function ProductShots({ list, pics, frames, busy, onPick, onError }: { list: Shot[]; pics: Record<string, string>; frames: string[]; busy: boolean; onPick: (what: string, fileId: string) => void; onError: (t: string) => void }) {
  const [open, setOpen] = useState('');
  if (!list.length) return null;
  const left = list.filter((x) => !pics[x.what]).length;
  return (
    <div className="ps">
      <p><b>{left ? `${left === 1 ? 'Falta 1 foto tuya' : `Faltan ${left} fotos tuyas`}` : 'Con tus fotos'}</b></p>
      {list.map((x) => {
        const k = `${x.at}`;
        return (
          <div key={k}>
            <div className="ps-row">
              <span><small>{place(x.at)}</small>{x.what}</span>
              <button type="button" className={pics[x.what] ? 'btn ghost small' : 'btn pink small'} disabled={busy} aria-expanded={open === k} aria-label={`${pics[x.what] ? 'Cambiar' : 'Poner'} foto: ${x.what}`} onClick={() => setOpen(open === k ? '' : k)}>{open === k ? 'Cerrar' : pics[x.what] ? 'Cambiar' : 'Poner foto'}</button>
            </div>
            {open === k && <ScenePics now={pics[x.what]} frames={frames} onError={onError} onPick={(f) => { setOpen(''); onPick(x.what, f); }} />}
          </div>
        );
      })}
    </div>
  );
}
