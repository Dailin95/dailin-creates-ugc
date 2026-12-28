import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { showAs } from '../lib/yo';
import { AuthProvider } from '../lib/auth';
import { Portfolio } from '../pages/Portfolio';
import { Enlaces } from '../pages/Enlaces';
import { MediaKitPublico } from '../pages/MediaKitPublico';
import { LegalVenta } from './LegalVenta';

/** Lo público de una compradora: su portafolio, sus links y su media kit. Sin sesión: la base solo contesta lo que ella publicó. */
export function Vitrina({ base }: { base: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void supabase.from('portfolio_settings').select('display_name').eq('is_published', true).maybeSingle().then(({ data }) => {
      const n = (data as { display_name: string | null } | null)?.display_name ?? '';
      showAs(n);
      document.title = n || 'Portafolio';
      setReady(true);
    });
  }, []);
  if (!ready) return <div className="splash">Cargando…</div>;
  return (
    <BrowserRouter basename={base}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Portfolio />} />
          <Route path="/links" element={<Enlaces />} />
          <Route path="/media-kit" element={<MediaKitPublico />} />
          <Route path="/legal/:doc?" element={<LegalVenta open />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
