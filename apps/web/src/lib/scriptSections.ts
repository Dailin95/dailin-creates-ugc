export type ScriptSection = { label: string; text: string };

const HEAD = /^(GUION|PREPARACIÓN|TOMAS|EDICIÓN)\s*(\(.*\))?:?\s*$/;
const NICE: Record<string, string> = { GUION: 'Guion', 'PREPARACIÓN': 'Preparación', TOMAS: 'Tomas', 'EDICIÓN': 'Edición' };

// Separa un guion en secciones (GUION, PREPARACIÓN, TOMAS, EDICIÓN). Un guion sin esos encabezados
// (por ejemplo, uno pasado desde Publicaciones) devuelve cero secciones y se muestra tal cual.
export function parseScript(body: string): { producto: string | null; sections: ScriptSection[] } {
  const sections: ScriptSection[] = [];
  let producto: string | null = null;
  let cur: { label: string; lines: string[] } | null = null;
  const flush = () => {
    if (cur) {
      const text = cur.lines.join('\n').trim();
      if (text) sections.push({ label: cur.label, text });
    }
  };
  for (const raw of body.split('\n')) {
    const line = raw.trimEnd();
    const m = HEAD.exec(line.trim());
    if (m) {
      flush();
      cur = { label: NICE[m[1]] ?? m[1], lines: [] };
    } else if (!cur && /^Producto:/i.test(line.trim())) {
      producto = line.trim().replace(/^Producto:\s*/i, '');
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  flush();
  return { producto, sections };
}

export type Scene = { time: string; label: string; text: string; say: boolean };
/** Guiones escritos por segundos: «0–2 s · GANCHO: …». Los que empiezan con TOMA dicen qué grabar; los demás, qué decir. */
export function scenesOf(body: string): Scene[] {
  return body.split('\n').flatMap((l) => {
    const m = /^(\d+\s*[–-]\s*\d+)\s*s\s*·\s*([^:]{2,80}):\s*(.+)$/.exec(l.trim());
    return m ? [{ time: m[1].replace(/\s/g, ''), label: m[2].trim(), text: m[3].trim(), say: !/^TOMA/i.test(m[2]) }] : [];
  });
}

// Solo lo que se dice en voz alta, para el teleprompter.
export function spokenText(body: string): string {
  const sc = scenesOf(body);
  if (sc.length > 1) return sc.filter((x) => x.say).map((x) => x.text).join('\n\n');
  const g = parseScript(body).sections.find((s) => s.label === 'Guion');
  return g ? g.text : body;
}

export const SCRIPT_TEMPLATE = `GUION


TOMAS
1.
2.
3.

EDICIÓN
`;
