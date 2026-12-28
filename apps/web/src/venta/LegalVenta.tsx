import { Link } from 'react-router-dom';
import { me } from '../lib/yo';
import './venta.css';

/** Aviso corto de las páginas públicas de las compradoras: qué pasa con lo que alguien escribe en su formulario. */
export function LegalVenta({ open = false }: { open?: boolean }) {
  const who = open ? me().brand : 'la dueña de esta página';
  return (
    <main className="lv">
      <Link to="/">← Volver</Link>
      <h1>Privacidad</h1>
      <p>Esta página es de {who}. Está hecha con Mi Centro, una herramienta para creadoras de contenido.</p>
      <h2>Si llenas el formulario</h2>
      <p>Tu nombre, correo, marca y mensaje llegan solo a {who}, para responderte. Pídele a ella que los borre cuando quieras.</p>
      <h2>Visitas</h2>
      <p>Se cuentan visitas y botones tocados, sin cookies, sin guardar tu dirección IP y sin servicios de publicidad. Se borran a los 13 meses.</p>
      <h2>Contenido</h2>
      <p>Los textos, fotos y videos son de {who}, que responde por ellos.</p>
      <p><a href="/mi-centro/condiciones/">Condiciones y privacidad de Mi Centro</a></p>
      <h1 lang="en">Privacy</h1>
      <div lang="en">
        <p>If you use the form, your name, email, brand and message go only to the owner of this page, so they can reply. Ask them to delete it at any time.</p>
        <p>Visits are counted without cookies, without storing your IP address and without ad services, and deleted after 13 months.</p>
      </div>
    </main>
  );
}
