import type { Lang } from './portfolioText';

/**
 * Textos legales del sitio: cortos y sin nombres de proveedores ni detalles internos (pedido de Dailin, 2026-12-24).
 * Lo que dicen tiene que ser verdad: si cambia qué datos se guardan, con qué tipo de servicio se comparten
 * o se agrega analítica o publicidad, hay que cambiar esto y `UPDATED`. No los ha revisado un abogado.
 */
export type LegalId = 'privacidad' | 'terminos' | 'ia';
export const LEGAL_IDS: LegalId[] = ['privacidad', 'terminos', 'ia'];
export const UPDATED: Record<Lang, string> = { es: '1 de enero de 2027', en: 'January 1, 2027' };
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
      short: 'Uso tus datos para responderte y trabajar contigo. No los vendo.',
      parts: [
        ['Qué datos recibo', ['- Lo que escribes en el formulario o en tus mensajes: nombre, correo, marca e idea.', '- Si trabajamos juntos, los datos de contratos, facturas y pagos. Al firmar en línea se guardan tu nombre, la fecha, la hora y la dirección IP.', '- Si usas el planner gratis: tu nombre, tu correo y lo que escribes en él.', '- Datos generales de las visitas, como las secciones y los botones que se abren, el sitio de donde llegas, el tipo de equipo y el idioma. No incluyen tu nombre, tu correo ni tu IP, y se borran a los 13 meses.']],
        ['Para qué los uso', ['Para responderte, cotizar, entregar el proyecto, guardar los registros y mejorar el sitio. En el planner, tu correo sirve para darte tu acceso y guardar lo tuyo. Solo te escribo ideas y novedades si lo marcaste, y lo puedes quitar cuando quieras, también desde el mismo correo.', 'Lo que escribes en el planner no lo ven las demás personas ni sale en mi panel de trabajo, y no lo uso para otra cosa. Sí veo cuándo entraste y cuántas veces has guardado.']],
        ['Con quién los comparto', ['Solo con los servicios que necesito para trabajar: alojamiento del sitio, correo, almacenamiento, pagos y herramientas digitales, incluida la IA. Pueden procesar datos técnicos, como tu dirección IP, en Estados Unidos y otros países. No veo ni guardo el número de tu tarjeta.']],
        ['Cookies', ['No uso cookies de publicidad. Tu navegador guarda el idioma que eliges y una copia de la página para abrirla más rápido.']],
        ['Tus opciones', ['Guardo los datos mientras hagan falta. Puedes pedirme una copia, corregirlos o borrarlos escribiéndome al correo de esta página. En el planner puedes borrar tu acceso y todo lo que escribiste tú misma, en «Más». Conservo los registros que la ley exija, como las facturas.']],
        ['Menores de edad', ['Este sitio es para marcas, creadoras y profesionales. No recibo a propósito datos de menores de 13 años. Si pasó, avísame y los borro.']]
      ]
    },
    terminos: {
      title: 'Términos de uso',
      short: 'Puedes ver y compartir este portafolio. Para usar mi contenido, pídeme permiso.',
      parts: [
        ['Mi contenido', ['Los textos, diseños, fotos y videos son míos o los uso con permiso. No puedes copiarlos, editarlos, usarlos en anuncios ni para entrenar IA sin mi permiso por escrito.']],
        ['Conceptos y marcas', ['Las piezas marcadas como concepto o muestra propia no son encargos, colaboraciones ni respaldo de una marca. Los demos no venden productos reales. Las marcas mencionadas pertenecen a sus dueños.']],
        ['Cotizaciones', ['Enviar el formulario no crea un contrato. El precio, las fechas, las revisiones y los derechos de uso se acuerdan por escrito.']],
        ['El sitio', ['Se ofrece tal como está y puede cambiar o tener errores. No controlo los sitios de otros a los que enlazo.']]
      ]
    },
    ia: {
      title: 'Uso de IA',
      short: 'Si una imagen o un video se hizo con IA, te lo digo.',
      parts: [
        ['Qué está hecho con IA', ['- Lo marcado como «Concepto creado con IA».', '- La serie animada.', '- Las imágenes de los demos.', '- Mi retrato, cuando aparece marcado como creado con IA.']],
        ['Marcas', ['- Las marcas ficticias son inventadas. No son clientes.', '- «Sin afiliación con la marca» significa que hice el concepto por mi cuenta: la marca no lo encargó, no lo pagó ni lo respalda.', '- «Muestra propia» significa que el producto es mío y nadie me pagó por grabarlo.']],
        ['En tu proyecto', ['Si usamos IA, lo acordamos antes y queda por escrito.']]
      ]
    }
  },
  en: {
    privacidad: {
      title: 'Privacy notice',
      short: 'I use your information to reply and work with you. I don’t sell it.',
      parts: [
        ['What I receive', ['- What you write in the form or your messages: name, email, brand and idea.', '- If we work together, the details for contracts, invoices and payments. When you sign online, your name, the date, the time and your IP address are kept.', '- If you use the free planner: your name, your email and what you write in it.', '- General visit data, such as the sections and buttons opened, the site you came from, your type of device and the language. It doesn’t include your name, email or IP, and it is deleted after 13 months.']],
        ['How I use it', ['To reply, prepare quotes, deliver the project, keep records and improve the site. In the planner, your email gives you access and keeps your work. I only send ideas and news if you ticked that box, and you can turn it off anytime, including from the email itself.', 'What you write in the planner is not visible to other people or shown in my work dashboard, and I don’t use it for anything else. I do see when you came in and how many times you’ve saved.']],
        ['Who I share it with', ['Only the services I need to work: site hosting, email, storage, payments and digital tools, including AI. They may process technical data, such as your IP address, in the United States and other countries. I never see or store your card number.']],
        ['Cookies', ['I don’t use advertising cookies. Your browser stores the language you choose and a copy of the page so it opens faster.']],
        ['Your choices', ['I keep your information for as long as it’s needed. You can ask for a copy, or ask me to correct or delete it, by writing to the email on this page. In the planner you can delete your access and everything you wrote yourself, under “Más”. I keep the records the law requires, such as invoices.']],
        ['Children', ['This site is for brands, creators and professionals. I don’t knowingly collect information from children under 13. If it happened, let me know and I’ll delete it.']]
      ]
    },
    terminos: {
      title: 'Terms of use',
      short: 'You’re welcome to view and share this portfolio. To use my content, please ask first.',
      parts: [
        ['My content', ['The text, designs, photos and videos are mine or used with permission. You may not copy them, edit them, use them in ads or use them to train AI without my written permission.']],
        ['Concepts and brands', ['Pieces labeled as a concept or self-made sample are not commissions, partnerships or endorsements by a brand. The demos don’t sell real products. Trademarks belong to their owners.']],
        ['Quotes', ['Sending the form doesn’t create a contract. Price, dates, revisions and usage rights are agreed in writing.']],
        ['The site', ['It is provided as is and may change or contain errors. I don’t control the other sites I link to.']]
      ]
    },
    ia: {
      title: 'AI disclosure',
      short: 'If an image or video was made with AI, I tell you.',
      parts: [
        ['What is made with AI', ['- Anything labeled “AI-created concept”.', '- The animated series.', '- The images in the demos.', '- My portrait, where it is labeled as AI-created.']],
        ['Brands', ['- Fictional brands are invented. They are not clients.', '- “Not affiliated with the brand” means I made the concept on my own: the brand did not commission, pay for or endorse it.', '- “Self-made sample” means the product is mine and nobody paid me to film it.']],
        ['In your project', ['If we use AI, we agree on it first and put it in writing.']]
      ]
    }
  }
};
