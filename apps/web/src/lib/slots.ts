// Espacios sin rellenar en un guion, por ejemplo [APP 1] o [PARA QUÉ].
export const findSlots = (text?: string | null): string[] =>
  Array.from(new Set((text ?? '').match(/\[[^\]\n]{1,60}\]/g) ?? []));
