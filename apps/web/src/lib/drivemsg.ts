import { SALE } from './edicion';
/** Por qué un clip no baja de Drive. Las pantallas comparan con estos textos para ofrecer el botón que lo arregla. */
/** Lo subió ella directo a Drive y el permiso guardado solo deja ver lo que subió el Centro: Google contesta 404. */
export const NO_PERMISSION = SALE ? 'Falta permiso para ver este clip.' : 'El Centro no tiene permiso para ver este clip en tu Drive. En la Biblioteca, toca «Activar la revisión de Drive».';
/** Con permiso para ver todo, un 404 sí quiere decir que el archivo no está. */
export const GONE = SALE ? 'Este clip ya no existe.' : 'Este clip ya no está en tu Drive.';
