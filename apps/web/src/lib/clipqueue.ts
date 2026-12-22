import { useSyncExternalStore } from 'react';
import { recorded } from './paquete';
import { supabase } from './supabase';
import { saveClipToDrive } from './ingest';

/** Tomas que se suben a Drive una por una mientras sigues grabando. Vive fuera de las pantallas: sigue al cambiar de sección. */
export type QClip = { id: number; file: File; project: string; pieceId: string; ideaId: string | null; title: string; state: 'wait' | 'up' | 'done' | 'error'; progress: number; error?: string };

let list: QClip[] = [];
let seq = 0;
let running = false;
const subs = new Set<() => void>();
const set = (next: QClip[]) => {
  list = next;
  subs.forEach((f) => f());
};
const patch = (id: number, p: Partial<QClip>) => set(list.map((c) => (c.id === id ? { ...c, ...p } : c)));
const unsaved = () => list.some((c) => c.state !== 'done');
const guard = (e: BeforeUnloadEvent) => {
  if (!unsaved()) return;
  e.preventDefault();
  e.returnValue = '';
};
if (typeof window !== 'undefined') window.addEventListener('beforeunload', guard);

async function run() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const c = list.find((x) => x.state === 'wait');
      if (!c) break;
      patch(c.id, { state: 'up', progress: 0, error: undefined });
      try {
        await saveClipToDrive(c.file, c.project, (p) => patch(c.id, { progress: p }), `Guion: ${c.title}`);
        patch(c.id, { state: 'done', progress: 1 });
        // La pieza pasa a Edición solo cuando su video ya está a salvo.
        const { error } = await supabase.from('studio_pieces').update({ status: 'edit' }).eq('id', c.pieceId).in('status', ['script', 'shoot']);
        if (error) patch(c.id, { error: 'El video se guardó, pero no pude pasar la pieza a Edición. Márcala en Grabar.' });
        else recorded();
        if (c.ideaId) await supabase.from('content_ideas').update({ status: 'filmed' }).eq('id', c.ideaId).eq('status', 'scripted');
      } catch (e) {
        patch(c.id, { state: 'error', error: (e as Error).message });
      }
    }
  } finally {
    running = false;
  }
}

export function queueClip(c: Pick<QClip, 'file' | 'project' | 'pieceId' | 'ideaId' | 'title'>) {
  set([...list, { ...c, id: ++seq, state: 'wait', progress: 0 }]);
  void run();
}
export function retryClips() {
  set(list.map((c) => (c.state === 'error' ? { ...c, state: 'wait' as const, error: undefined } : c)));
  void run();
}
export const clearSaved = () => set(list.filter((c) => c.state !== 'done'));

export function useClipQueue(): QClip[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => list
  );
}
