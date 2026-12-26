/** Los diseños que usa Card Studio. Si estrena uno, va aquí, en el .zip y con marca de agua en `public/tarjetas/img/`; una prueba compara. */
const set = (kind: string, names: string) => names.split(' ').map((n) => `${kind}__${n}.webp`);
/** p: tarjetas en tres partes; s: stickers; o: placa, lacre y objetos en 3D; t: papeles; c: telones (imagen y video); e: sobres (cuerpo y solapa). */
export const ART: string[] = [
  ...['birrete', 'dorado', 'farol', 'fiesta', 'lirios', 'mariposa', 'medianoche', 'mono', 'navidad', 'osita', 'osito', 'ovalo', 'quince'].flatMap((n) => set('p', `${n}-t ${n}-m ${n}-b`)),
  ...set('p', 'dorado-off fiesta-off'),
  ...set('s', 'abuelos amigas arbol arcoiris aros baile balloons birrete bola bota bouquet bowcharm bunny butterfly buzon caballo cafe camara campanas carroza casita chimenea clover cocoa confetti corona couple crownseal disco duck elfo globo heartcake jbear jcloud jengibre jheart jstar lectora libros logro loveletter maleta mariposa moon nieve novia novio ositonavidad osonieve papa pascua pastelito patines perfume pinguino pouch props puppy raton regalos reno ringbox roses santa sleepcloud slices student teddycharm teddyheart telefono tiara toast tren unicornio varita velo votos zapatilla zorro'),
  ...set('o', 'anillos birrete caballo campanas copa1 copa2 corona cuadro globos lacre marco mariposa petalos'),
  ...set('t', 'cielo flores frambuesa lila lino mantequilla marfil marino noche rosa salvia vino'),
  ...['cielo', 'lila', 'marfil', 'marino', 'noche', 'rosa', 'vino'].flatMap((n) => [`c__${n}.webp`, `c__${n}.mp4`]),
  ...['concha', 'cuadros', 'deco', 'encaje', 'lila', 'margarita', 'menta', 'perla', 'toile', 'verde', 'vino'].flatMap((n) => set('e', `${n}-c ${n}-f`))
];
