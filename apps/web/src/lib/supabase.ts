import { VITRINA } from './edicion';
import { createClient } from '@supabase/supabase-js';
import { sessionStore } from './sesion';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);

// La URL y la llave pública (anon/publishable) son públicas por diseño.
// La seguridad real está en RLS + Auth. Nunca poner aquí la service_role.
export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  // La página pública de una compradora se lee sin sesión y dice de quién es: la base solo contesta lo que ella publicó.
  ...(VITRINA ? { global: { headers: { 'x-vitrina': VITRINA } } } : {}),
  auth: VITRINA ? { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'vitrina' } : { storage: sessionStore, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});
