/** Palabras que Dailin no dice y cuál usa en su lugar. Reglas fijas en el dispositivo, sin IA de pago. */
export type Rule = { from: string; to: string };
type Family = { from: string; to: string[]; forms?: Record<string, string> };

// Verbos regulares en -ar: raíz + terminación. Con eso «abrumada» también arregla «abrumar» o «abrumó».
const AR = ['ar', 'arme', 'arte', 'arse', 'arnos', 'ando', 'ado', 'ada', 'ados', 'adas', 'o', 'a', 'as', 'amos', 'an', 'e', 'es', 'en', 'é', 'ó', 'aba', 'aban', 'ará', 'arán', 'aría'];
const verb = (a: string, b: string): Record<string, string> => Object.fromEntries(AR.map((x) => [a + x, b + x]));
/** Reemplazos sencillos para palabras que suenan a texto de IA o muy formales. */
const KNOWN: Family[] = [
  { from: 'abrumada', to: ['estresada', 'agotada'], forms: { ...verb('abrum', 'estres'), abrumador: 'estresante', abrumadora: 'estresante', abrumadores: 'estresantes', abrumadoras: 'estresantes' } },
  { from: 'utilizar', to: ['usar'], forms: { ...verb('utiliz', 'us'), utilice: 'use', utilices: 'uses', utilicen: 'usen', utilicé: 'usé' } },
  { from: 'optimizar', to: ['mejorar'], forms: { ...verb('optimiz', 'mejor'), optimice: 'mejore', optimicen: 'mejoren' } },
  { from: 'potenciar', to: ['mejorar'], forms: verb('potenci', 'mejor') },
  { from: 'finalizar', to: ['terminar'], forms: { ...verb('finaliz', 'termin'), finalice: 'termine' } },
  { from: 'visualizar', to: ['mirar'], forms: { ...verb('visualiz', 'mir'), visualice: 'mire' } },
  { from: 'adquirir', to: ['comprar'], forms: { adquirir: 'comprar', adquirí: 'compré', adquirido: 'comprado', adquiere: 'compra', adquiero: 'compro' } },
  { from: 'realizar', to: ['hacer'], forms: { realizar: 'hacer', realizo: 'hago', realiza: 'hace', realizas: 'haces', realicé: 'hice', realizando: 'haciendo', realizado: 'hecho', realizada: 'hecha' } },
  { from: 'elaborar', to: ['hacer'], forms: { elaborar: 'hacer', elaboro: 'hago', elabora: 'hace', elaboré: 'hice', elaborando: 'haciendo', elaborado: 'hecho', elaborada: 'hecha' } },
  { from: 'iniciar', to: ['empezar'], forms: { iniciar: 'empezar', inicio: 'empiezo', inicia: 'empieza', inicias: 'empiezas', inicié: 'empecé', iniciando: 'empezando' } },
  { from: 'esencial', to: ['importante'] }, { from: 'fundamental', to: ['importante'] }, { from: 'crucial', to: ['importante'] }, { from: 'indispensable', to: ['necesario'] },
  { from: 'innovador', to: ['nuevo'], forms: { innovador: 'nuevo', innovadora: 'nueva', innovadores: 'nuevos', innovadoras: 'nuevas' } },
  { from: 'sin embargo', to: ['pero'] }, { from: 'no obstante', to: ['pero'] }, { from: 'por ende', to: ['así que'] }, { from: 'por consiguiente', to: ['así que'] }, { from: 'por lo tanto', to: ['así que'] },
  { from: 'asimismo', to: ['también'] }, { from: 'adicionalmente', to: ['también'] }, { from: 'posteriormente', to: ['después'] }, { from: 'actualmente', to: ['ahora'] }, { from: 'aproximadamente', to: ['más o menos'] }, { from: 'únicamente', to: ['solo'] }
];

export const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const familyOf = (w: string) => KNOWN.find((f) => flat(f.from) === flat(w) || Object.keys(f.forms ?? {}).some((x) => flat(x) === flat(w)));
/** La forma de «to» que toca para esta palabra: abrumada → estresada, abrumadora → estresante. */
const formOf = (f: Family, w: string) => Object.entries(f.forms ?? {}).find(([x]) => flat(x) === flat(w))?.[1];
export function suggest(w: string): string[] {
  const f = familyOf(w);
  if (!f) return [];
  return [...new Set([formOf(f, w) ?? f.to[0], ...(flat(w) === flat(f.from) ? f.to : [])])];
}

/** Todas las formas que cambia una regla: género, plural y, si es de una familia conocida, el verbo entero. */
export function formsOf(r: Rule): [string, string][] {
  const out = new Map<string, string>();
  const from = r.from.trim().toLowerCase();
  const to = r.to.trim();
  const f = familyOf(from);
  if (f?.forms && (formOf(f, from) ?? f.to[0]) === to.toLowerCase()) for (const [a, b] of Object.entries(f.forms)) out.set(a, b);
  const g = /^(.{3,})[oa](s?)$/;
  const a = g.exec(from);
  const b = g.exec(to);
  if (a && b && !/\s/.test(from + to)) for (const e of ['o', 'a', 'os', 'as']) out.set(a[1] + e, b[1] + e);
  else if (!/\s/.test(from + to) && !/s$/.test(from + to)) {
    const pl = (w: string) => (/[aeiouáéó]$/.test(w) ? `${w}s` : /[ln]$/.test(w) || /[rd]$/.test(w) ? `${w}es` : '');
    // Un infinitivo no tiene plural.
    if (pl(from) && pl(to) && !/[aei]r$/.test(from)) out.set(pl(from), pl(to));
  }
  out.set(from, to);
  // De más larga a más corta para que «abrumadora» no se corte en «abrumado».
  return [...out].sort((x, y) => y[0].length - x[0].length);
}

const VOW: Record<string, string> = { a: 'aá', e: 'eé', i: 'ií', o: 'oó', u: 'uúü' };
const esc = (w: string) => Array.from(w.normalize('NFC')).map((c) => {
  const v = VOW[flat(c)];
  return v ? `[${v}]` : c.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&').replace(/\s/, '\\s+');
}).join('');
const like = (was: string, now: string) => {
  const letters = was.replace(/[^\p{L}]/gu, '');
  if (letters.length > 2 && letters === letters.toUpperCase()) return now.toUpperCase();
  return /^\p{Lu}/u.test(was) ? now[0].toUpperCase() + now.slice(1) : now;
};
/** Cambia las palabras en un texto. Respeta mayúsculas y no toca enlaces, usuarios ni etiquetas (#, @). */
export function swap(text: string, rules: Rule[]): string {
  let out = text.normalize('NFC');
  const before = out;
  for (const r of rules) {
    if (!r.from.trim() || !r.to.trim()) continue;
    const forms = formsOf(r);
    // Sin «lookbehind»: los iPad viejos no lo entienden.
    const re = new RegExp(`(^|[^\\p{L}\\p{N}_@#])(${forms.map(([a]) => esc(a)).join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
    // La forma exacta (con su acento) manda: «abrumo» y «abrumó» no se cambian igual.
    const find = (w: string) => forms.find(([a]) => a === w.toLowerCase().replace(/\s+/g, ' ')) ?? forms.find(([a]) => flat(a) === flat(w).replace(/\s+/g, ' '));
    out = out.split(/(\S*(?:https?:\/\/|www\.)\S+)/).map((bit, i) => (i % 2 ? bit : bit.replace(re, (m, pre: string, w: string) => {
      const hit = find(w);
      return hit ? pre + like(w, hit[1]) : m;
    }))).join('');
  }
  return out === before ? text : out;
}

// ---------- Leer las reglas de sus notas ----------
export const noteOf = (r: Rule) => `No digo «${r.from}». En su lugar digo «${r.to}».`;
const RULE = /No digo «([^»]+)»\. En su lugar digo «([^»]+)»/;
export const isRuleNote = (body: string) => RULE.test(body);
/** «Nunca digo la palabra abrumadora, abrumar»: las palabras que nombra una nota escrita a su manera. */
export function wordsIn(body: string): string[] {
  const out: string[] = [];
  for (const m of body.matchAll(/(?:nunca|jam[aá]s|no)\s+(?:digo|uso)\s+([^.\n]+)/gi)) {
    if (!/palabra|[«"“']/.test(m[1])) continue;
    for (const w of m[1].replace(/^(?:las?\s+)?(?:palabras?\s*:?\s*)?/i, '').split(/\s*(?:[,;/]|\s(?:y|o|e|u|ni)\s)\s*/)) {
      const x = w.replace(/^[\s«"“'‘]+|[\s»"”'’:]+$/g, '').replace(/^(?:las?\s+)?palabras?\s+/i, '').trim();
      if (x.length > 2 && x.length <= 40 && x.split(/\s+/).length <= 4) out.push(x.toLowerCase());
    }
  }
  return out;
}
/** Reglas listas para usar y palabras a las que les falta reemplazo. Lo que ella eligió manda sobre lo sugerido. */
export function readRules(notes: string[]): { rules: Rule[]; missing: string[] } {
  const mine: Rule[] = [];
  const seen = new Set<string>();
  for (const b of [...notes].reverse()) {
    const m = RULE.exec(b);
    if (m && !seen.has(flat(m[1]))) {
      seen.add(flat(m[1]));
      mine.push({ from: m[1], to: m[2] });
    }
  }
  const covered = (w: string) => mine.some((r) => formsOf(r).some(([a]) => flat(a) === flat(w)));
  const auto: Rule[] = [];
  const missing: string[] = [];
  for (const w of new Set(notes.filter((b) => !RULE.test(b)).flatMap(wordsIn))) {
    if (covered(w)) continue;
    const to = suggest(w)[0];
    if (to) auto.push({ from: w, to });
    else missing.push(w);
  }
  return { rules: [...mine, ...auto], missing };
}

// ---------- En el dispositivo ----------
const SAVED = 'dc_words_v1';
export function knownRules(): Rule[] {
  try {
    return JSON.parse(localStorage.getItem(SAVED) ?? '[]') as Rule[];
  } catch {
    return [];
  }
}
export function keepRules(r: Rule[]) {
  try {
    localStorage.setItem(SAVED, JSON.stringify(r));
  } catch { /* sin almacenamiento */ }
}
/** Lo que se lee en pantalla sale ya con sus palabras, aunque el texto guardado aún no se haya cambiado. */
export const mySay = (t: string) => {
  const r = knownRules();
  return r.length ? swap(t, r) : t;
};
