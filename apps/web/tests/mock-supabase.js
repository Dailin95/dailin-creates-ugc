// Mock en memoria de supabase-js para pruebas de UI sin red.
const db = (window.__DB__ ||= {});
let session = window.__SESSION__ ?? null;
const listeners = [];
const uuid = () => crypto.randomUUID();
function builder(table) {
  const st = { op: 'select', filters: [], order: null, limit: null, single: false, head: false, count: false, payload: null };
  const rows = () => (db[table] ||= []);
  const b = {
    select(_c, o = {}) { if (st.op === 'select') st.op = 'select'; st.head = !!o.head; st.count = !!o.count; return b; },
    insert(p) { st.op = 'insert'; st.payload = p; return b; },
    update(p) { st.op = 'update'; st.payload = p; return b; },
    upsert(p) { st.op = 'upsert'; st.payload = p; return b; },
    delete() { st.op = 'delete'; return b; },
    eq(k, v) { st.filters.push((r) => r[k] === v); return b; },
    in(k, a) { st.filters.push((r) => a.includes(r[k])); return b; },
    gte(k, v) { st.filters.push((r) => r[k] >= v); return b; },
    lt(k, v) { st.filters.push((r) => r[k] < v); return b; },
    order(k, o = {}) { st.order = [k, o.ascending !== false]; return b; },
    limit(n) { st.limit = n; return b; },
    maybeSingle() { st.single = 'maybe'; return b; },
    single() { st.single = 'one'; return b; },
    then(res, rej) { return run().then(res, rej); },
  };
  async function run() {
    const R = rows();
    const match = (r) => st.filters.every((f) => f(r));
    if (st.op === 'insert' || st.op === 'upsert') {
      const arr = [].concat(st.payload).map((p) => ({ id: uuid(), owner_id: 'u1', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...p }));
      if (st.op === 'upsert') { // sustituye por owner_id (+slug)
        arr.forEach((n) => { const i = R.findIndex((r) => r.owner_id === n.owner_id && (n.slug ? r.slug === n.slug : true)); if (i >= 0) { n.id = R[i].id; R[i] = { ...R[i], ...n }; } else R.push(n); });
      } else R.push(...arr);
      const out = st.single ? arr[0] : arr;
      return { data: out, error: null };
    }
    if (st.op === 'update') { R.filter(match).forEach((r) => Object.assign(r, st.payload)); return { data: null, error: null }; }
    if (st.op === 'delete') { db[table] = R.filter((r) => !match(r)); return { data: null, error: null }; }
    let out = R.filter(match);
    if (st.order) { const [k, asc] = st.order; out = [...out].sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)); }
    if (st.limit) out = out.slice(0, st.limit);
    if (st.head) return { data: null, count: out.length, error: null };
    if (st.single) return { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }
  return b;
}
export function createClient() {
  return {
    from: builder,
    auth: {
      getSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: { user: session?.user } }),
      signInWithPassword: async ({ email, password }) => {
        if (password !== 'ok') return { error: { message: 'Invalid login credentials' } };
        session = { user: { id: 'u1', email } }; return { error: null };
      },
      signInWithOtp: async () => ({ error: null }),
      verifyOtp: async ({ token, email }) => { if (token !== '123456') return { error: { message: 'Token has expired or is invalid' } }; session = { user: { id: 'u1', email } }; return { error: null }; },
      setSession: async () => ({}),
      signOut: async () => { session = null; return {}; },
    },
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (p) => ({ data: { publicUrl: 'data:,' + p } }) }) },
  };
}
