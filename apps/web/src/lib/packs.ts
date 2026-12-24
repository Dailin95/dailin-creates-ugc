/** Paquetes del portafolio: cómo se escriben en Textos (una línea por paquete) y cómo se guardan. */
export type Pack = { name: string; text: string; /** Tal como lo escribe Dailin («$100 USD»). Sin precio no sale nada. */ price?: string };

export const packagesToText = (p: Pack[]): string => p.map((x) => (x.price ? `${x.name} | ${x.text} | ${x.price}` : x.text ? `${x.name} | ${x.text}` : x.name)).join('\n');

export const textToPackages = (t: string): Pack[] =>
  t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, ...rest] = l.split('|').map((x) => x.trim());
    // Solo la última parte puede ser el precio, y tiene que empezar por el monto o la moneda.
    const price = rest.length > 1 && /^(?:desde |from )?(?:\$|US|€|\d)/i.test(rest[rest.length - 1]) ? rest.pop() : undefined;
    return { name, text: rest.filter(Boolean).join(' | '), ...(price ? { price } : {}) };
  });
