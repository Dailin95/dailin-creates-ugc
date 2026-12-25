import type { Lang } from './portfolioText';

/**
 * Textos legales del sitio. Describen lo que el sitio hace de verdad: si cambia qué datos se guardan,
 * quién los recibe o se agrega analítica o publicidad, hay que cambiar esto y `UPDATED`.
 * No los ha revisado un abogado.
 */
export type LegalId = 'privacidad' | 'terminos' | 'ia';
export const LEGAL_IDS: LegalId[] = ['privacidad', 'terminos', 'ia'];
export const UPDATED: Record<Lang, string> = { es: '24 de diciembre de 2026', en: 'December 24, 2026' };
export const LEGAL_NAV: Record<Lang, Record<LegalId, string>> = {
  es: { privacidad: 'Privacidad', terminos: 'Términos de uso', ia: 'Uso de IA' },
  en: { privacidad: 'Privacy', terminos: 'Terms of use', ia: 'AI disclosure' }
};
type Page = { title: string; short: string; parts: [string, string[]][] };
/** Un párrafo que empieza con «- » es un punto de lista. */
export const LEGAL: Record<Lang, Record<LegalId, Page>> = {
  es: {
    privacidad: {
      title: 'Aviso de privacidad',
      short: 'En corto: guardo lo que me envías y los registros del trabajo que hagamos juntos. Lo uso para eso y no lo vendo.',
      parts: [
        ['Quién es responsable', ['Dailin Creates UGC es el proyecto de Dailin, creadora independiente. Soy la responsable de los datos que envías por este sitio.']],
        ['Qué datos recibo', ['- Si llenas el formulario: tu nombre, tu correo, tu marca si la escribes, tu mensaje, el idioma y la fecha.', '- Si me escribes por correo o redes: lo que incluyas en tu mensaje.', '- Si trabajamos juntos: los datos necesarios para contratos, facturas y pagos. Al firmar un contrato en línea se guardan tu nombre, la fecha, la hora y la dirección IP como constancia.']],
        ['Para qué los uso', ['- Responderte y preparar una cotización.', '- Organizar y entregar el proyecto si trabajamos juntos.', '- Guardar constancia de contratos y pagos.', 'No te agrego a listas de publicidad ni vendo tus datos.']],
        ['Quién más los procesa', ['Uso servicios de otras empresas para que el sitio funcione. Cada una recibe solo lo necesario para su parte:', '- Supabase guarda las solicitudes, los documentos y el conteo de visitas.', '- Resend envía los correos automáticos, como la confirmación de tu mensaje.', '- Google guarda mi correo y las copias de seguridad, y entrega las letras del sitio.', '- GitHub publica el sitio.', '- Stripe procesa los pagos. Yo no veo ni guardo el número de tu tarjeta.', 'Estas empresas pueden procesar datos en Estados Unidos y en otros países. También puedo usar herramientas digitales, incluidos asistentes de IA, para organizar mi trabajo y preparar borradores.']],
        ['Cookies y seguimiento', ['Este portafolio no usa cookies de publicidad ni herramientas de analítica de otras empresas. Cuento las visitas por mi cuenta: qué secciones y piezas se abren, desde qué sitio llegas, el tipo de equipo y el idioma. Esos registros no incluyen tu nombre, tu correo ni tu dirección IP, y se borran a los 13 meses. Usan un número al azar que se borra al cerrar la pestaña. Tu navegador guarda el idioma que eliges y una copia de la página para que abra más rápido. Puedes borrarlos desde tu navegador.', 'Como en cualquier sitio, los servicios que lo publican reciben datos técnicos de la conexión, como la dirección IP.']],
        ['Cuánto tiempo los guardo', ['Guardo los datos mientras hagan falta para responderte, trabajar contigo o conservar los registros de contratos y pagos. Puedes pedirme antes que los borre.']],
        ['Tus opciones', ['Puedes pedirme una copia de tus datos, corregirlos o borrarlos. Escríbeme al correo de esta página. Es posible que deba conservar algunos registros, como facturas, si la ley lo exige.']],
        ['Menores de edad', ['El sitio está dirigido a marcas y profesionales. No busco recibir datos de menores de 13 años. Si crees que un menor me envió sus datos, avísame y los borro.']],
        ['Cambios', ['Si este aviso cambia, publico aquí la versión nueva con su fecha.']]
      ]
    },
    terminos: {
      title: 'Términos de uso',
      short: 'En corto: puedes ver y compartir este portafolio. Para usar mi contenido, pídeme permiso primero.',
      parts: [
        ['Sobre este sitio', ['Este es el portafolio de Dailin Creates UGC. Muestra mi trabajo, mis conceptos creativos y mis servicios. Al usarlo aceptas estos términos.']],
        ['Mi contenido', ['Los textos, diseños, fotos, videos y conceptos de este sitio son míos o los uso con permiso. Puedes compartir el enlace. No puedes copiarlos, editarlos, usarlos en anuncios ni usarlos para entrenar sistemas de IA sin mi permiso por escrito.']],
        ['Conceptos y marcas ficticias', ['Algunas piezas son conceptos propios. Están identificadas como conceptos y no representan un encargo, una colaboración ni el respaldo de una marca real. Los demos son muestras: no venden productos ni procesan pedidos reales.', 'Las marcas de otras empresas que se mencionen pertenecen a sus dueños.']],
        ['Cotizaciones y proyectos', ['Enviar el formulario no crea un contrato. El alcance, el precio, las fechas, las revisiones y los derechos de uso de cada proyecto se definen por escrito y aplican cuando los dos los aceptamos.']],
        ['Enlaces a otros sitios', ['Hay enlaces a redes sociales, demos y otros servicios. Cada uno tiene sus propias reglas y no controlo su contenido.']],
        ['Disponibilidad', ['Cuido que la información esté al día, pero el sitio se ofrece tal como está y puede cambiar, tener errores o dejar de estar disponible por momentos.']],
        ['Cambios y contacto', ['Puedo actualizar estos términos y publico aquí la versión nueva con su fecha. Si tienes una pregunta, escríbeme al correo de esta página.']]
      ]
    },
    ia: {
      title: 'Uso de IA y marcas ficticias',
      short: 'En corto: si una imagen o un video se hizo con IA, te lo digo.',
      parts: [
        ['Qué está hecho con IA', ['- El retrato de la portada.', '- Las fotos y los videos marcados como «Concepto creado con IA».', '- La serie animada.', '- Las imágenes de los demos web marcados como marcas ficticias.']],
        ['Cuál es mi parte', ['Yo decido la idea, la dirección creativa, la selección y el resultado final. La IA es una herramienta dentro del proceso.']],
        ['Marcas ficticias', ['Casi todas las marcas de los conceptos son inventadas. No son clientes ni colaboraciones pagadas, y sus resultados no son reales. Si alguna se parece a una marca existente, es coincidencia.']],
        ['Conceptos con marcas reales', ['Los conceptos marcados «sin afiliación con la marca» muestran un producto real en imágenes creadas con IA. Los hice por mi cuenta: la marca no los encargó, no los pagó ni los respalda. Su nombre y su logo son de sus dueños.']],
        ['Productos reales', ['Los productos marcados como «Muestra propia» son míos y los grabé por mi cuenta. No son colaboraciones pagadas ni significan que la marca me respalde.']],
        ['En proyectos para marcas', ['Si un proyecto incluye IA, lo hablamos antes y queda por escrito qué se usa y cómo se identifica.']],
        ['¿Viste algo que debo corregir?', ['Escríbeme al correo de esta página y lo reviso.']]
      ]
    }
  },
  en: {
    privacidad: {
      title: 'Privacy notice',
      short: 'In short: I keep what you send me and the records of our work together. I use them only for that, and I don’t sell them.',
      parts: [
        ['Who is responsible', ['Dailin Creates UGC is run by Dailin, an independent creator. I am responsible for the information you send through this site.']],
        ['What I receive', ['- If you use the form: your name, email, brand if you add it, message, language and the date.', '- If you email or message me: whatever you include.', '- If we work together: the details needed for contracts, invoices and payments. When you sign a contract online, your name, the date, the time and your IP address are kept as a record.']],
        ['How I use it', ['- To reply to you and prepare a quote.', '- To organize and deliver the project if we work together.', '- To keep records of contracts and payments.', 'I don’t add you to marketing lists, and I don’t sell your information.']],
        ['Who else processes it', ['I use other companies’ services to run this site. Each one receives only what its part requires:', '- Supabase stores requests, documents and visit counts.', '- Resend sends automatic emails, such as the confirmation of your message.', '- Google holds my email and backups, and delivers the site’s fonts.', '- GitHub hosts the site.', '- Stripe processes payments. I never see or store your card number.', 'These companies may process information in the United States and other countries. I may also use digital tools, including AI assistants, to organize my work and prepare drafts.']],
        ['Cookies and tracking', ['This portfolio doesn’t use advertising cookies or other companies’ analytics tools. I count visits myself: which sections and pieces are opened, which site you came from, your type of device and the language. Those records don’t include your name, email or IP address, and they are deleted after 13 months. They use a random number that is cleared when you close the tab. Your browser stores the language you choose and a copy of the page so it opens faster. You can clear both in your browser.', 'As with any website, the services that host it receive technical connection data, such as your IP address.']],
        ['How long I keep it', ['I keep your information for as long as I need it to reply, work with you, or maintain contract and payment records. You can ask me to delete it sooner.']],
        ['Your choices', ['You can ask me for a copy of your information, or ask me to correct or delete it. Write to the email on this page. I may need to keep some records, such as invoices, if the law requires it.']],
        ['Children', ['This site is meant for brands and professionals. I don’t knowingly collect information from children under 13. If you think a child has sent me their information, let me know and I’ll delete it.']],
        ['Changes', ['If this notice changes, I’ll publish the new version here with its date.']]
      ]
    },
    terminos: {
      title: 'Terms of use',
      short: 'In short: you’re welcome to view and share this portfolio. To use my content, please ask first.',
      parts: [
        ['About this site', ['This is the portfolio of Dailin Creates UGC. It shows my work, creative concepts and services. By using it, you accept these terms.']],
        ['My content', ['The text, designs, photos, videos and concepts on this site are mine or used with permission. You can share the link. You may not copy them, edit them, use them in ads or use them to train AI systems without my written permission.']],
        ['Concepts and fictional brands', ['Some pieces are self-initiated concepts. They are labeled as concepts and don’t represent a commission, a partnership or an endorsement by a real brand. The demos are samples: they don’t sell products or process real orders.', 'Any trademarks mentioned belong to their owners.']],
        ['Quotes and projects', ['Sending the form doesn’t create a contract. The scope, price, dates, revisions and usage rights of each project are set in writing and apply once we both accept them.']],
        ['Links to other sites', ['There are links to social media, demos and other services. Each has its own rules, and I don’t control their content.']],
        ['Availability', ['I aim to keep the information current, but the site is provided as is and may change, contain errors or be unavailable at times.']],
        ['Changes and contact', ['I may update these terms and will publish the new version here with its date. If you have a question, write to the email on this page.']]
      ]
    },
    ia: {
      title: 'AI and fictional brands',
      short: 'In short: if an image or video was made with AI, I tell you.',
      parts: [
        ['What is made with AI', ['- The portrait on the home page.', '- Photos and videos labeled “AI-created concept”.', '- The animated series.', '- The images in web demos labeled as fictional brands.']],
        ['What I do', ['I decide the idea, the creative direction, the selection and the final result. AI is one tool in the process.']],
        ['Fictional brands', ['Almost all the brands in these concepts are invented. They are not clients or paid partnerships, and any results shown are not real. Any resemblance to an existing brand is a coincidence.']],
        ['Concepts with real brands', ['Concepts labeled “not affiliated with the brand” show a real product in AI-created images. I made them on my own: the brand did not commission, pay for or endorse them. Its name and logo belong to their owners.']],
        ['Real products', ['Products labeled “Self-made sample” are my own and I filmed them on my own. They are not paid partnerships and don’t mean the brand endorses me.']],
        ['In brand projects', ['If a project involves AI, we discuss it first and put in writing what is used and how it is labeled.']],
        ['See something I should fix?', ['Write to the email on this page and I’ll review it.']]
      ]
    }
  }
};
