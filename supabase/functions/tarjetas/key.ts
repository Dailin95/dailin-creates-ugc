// Busca la llave de Stripe en los secretos de Supabase. Aquí no hay ninguna llave escrita.
// STRIPE_SECRET_KEY o, si se guardó con otro nombre, la llave secreta que esté en un secreto con «stripe» o que sea de cobro real.
const SECRET = /^(sk|rk)_(live|test)_\w+$/;
export const vars = Object.entries(Deno.env.toObject()).map(([n, v]) => [n, v.trim()] as const);
export const KEY = [vars.find(([n]) => n === 'STRIPE_SECRET_KEY'), ...vars.filter(([n]) => /stripe/i.test(n)), ...vars.filter(([, v]) => /^(sk|rk)_live_/.test(v))].find((x) => x && SECRET.test(x[1]))?.[1] ?? '';
export const LIVE = /^(sk|rk)_live_/.test(KEY);
/** Solo nombres y tipo, nunca valores: ayuda a ver si se guardó la llave pública por error. */
export const secretNames = () => vars.filter(([n, v]) => /stripe/i.test(n) || /^(sk|rk|pk)_/.test(v)).map(([n, v]) => `${n}:${/^(sk|rk|pk)_(live|test)_/.exec(v)?.[0] ?? 'otro formato'}`);
