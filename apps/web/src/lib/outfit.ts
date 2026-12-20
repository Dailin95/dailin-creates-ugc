// Qué ponerse y cómo montar la toma, según el tipo de video. Son recomendaciones generales, no datos.
const PERFUME = /perfum|fragrance|flora|gucci|daisy|golden|sexy|after dark|floral|scent/i;

export function outfitFor(title: string): { tipo: string; ropa: string; toma: string } {
  if (PERFUME.test(title)) {
    return {
      tipo: 'Perfume',
      ropa: 'Crema, blanco o negro, liso y sin logos. Manos limpias, uñas arregladas y manga corta o arremangada para que se vea la muñeca.',
      toma: 'Fondo liso, luz de ventana de lado, teléfono fijo en vertical.'
    };
  }
  return {
    tipo: 'A cámara',
    ropa: 'Blusa o camiseta de un solo color que contraste con la pared. Sin estampados ni letras. Poca joyería y pelo peinado.',
    toma: 'Luz de ventana de frente, teléfono fijo a la altura de los ojos, fondo ordenado y cuarto en silencio.'
  };
}
