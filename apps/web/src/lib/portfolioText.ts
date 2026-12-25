import type { SiteCfg } from './site';

export type Lang = 'es' | 'en';
/** Pocas palabras a propósito (pedido de Dailin). Lo vacío no se muestra; en Portafolio › Secciones se puede escribir. */
export const L = {
  es: { packNote: 'El uso en anuncios pagados se cobra aparte.', soon1: 'Muy', soon2: 'pronto.', soonP: 'Este portafolio se está preparando.', prev: 'Vista previa', pub: 'publicado', unpub: 'aún NO publicado', back: '← Volver al editor', work: 'Trabajo', services: 'Servicios', process: 'Proceso', about: 'Sobre mí', talk: 'Hablemos', kickerDefault: 'UGC y dirección creativa', see: 'Mira mi trabajo', note1: 'UGC', note2: 'que', note3: 'conecta', chip2: 'Contenido', chip3: 'Storytelling', portrait: 'Retrato de', specs: 'Especialidades', editK: 'La edición creativa', editH1: 'Hecha para', editH2: 'conectar.', areasK: 'Mi trabajo', areasH1: 'Todo lo que', areasH2: 'creo.', libK: '', ai: 'Concepto creado con IA', aiBrand: 'Concepto creado con IA, sin afiliación con la marca', play: 'Reproducir', libS: '', libH1: 'UGC', libH2: 'Content', techK: '', techH1: 'Tech', techH2: 'UGC', techS: '', aiK: '', aiH1: 'AI Content', aiH2: 'Creation', aiS: '', epSoon: 'Próximamente', epSee: 'Ver capítulo', ep: 'Capítulo', all: 'Todo', videos: 'Videos', photos: 'Fotos', webK: 'Conceptos propios', webH1: 'Creative Direction', webH2: '& Digital Experiences', webS: '', webAi: 'Marca ficticia. Imágenes creadas con IA.', webAis: 'Marcas ficticias. Imágenes creadas con IA.', webPosts: 'posts', newTab: 'se abre en otra pestaña', photoK: 'Conceptos propios', photoH1: 'Creative', photoH2: 'Campaigns', seeMore: 'Ver más colecciones', seeLess: 'Ver menos', heroAi: 'Retrato creado con IA', emptyPub: 'Pronto publicaré mis primeras muestras.', enlarge: 'Ampliar', createK: 'Lo que creo', createH1: 'Hecho para', createH2: 'el momento.', servK: '', servH1: 'Creemos', servH2: 'juntos.', quote: 'Pedir cotización', quoteSubj: 'Cotización', procK: 'Mi proceso', procH1: 'De la idea', procH2: 'a la entrega.', faq: 'Preguntas frecuentes', hi: 'Hola, soy', collabK: '', collabH1: 'Tu próxima idea.', collabH2: 'Mi toque creativo.', collabP: '', preferMail: '¿Prefieres correo?', copy: 'Copiar', copied: 'Copiado', footRole: 'Creadora independiente', glNiche: 'Mi nicho', glLangK: 'Idiomas', glLang: 'Español + English', glGetK: 'Recibes', glGet: 'Video vertical listo para publicar', glGetS: 'Con guion, edición y subtítulos', glGoK: 'Para empezar', glGo: 'Mándame tu brief', close: 'Cerrar' },
  en: { packNote: 'Paid ad usage is priced separately.', soon1: 'Coming', soon2: 'soon.', soonP: 'This portfolio is being prepared.', prev: 'Preview', pub: 'published', unpub: 'NOT published yet', back: '← Back to editor', work: 'Work', services: 'Services', process: 'Process', about: 'About', talk: "Let's talk", kickerDefault: 'UGC & creative direction', see: 'Explore my work', note1: 'UGC', note2: 'that', note3: 'connects', chip2: 'Content Creation', chip3: 'Brand Storytelling', portrait: 'Portrait of', specs: 'Specialties', editK: 'Creative edit', editH1: 'Made to', editH2: 'connect.', areasK: 'My work', areasH1: 'Everything I', areasH2: 'create.', libK: '', ai: 'AI-created concept', aiBrand: 'AI-created concept, not affiliated with the brand', play: 'Play', libS: '', libH1: 'UGC', libH2: 'Content', techK: '', techH1: 'Tech', techH2: 'UGC', techS: '', aiK: '', aiH1: 'AI Content', aiH2: 'Creation', aiS: '', epSoon: 'Coming soon', epSee: 'Watch now', ep: 'Episode', all: 'All', videos: 'Videos', photos: 'Photos', webK: 'Self-initiated concepts', webH1: 'Creative Direction', webH2: '& Digital Experiences', webS: '', webAi: 'Fictional brand. AI-created imagery.', webAis: 'Fictional brands. AI-created imagery.', webPosts: 'posts', newTab: 'opens in a new tab', photoK: 'Self-initiated concepts', photoH1: 'Creative', photoH2: 'Campaigns', seeMore: 'See more collections', seeLess: 'See less', heroAi: 'AI-created portrait', emptyPub: 'My first samples are coming soon.', enlarge: 'Enlarge', createK: 'What I create', createH1: 'Made for', createH2: 'the moment.', servK: '', servH1: "Let's create", servH2: 'together.', quote: 'Request a quote', quoteSubj: 'Quote', procK: 'My process', procH1: 'From idea', procH2: 'to delivery.', faq: 'FAQ', hi: "Hi, I'm", collabK: '', collabH1: 'Your next idea.', collabH2: 'My creative touch.', collabP: '', preferMail: 'Prefer email?', copy: 'Copy', copied: 'Copied', footRole: 'Independent creator', glNiche: 'My niche', glLangK: 'Languages', glLang: 'Español + English', glGetK: 'You get', glGet: 'A vertical video, ready to post', glGetS: 'With script, editing and captions', glGoK: 'To start', glGo: 'Send me your brief', close: 'Close' }
} as const;

export type TextKey = keyof (typeof L)['es'];
export type Texts = Record<TextKey, string>;
/** Textos fijos de la página con los cambios de Dailin encima. En inglés, lo que ella no tradujo usa el texto de fábrica. */
export function textsFor(site: SiteCfg, lang: Lang): Texts {
  const out: Texts = { ...L[lang] };
  for (const [k, v] of Object.entries(site.texts)) if (k in out && v[lang].trim()) out[k as TextKey] = v[lang];
  return out;
}

/** Títulos de cada sección que se pueden cambiar desde el editor. */
export const BLOCK_TEXTS: Record<string, { name: string; keys: [TextKey, string][] }> = {
  picks: { name: 'La edición creativa', keys: [['editK', 'Línea pequeña'], ['editH1', 'Título'], ['editH2', 'Título en cursiva']] },
  marquee: { name: 'De un vistazo', keys: [['glNiche', 'Título del nicho'], ['glLangK', 'Título de idiomas'], ['glLang', 'Idiomas'], ['glGetK', 'Título de lo que reciben'], ['glGet', 'Lo que reciben'], ['glGetS', 'Frase debajo'], ['glGoK', 'Título para empezar'], ['glGo', 'Botón para empezar']] },
  areas: { name: 'Índice de tu trabajo', keys: [['areasK', 'Línea pequeña'], ['areasH1', 'Título'], ['areasH2', 'Título en cursiva']] },
  work: { name: 'UGC Content', keys: [['libK', 'Línea pequeña'], ['libH1', 'Título'], ['libH2', 'Título en cursiva'], ['libS', 'Frase debajo']] },
  tech: { name: 'Tech UGC', keys: [['techK', 'Línea pequeña'], ['techH1', 'Título'], ['techH2', 'Título en cursiva'], ['techS', 'Frase debajo']] },
  ai: { name: 'AI Content Creation', keys: [['aiK', 'Línea pequeña'], ['aiH1', 'Título'], ['aiH2', 'Título en cursiva'], ['aiS', 'Frase debajo'], ['epSoon', 'Capítulo sin video'], ['epSee', 'Capítulo con video']] },
  web: { name: 'Creative Direction & Digital Experiences', keys: [['webK', 'Línea pequeña'], ['webH1', 'Título'], ['webH2', 'Título en cursiva'], ['webS', 'Frase debajo']] },
  photos: { name: 'Creative Campaigns', keys: [['photoK', 'Línea pequeña'], ['photoH1', 'Título'], ['photoH2', 'Título en cursiva']] },
  create: { name: 'Lo que creo', keys: [['createK', 'Línea pequeña'], ['createH1', 'Título'], ['createH2', 'Título en cursiva']] },
  services: { name: 'Servicios y paquetes', keys: [['servK', 'Línea pequeña'], ['servH1', 'Título'], ['servH2', 'Título en cursiva'], ['packNote', 'Nota debajo de los precios']] },
  process: { name: 'Proceso y preguntas', keys: [['procK', 'Línea pequeña'], ['procH1', 'Título'], ['procH2', 'Título en cursiva'], ['faq', 'Título de las preguntas']] },
  about: { name: 'Sobre mí', keys: [['about', 'Línea pequeña'], ['hi', 'Saludo antes de tu nombre']] },
  contact: { name: 'Contacto', keys: [['collabK', 'Línea pequeña'], ['collabH1', 'Título'], ['collabH2', 'Título en cursiva'], ['collabP', 'Frase debajo']] }
};

/** Idioma del visitante: el del enlace, el que eligió antes o el de su navegador. */
export function startLang(q: string | null): Lang {
  if (q === 'en' || q === 'es') return q;
  try {
    const saved = localStorage.getItem('dc-pf-lang');
    if (saved === 'en' || saved === 'es') return saved;
  } catch { /* sin almacenamiento */ }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}
export function saveLang(l: Lang) {
  try { localStorage.setItem('dc-pf-lang', l); } catch { /* sin almacenamiento */ }
}
