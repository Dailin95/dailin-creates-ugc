/** Los diseños que usa Card Studio. Si estrena uno, va aquí, en el .zip y con marca de agua en `public/tarjetas/img/`; una prueba compara. */
const set = (kind: string, names: string) => names.split(' ').map((n) => `${kind}__${n}.webp`);
/** p: tarjetas en tres partes; s: stickers; o: objetos que se mueven; t: papeles. */
export const ART: string[] = [
  ...['birrete', 'dorado', 'farol', 'fiesta', 'lirios', 'mariposa', 'medianoche', 'mono', 'navidad', 'osita', 'osito', 'ovalo', 'quince'].flatMap((n) => set('p', `${n}-t ${n}-m ${n}-b`)),
  ...set('p', 'dorado-off fiesta-off'),
  ...set('s', 'aros av1 av2 av3 av4 av5 av6 av7 av8 av9 av10 balloons birrete bouquet bowcharm bunny butterfly caballo campanas clover confetti couple crownseal disco duck ginger globo heartcake jbear jcloud jheart jstar loveletter mariposa moon perfume pouch props puppy ringbox roses sleepcloud slices student teddycharm teddyheart tiara toast'),
  ...set('o', 'aro1 aro2 birrete caballo campanas copa1 copa2 globo mariposa'),
  ...set('t', 'cielo frambuesa lila lino mantequilla marfil marino noche rosa salvia vino')
];
