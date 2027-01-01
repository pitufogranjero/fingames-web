// Pantalla de Meld: gotas de tinta que se arrastran sobre una vecina igual, como en las apps (MeldViews.swift).
import { h, svg, tool, glyph } from './ui.js';

const INKS = ['#B9A6F0', '#9C84E8', '#8467DD', '#7450D2', '#6741B9', '#C2549A', '#E0577E', '#C93C64'];
const WELL = '#E4E6EE', INK = '#2E3140', ACCENT = '#7450D2', SIDE = 330;
/** Color de una gota: más oscuro cuanto mayor es el número (por potencias de dos aproximadas). */
const ink = value => {
  let level = 0;
  for (let v = value; v > 2; v = Math.floor(v / 2)) level++;
  return INKS[Math.min(level, INKS.length - 1)];
};
const f = x => +x.toFixed(2);

/** Medidas del tablero para un lado dado. */
function layout(n, side) {
  const gap = Math.max(2, side * 0.01), cell = (side - gap * (n - 1)) / n;
  return { cell, pitch: cell + gap };
}

/** Dibujo del tablero. `drag`: [casilla, x, y] de la gota que sigue al dedo. `cursor`: casilla del teclado. */
function drawing({ size: n }, values, { side, selected = -1, highlight = -1, drag = null, cursor = -1 }) {
  const { cell, pitch } = layout(n, side), out = [], x = i => i % n * pitch + cell / 2, y = i => Math.floor(i / n) * pitch + cell / 2;
  const circle = (cx, cy, r, more) => out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" ${more}/>`);
  values.forEach((_, i) => circle(x(i), y(i), cell * 0.42, `fill="${WELL}"`));
  // La gota arrastrada se pinta la última, encima de las demás.
  const order = [...values.keys()].filter(i => values[i] && i !== drag?.[0]);
  if (drag) order.push(drag[0]);
  for (const i of order) {
    const r = cell * (i === highlight ? 0.49 : 0.46), cx = x(i) + (drag?.[0] === i ? drag[1] : 0), cy = y(i) + (drag?.[0] === i ? drag[2] : 0);
    const digits = String(values[i]).length, font = cell * (digits >= 3 ? 0.3 : digits === 2 ? 0.38 : 0.46);
    circle(cx, cy, r, `class="drop" fill="${ink(values[i])}"`);
    out.push(`<ellipse cx="${f(cx - r * 0.3)}" cy="${f(cy - r * 0.52)}" rx="${f(r * 0.3)}" ry="${f(r * 0.2)}" fill="#fff" fill-opacity=".35"/>`); // brillo
    if (i === selected) circle(cx, cy, r + 3, `class="chosen" fill="none" stroke="${INK}" stroke-width="3"`);
    out.push(`<text x="${f(cx)}" y="${f(cy + font * 0.36)}" font-size="${f(font)}" font-weight="900" text-anchor="middle" fill="#fff">${values[i]}</text>`);
  }
  if (cursor >= 0) out.push(`<rect x="${f(x(cursor) - cell / 2)}" y="${f(y(cursor) - cell / 2)}" width="${f(cell)}" height="${f(cell)}" rx="${f(cell * 0.2)}" class="cursor" fill="none" stroke="${ACCENT}" stroke-width="3"/>`);
  return svg(`0 0 ${side} ${side}`, out.join(''));
}

export const meldIcon = () => svg('0 0 38 38', `<circle cx="11.4" cy="14.44" r="9.5" fill="${ink(3)}"/><circle cx="25.08" cy="23.56" r="11.78" fill="${ink(6)}"/><text x="25.08" y="27.66" font-size="11.4" font-weight="900" text-anchor="middle" fill="#fff">6</text><text x="11.4" y="17.72" font-size="9.12" font-weight="900" text-anchor="middle" fill="#fff">3</text>`, 'icon');

/** El tablero del día tal como empezaba, para el resultado. */
export const drops = puzzle => h('div', { class: 'picture whole', role: 'img', 'aria-label': 'Tablero completo' }, drawing(puzzle, puzzle.values, { side: 150 }));

export function meldView(game, ctx) {
  const { puzzle } = game, n = puzzle.size;
  const board = h('div', { class: 'meld', role: 'application', tabindex: 0 }), status = h('p', { class: 'tip', 'aria-live': 'polite' });
  const undo = tool('undo', 'Deshacer', () => { game.undo(); changed(); }), hint = tool('hint', 'Pista', () => { game.hint(); changed(); });
  let stroke = null;            // el dedo que arrastra: { id, from, x, y, drag }
  let cursor = 0, keys = false; // casilla del teclado, y si se está usando
  let said = null;

  function paint() {
    board.replaceChildren(drawing(puzzle, game.values, { side: SIDE, selected: game.selected, highlight: game.lastMerge, drag: stroke?.drag, cursor: keys ? cursor : -1 }));
    const value = game.values[cursor], where = `Fila ${Math.floor(cursor / n) + 1}, columna ${cursor % n + 1}: ${value || 'vacía'}${game.selected === cursor ? ', elegida' : ''}. `;
    board.setAttribute('aria-label', `${keys ? where : ''}Tablero de ${n} por ${n}. Quedan ${game.left} gotas.`);
    const text = game.stuck ? 'Sin movimientos: deshaz o pide una pista' : `Quedan ${game.left} gotas · todas suman ${puzzle.total}`;
    if (text !== said) {
      said = text;
      status.replaceChildren(game.stuck ? h('span', { class: 'message bad' }, glyph('alert'), h('span', {}, text)) : text);
    }
    undo.disabled = !game.canUndo; hint.disabled = game.solved;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos }, 900);
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }
  /** Hace una jugada y guarda solo si ha cambiado algo. */
  function play(move) {
    const before = game.values;
    move();
    if (game.values !== before) changed(); else paint();
  }

  const at = (e, box) => {
    const { pitch } = layout(n, box.width), x = e.clientX - box.left, y = e.clientY - box.top;
    if (x < 0 || y < 0 || x > box.width || y > box.height) return -1;
    return Math.min(n - 1, Math.floor(y / pitch)) * n + Math.min(n - 1, Math.floor(x / pitch));
  };
  board.addEventListener('pointerdown', e => {
    const from = at(e, board.getBoundingClientRect());
    if (stroke || e.button !== 0 || from < 0 || game.solved) return;
    board.setPointerCapture(e.pointerId);
    keys = false; cursor = from;
    stroke = { id: e.pointerId, from, x: e.clientX, y: e.clientY, drag: game.values[from] ? [from, 0, 0] : null };
    paint();
  });
  board.addEventListener('pointermove', e => {
    if (e.pointerId !== stroke?.id || !stroke.drag) return;
    // La gota sigue al dedo, como mucho una casilla.
    const scale = SIDE / board.getBoundingClientRect().width, most = layout(n, SIDE).pitch, near = d => Math.max(-most, Math.min(most, d * scale));
    stroke.drag = [stroke.from, near(e.clientX - stroke.x), near(e.clientY - stroke.y)];
    paint();
  });
  board.addEventListener('pointerup', e => {
    if (e.pointerId !== stroke?.id) return;
    const { from, x, y } = stroke, box = board.getBoundingClientRect(), to = at(e, box);
    const moved = Math.hypot(e.clientX - x, e.clientY - y) > layout(n, box.width).cell * 0.4;
    stroke = null;
    play(() => { if (!moved) game.tap(from); else if (to >= 0) game.merge(from, to); });
  });
  board.addEventListener('pointercancel', e => { if (e.pointerId === stroke?.id) { stroke = null; paint(); } });
  // Teclado: flechas para moverse y espacio para elegir una gota y luego su vecina.
  board.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || stroke || game.solved) return;
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], act = (e.key === ' ' || e.key === 'Enter') && !e.repeat;
    if (!move && !act) return;
    e.preventDefault();
    if (move) {
      const r = Math.floor(cursor / n) + move[0], c = cursor % n + move[1];
      if (keys && r >= 0 && c >= 0 && r < n && c < n) cursor = r * n + c;
    }
    keys = true;
    play(() => { if (act) game.tap(cursor); });
  });
  board.addEventListener('blur', () => { if (keys) { keys = false; paint(); } });

  paint();
  return {
    node: h('section', { class: 'play-area' }, status, h('div', { class: 'board meld-board' }, board), h('div', { class: 'tools' }, undo, hint)),
    ready: () => { if (game.solved) finished(); },
  };
}
