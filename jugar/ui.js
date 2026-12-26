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

/** Zona de encima del tablero: las reglas, o un aviso (choque o pista) mientras lo haya, como en las apps. */
export function tip(...rules) {
  const el = h('p', { class: 'tip', 'aria-live': 'polite' });
  let now;
  const set = (text = '', kind = 'hint') => {
    const key = text && kind + text;
    if (key === now) return;
    now = key;
    el.replaceChildren(...(text ? [h('span', { class: `message ${kind}` }, text)] : rules.flatMap((t, i) => i ? [h('br'), t] : [t])));
  };
  set();
  return { el, set };
}
