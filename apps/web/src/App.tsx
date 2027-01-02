import { SALE, VITRINA } from './lib/edicion';
import { GONE } from './lib/modules';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useEffect, type ReactNode } from 'react';
import { restoreDrive } from './lib/drive';
import { markMine } from './lib/visitas';
import { AuthProvider, useAuth } from './lib/auth';
import { configured } from './lib/supabase';
import { Shell } from './components/Shell';
import { Portfolio } from './pages/Portfolio';
import { Legal } from './pages/Legal';
import { Login } from './pages/Login';
import { Overview } from './pages/Overview';
import { Brands } from './pages/Brands';
import { FichaMarca } from './pages/FichaMarca';
import { FichaPost } from './pages/FichaPost';
import { Cuentas } from './pages/Cuentas';
import { Teleprompter } from './pages/Teleprompter';
import { Develop } from './pages/Develop';
import { Board } from './pages/Board';
import { PortfolioAdmin } from './pages/PortfolioAdmin';
import { Library } from './pages/Library';
import { EditRoom } from './pages/EditRoom';
import { Montage } from './pages/Montage';
import { DesignStudio } from './pages/DesignStudio';
import { Repurpose } from './pages/Repurpose';
import { Publicaciones } from './pages/Publicaciones';
import { Grabar } from './pages/Grabar';
import { Sesion } from './pages/Sesion';
import { Tablero } from './pages/Tablero';
import { Plan } from './pages/Plan';
import { PlanMes } from './pages/PlanMes';
import { Bandeja } from './pages/Bandeja';
import { Avisos } from './pages/Avisos';
import { Equipo } from './pages/Equipo';
import { MiMarca } from './pages/MiMarca';
import { Adn } from './pages/Adn';
import { Estratega } from './pages/Estratega';
import { Ganchos } from './pages/Ganchos';
import { Resultados } from './pages/Resultados';
import { Visitas } from './pages/Visitas';
import { PlannerGente } from './pages/PlannerGente';
import { Productos } from './pages/Productos';
import { Solicitudes } from './pages/Solicitudes';
import { Ofertas } from './pages/Ofertas';
import { Cobros } from './pages/Cobros';
import { ContratoPublico } from './pages/ContratoPublico';
import { Contratos } from './pages/Contratos';
import { PlantillaContrato } from './pages/PlantillaContrato';
import { Cotizador } from './pages/Cotizador';
import { Tarifas } from './pages/Tarifas';
import { CorreosCobro } from './pages/CorreosCobro';
import { Documents } from './pages/Documents';
import { DocEditor } from './pages/DocEditor';
import { Studio } from './pages/Studio';
import { Archivo } from './pages/Archivo';
import { Terminados } from './pages/Terminados';
import { Galeria } from './pages/Galeria';
import { Tags } from './pages/Tags';
import { Tarjetas } from './pages/Tarjetas';
import { Agenda } from './pages/Agenda';
import { Skills } from './pages/Skills';
import { Settings } from './pages/Settings';
import { Resources } from './pages/Resources';
import { MediaKit } from './pages/MediaKit';
import { MediaKitPublico } from './pages/MediaKitPublico';
import { EmailStudio } from './pages/EmailStudio';
import { More } from './pages/More';
import { CalendarMonth } from './pages/CalendarMonth';
import { Opportunities, Campaigns, Ideas, Contracts, Money } from './pages/Modules';
import { Enlaces } from './pages/Enlaces';
import { EnlacesAdmin } from './pages/EnlacesAdmin';
import { Scripts } from './pages/Scripts';
import { Conectar } from './venta/Conectar';
import { Vitrina } from './venta/Vitrina';
import { LegalVenta } from './venta/LegalVenta';
import { Venta } from './pages/Venta';

function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const signedIn = Boolean(session);
  useEffect(() => {
    if (!signedIn) return;
    markMine();
    void restoreDrive();
  }, [signedIn]);
  if (loading) return <div className="splash">Cargando…</div>;
  if (!session) return <Navigate to="/centro/login" replace />;
  return <>{children}</>;
}

export function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
  if (!configured) {
    return (
      <div className="splash">
        Falta configurar Supabase (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY).
      </div>
    );
  }
  if (VITRINA) return <Vitrina base={`${basename === '/' ? '' : basename}/c/${VITRINA}`} />;
  return (
    <BrowserRouter basename={basename}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={SALE ? <Navigate to="/centro" replace /> : <Portfolio />} />
          {/* Para arrastrar los mini tags sobre la página de verdad (TagStage). */}
          {SALE && <Route path="/vista" element={<Portfolio />} />}
          <Route path="/legal/:doc?" element={SALE ? <LegalVenta /> : <Legal />} />
          {!SALE && <Route path="/media-kit" element={<MediaKitPublico />} />}
          {!SALE && <Route path="/links" element={<Enlaces />} />}
          {!SALE && <Route path="/contrato/:token" element={<ContratoPublico />} />}
          <Route path="/centro/login" element={<Login />} />
          <Route
            path="/centro"
            element={
              <Protected>
                <Shell />
              </Protected>
            }
          >
            <Route index element={<Overview />} />
            <Route path="marcas" element={<Brands />} />
            <Route path="marcas/:id" element={<FichaMarca />} />
            <Route path="post/:id" element={<FichaPost />} />
            <Route path="cuentas" element={<Cuentas />} />
            <Route path="ofertas" element={<Ofertas />} />
            {SALE && <Route path="oportunidades" element={<Opportunities />} />}
            <Route path="campanas" element={<Campaigns />} />
            <Route path="ideas" element={<Ideas />} />
            <Route path="calendario" element={<CalendarMonth />} />
            <Route path="desarrollar" element={<Develop />} />
            {SALE && <Route path="grabacion" element={<Board />} />}
            <Route path="guiones" element={<Scripts />} />
            {!SALE && <Route path="contratos" element={<Contratos />} />}
            <Route path="contratos/plantilla/:type" element={<PlantillaContrato />} />
            <Route path="contratos/registro" element={<Contracts />} />
            <Route path="cotizar" element={<Cotizador />} />
            <Route path="tarifas" element={<Tarifas />} />
            <Route path="finanzas" element={<Money />} />
            <Route path="teleprompter" element={<Teleprompter />} />
            <Route path="portafolio" element={<PortfolioAdmin />} />
            <Route path="portafolio/vista" element={<Portfolio forcePreview />} />
            <Route path="visitas" element={<Visitas />} />
            <Route path="biblioteca" element={<Library />} />
            <Route path="galeria" element={<Galeria />} />
            <Route path="tags" element={<Tags />} />
            {!SALE && <Route path="tarjetas" element={<Tarjetas />} />}
            <Route path="agenda" element={<Agenda />} />
            <Route path="terminados" element={<Terminados />} />
            {SALE && <Route path="edicion" element={<EditRoom />} />}
            <Route path="montaje" element={<Montage />} />
            <Route path="portadas" element={<DesignStudio />} />
            <Route path="reutilizar" element={<Repurpose />} />
            <Route path="publicaciones" element={<Publicaciones />} />
            <Route path="grabar" element={<Grabar />} />
            <Route path="sesion" element={<Sesion />} />
            <Route path="tablero" element={<Tablero />} />
            <Route path="plan" element={<Plan />} />
            <Route path="plan-del-mes" element={<PlanMes />} />
            <Route path="bandeja" element={<Bandeja />} />
            <Route path="avisos" element={<Avisos />} />
            <Route path="equipo" element={<Equipo />} />
            <Route path="mi-marca" element={<MiMarca />} />
            {!SALE && <Route path="adn" element={<Adn />} />}
            <Route path="estratega" element={<Estratega />} />
            <Route path="ganchos" element={<Ganchos />} />
            <Route path="resultados" element={<Resultados />} />
            <Route path="solicitudes" element={<Solicitudes />} />
            {!SALE && <Route path="cobros" element={<Cobros />} />}
            {!SALE && <Route path="cobros/correos" element={<CorreosCobro />} />}
            <Route path="documentos" element={<Documents />} />
            <Route path="documentos/:id" element={<DocEditor />} />
            <Route path="studio" element={<Studio />} />
            <Route path="archivo" element={<Archivo />} />
            {!SALE && <Route path="skills" element={<Skills />} />}
            {!SALE && <Route path="series-ia" element={<Studio ai />} />}
            <Route path="ajustes" element={<Settings />} />
            <Route path="recursos" element={<Resources />} />
            <Route path="media-kit" element={<MediaKit />} />
            <Route path="links" element={<EnlacesAdmin />} />
            {!SALE && <Route path="planner" element={<PlannerGente />} />}
            {!SALE && <Route path="productos" element={<Productos />} />}
            {SALE
              ? <><Route path="conectar" element={<Conectar />} />
                {/* Lo que es solo de Dailin manda a lo más parecido. */}
                {([['cobros', 'documentos'], ['cobros/correos', 'documentos'], ['contratos', 'documentos'], ['tarjetas', ''], ['planner', ''], ['series-ia', 'studio'], ['skills', 'montaje']] as const).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={`/centro/${to}`} replace />} />)}</>
              : <><Route path="venta" element={<Venta />} />
                {GONE.map(([from, to]) => <Route key={from} path={from} element={<Navigate to={`/centro/${to}`} replace />} />)}</>}
            <Route path="email" element={<EmailStudio />} />
            <Route path="mas" element={<More />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
