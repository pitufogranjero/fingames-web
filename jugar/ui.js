// Piezas de interfaz que comparten el inicio y todos los juegos.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(2).filter(c => c !== null && c !== undefined && c !== false));
  return el;
}
export function svg(viewBox, inner, cls = '') {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="${viewBox}" class="${cls}" aria-hidden="true">${inner}</svg>`; // solo dibujos fijos del código
  return t.content.firstChild;
}
export const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const button = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...props }, label);

const TOOLS = {
  undo: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  erase: '<path d="M9 5h12v14H9l-6-7zM12 9l5 6M17 9l-5 6"/>',
  notes: '<path d="m4 20 1-5L16 4l4 4L9 19zM14 6l4 4"/>',
  hint: '<path d="M9 18h6M10 21h4M8 15a7 7 0 1 1 8 0z"/>',
  reset: '<path d="M4 4v6h6M4.5 10A8 8 0 1 1 4 14"/>',
};
/** Botón de herramienta con icono (GameToolButton en iOS). */
export const tool = (icon, label, onclick) => h('button', { type: 'button', class: 'tool', onclick }, svg('0 0 24 24', TOOLS[icon]), h('span', {}, label));

/** Zona de encima del tablero: las reglas, o un aviso (choque o pista) mientras lo haya, como en las apps. */
export function tip(...rules) {
  const el = h('p', { class: 'tip', 'aria-live': 'polite' });
  let now;
  const set = (text = '', kind = 'hint') => {
    const key = text && kind + text;
    if (key === now) return;
    now = key;
    el.replaceChildren(...(text ? [h('span', { class: `message ${kind}` }, glyph(kind === 'bad' ? 'alert' : 'bulb'), h('span', {}, text))] : rules.flatMap((t, i) => i ? [h('br'), t] : [t])));
  };
  set();
  return { el, set };
}

const PATHS = {
  flame: '<path d="M13 2c1 4-1 5.5-3 8-1-1-1.3-2-1.2-3.2C6 9 4.5 11.5 4.5 14.5a7.5 7.5 0 0 0 15 0C19.5 9 15.5 7 13 2Zm-1 17.5a3 3 0 0 1-3-3c0-2 1.8-2.8 3-5 1.2 2.2 3 3 3 5a3 3 0 0 1-3 3Z"/>',
  person: '<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><circle cx="12" cy="7.5" r="4"/><path d="M4 20.5c0-4 3.5-6 8-6s8 2 8 6Z"/></g>',
  people: '<circle cx="12" cy="8" r="3.6"/><circle cx="4.6" cy="9.5" r="2.5"/><circle cx="19.4" cy="9.5" r="2.5"/><path d="M5.8 19c0-3.6 2.6-5.8 6.2-5.8s6.2 2.2 6.2 5.8Z"/><path d="M0 18c0-3 1.7-4.9 4.6-4.9.8 0 1.3.1 1.7.3A7.3 7.3 0 0 0 4 18ZM24 18c0-3-1.7-4.9-4.6-4.9-.8 0-1.3.1-1.7.3A7.3 7.3 0 0 1 20 18Z"/>',
  chat: '<path d="M4 3h11a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9l-4 3.5V14H4a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"/><path d="M20 8v3.5a4.5 4.5 0 0 1-4.5 4.5h-5L9.6 17a3 3 0 0 0 2 .8H16l4 3.2v-3.4a3 3 0 0 0 3-3V11a3 3 0 0 0-3-3Z"/>',
  trophy: '<path d="M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.8V18h3.5v3h-9v-3H11v-2.2A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4Zm-2 4v1a3 3 0 0 0 2 2.8V7Zm14 0h-2v3.8A3 3 0 0 0 19 8Z"/>',
  calendar: '<path d="M7 2h2.5v2h5V2H17v2h1.5A2.5 2.5 0 0 1 21 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-12A2.5 2.5 0 0 1 5.5 4H7Zm-1.5 7.5v9h13v-9Z"/>',
  medal: '<path d="M6 2h4l2 5 2-5h4l-3.6 7.6a6.5 6.5 0 1 1-4.8 0ZM12 12l-1.1 2.3-2.5.3 1.8 1.8-.4 2.5L12 17.7l2.2 1.2-.4-2.5 1.8-1.8-2.5-.3Z"/>',
  share: '<path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M12 15V3M8 6.5 12 3l4 3.5M8 10H5v11h14V10h-3"/>',
  info: '<g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.2v.1"/></g>',
  games: '<path d="M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Zm11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Z"/>',
  phone: '<path d="M8 1.5h8A2.5 2.5 0 0 1 18.5 4v16a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 20V4A2.5 2.5 0 0 1 8 1.5ZM8 5v13h8V5Z"/>',
  chevron: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m9 5 7 7-7 7"/>',
  back: '<path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="m15 4.5-7.5 7.5 7.5 7.5"/>',
  close: '<path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" d="m5.5 5.5 13 13M18.5 5.5l-13 13"/>',
  send: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M12 19.5V5M6 10.5 12 4.5l6 6"/>',
  heartless: '<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.5c0-2.8 2-5 4.7-5 2 0 3.7 1 4.8 2.8 1.1-1.8 2.8-2.8 4.8-2.8 2.7 0 4.7 2.2 4.7 5 0 3.5-2.5 7-9.5 12Z"/><path d="m3 2 18 19"/></g>',
  alert: '<path fill-rule="evenodd" d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm-1.4 5h2.8l-.4 7.2h-2Zm1.4 8.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"/>',
  bulb: '<path d="M12 1.5a7.5 7.5 0 0 0-4.5 13.5c.8.7 1.3 1.5 1.4 2.5h6.2c.1-1 .6-1.8 1.4-2.5A7.5 7.5 0 0 0 12 1.5ZM9 19h6v1.2c0 1.3-1.3 2.3-3 2.3s-3-1-3-2.3Z"/>',
  smile: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M8 14.5c2 2.7 6 2.7 8 0M8.8 9.2v.1M15.2 9.2v.1"/></g>',
};
export const glyph = (name, cls = '') => svg('0 0 24 24', PATHS[name], `glyph ${cls}`);

export const COLORS = 9; // colores de avatar (clases c0…c8)
export const avatar = (alias, color, size = 'mid') => h('span', { class: `avatar ${size} c${Math.abs(color || 0) % COLORS}`, 'aria-hidden': 'true' }, ([...(alias || '?')][0]).toUpperCase());

/** Cabecera de una pantalla: con atrás y el título al lado, o con el título en el centro y la X (las hojas de la app). */
export const header = (title, back) => h('header', { class: 'screen-head' }, h('a', { href: back, class: 'round', 'aria-label': 'Volver' }, glyph('back')), h('h1', {}, title));
export const sheetHeader = title => h('header', { class: 'bar' }, h('span'), h('h1', { class: 'sheet-title' }, title), h('a', { href: '#', class: 'round', 'aria-label': 'Cerrar' }, glyph('close')));

/** Interruptor. `onchange(valor)` puede ser asíncrono: si falla, vuelve a como estaba. */
export function toggle(title, detail, on, onchange, onerror = () => {}) {
  const input = h('input', { type: 'checkbox', role: 'switch', checked: on });
  input.addEventListener('change', async () => {
    const value = input.checked;
    input.disabled = true;
    try { await onchange(value); } catch (e) { input.checked = !value; onerror(e); }
    input.disabled = false;
  });
  return h('label', { class: 'switch' }, h('span', { class: 'grow' }, h('b', {}, title), h('span', { class: 'muted small' }, detail)), input);
}

/** Hoja con un contenido propio. `build(cerrar)` devuelve los nodos; la promesa da lo que se pase a `cerrar`, o null. */
export function sheet(title, build) {
  return new Promise(resolve => {
    let value = null;
    const d = h('dialog', { class: 'panel', 'aria-labelledby': 'hoja' });
    const close = v => { value = v ?? null; d.close(); };
    d.append(h('h2', { id: 'hoja', class: 'center' }, title), ...[build(close)].flat().filter(Boolean));
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { d.remove(); resolve(value); });
    document.body.append(d);
    d.showModal();
  });
}
/** Pregunta con varias respuestas: [texto, valor, clase]. */
export const ask = (title, text, options) => sheet(title, close => [
  text && h('p', { class: 'center muted' }, text),
  h('div', { class: 'stack' }, options.map(([label, value, cls = '']) => button(label, () => close(value), cls)), button('Cancelar', () => close(null), 'link'))]);

/** Comparte con el menú del móvil, o copia en el ordenador. */
export async function share(btn, text) {
  const label = [...btn.childNodes];
  const say = t => { btn.replaceChildren(t); setTimeout(() => btn.replaceChildren(...label), 2000); };
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); say('Copiado'); }
  } catch (e) { if (e.name !== 'AbortError') say('No se ha podido compartir'); }
}

export function errorText(e) {
  if (e?.status === 401) return 'Tu sesión ha caducado. Vuelve a entrar.';
  if (!e?.status) return 'Sin conexión. Comprueba tu red e inténtalo de nuevo.';
  return `Algo ha fallado (error ${e.status}). Inténtalo de nuevo.`;
}
