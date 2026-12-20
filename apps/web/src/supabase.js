import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_ESM } from './config.js';

let sb = null;
let loadError = null;
try {
  const { createClient } = await import(SUPABASE_ESM);
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
} catch (e) {
  loadError = e;
}
export { sb, loadError };
