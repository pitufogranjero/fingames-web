// Cliente mínimo de Supabase: inicio de sesión con Google o Apple (PKCE), tablas y funciones.
// La clave publicable es pública por diseño; lo que puede hacer cada usuario lo deciden las reglas RLS.

const URL_BASE = 'https://swqlfmdgyxtbmadvkbuy.supabase.co';
const KEY = 'sb_publishable_Ut7zL66A-jQ7kpbqNR80Gw_gI8CYcBo';
const SESSION = 'fingames.session', VERIFIER = 'fingames.verifier';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function session() {
  try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; }
}
const setSession = s => s ? localStorage.setItem(SESSION, JSON.stringify(s)) : localStorage.removeItem(SESSION);

async function send(path, { method = 'GET', body, token, prefer } = {}) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${URL_BASE}/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* respuesta sin JSON */ }
  if (!res.ok) throw new ApiError(res.status, data?.message || data?.msg || data?.error_description || data?.error || `HTTP ${res.status}`);
  return data;
}

// Sesión ----------------------------------------------------------------------

const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function signIn(provider) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem(VERIFIER, verifier);
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const q = new URLSearchParams({ provider, redirect_to: location.origin + location.pathname, code_challenge: challenge, code_challenge_method: 's256' });
  location.assign(`${URL_BASE}/auth/v1/authorize?${q}`);
}

async function token(grant, body) {
  const t = await send(`auth/v1/token?grant_type=${grant}`, { method: 'POST', body });
  return { access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000, user: t.user.id };
}

/** Vuelta de Google o Apple. Devuelve un mensaje de error, o '' si todo va bien o no había vuelta. */
export async function finishSignIn() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code'), failed = q.get('error');
  if (!code && !failed) return '';
  history.replaceState(null, '', location.pathname);
  const verifier = sessionStorage.getItem(VERIFIER);
  sessionStorage.removeItem(VERIFIER);
  if (failed === 'access_denied') return '';
  if (failed || !verifier) return 'No se ha podido iniciar sesión. Inténtalo otra vez.';
  try { setSession(await token('pkce', { auth_code: code, code_verifier: verifier })); return ''; }
  catch { return 'No se ha podido iniciar sesión. Inténtalo otra vez.'; }
}

export async function signOut() {
  const s = session();
  setSession(null);
  if (s) await send('auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}

/** Token válido. El candado evita que dos pestañas renueven a la vez (el de renovación es de un solo uso). */
async function accessToken() {
  const fresh = s => s && s.expires - Date.now() > 60000;
  if (fresh(session())) return session().access;
  const renew = async () => {
    const s = session();
    if (!s) throw new ApiError(401, 'sin sesión');
    if (fresh(s)) return s.access;
    // Si mientras tanto se ha cerrado o cambiado la sesión, la respuesta ya no vale.
    const same = () => session()?.refresh === s.refresh;
    let renewed;
    try { renewed = await token('refresh_token', { refresh_token: s.refresh }); }
    catch (e) {
      if (e.status !== 400 && e.status !== 401) throw e;
      if (same()) setSession(null);
      throw new ApiError(401, 'sin sesión');
    }
    if (!same()) throw new ApiError(401, 'sin sesión');
    setSession(renewed);
    return renewed.access;
  };
  return navigator.locks ? navigator.locks.request('fingames.refresh', renew) : renew();
}

// Datos -----------------------------------------------------------------------

export const select = async (table, query) => send(`rest/v1/${table}?${new URLSearchParams(query)}`, { token: await accessToken() });
export const insert = async (table, body, resolution) => send(`rest/v1/${table}`, {
  method: 'POST', body, token: await accessToken(), prefer: `return=minimal${resolution ? `,resolution=${resolution}-duplicates` : ''}`,
});
/** Inserta y devuelve la fila guardada. */
export const create = async (table, body, select) => (await send(`rest/v1/${table}?${new URLSearchParams({ select })}`, { method: 'POST', body, token: await accessToken(), prefer: 'return=representation' }))[0];
export const update = async (table, body, query) => send(`rest/v1/${table}?${new URLSearchParams(query)}`, { method: 'PATCH', body, token: await accessToken(), prefer: 'return=minimal' });
/** Sin filtro no borra nada: siempre hay que decir qué filas. */
export const remove = async (table, query) => {
  if (!Object.keys(query).length) throw new Error('falta el filtro');
  return send(`rest/v1/${table}?${new URLSearchParams(query)}`, { method: 'DELETE', token: await accessToken(), prefer: 'return=minimal' });
};
export const rpc = async (name, params = {}) => send(`rest/v1/rpc/${name}`, { method: 'POST', body: params, token: await accessToken() });
