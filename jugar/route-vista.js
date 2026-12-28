// Pantalla de Route: tablero, camino de tinta y progreso como en las apps (RouteBoardView.swift y RouteGameView.swift).
import { h, svg, button, tip } from './ui.js';

const INK = '#2E3140', FAINT = '#9AA0B0', DANGER = '#E0577E', WALL = '#5B3DB8', VISITED = '#E6DEFA';
const f = x => +x.toFixed(2);
/** Color del camino: del lila (0, el 1) al rosa (1, la última casilla). */
const ink = t => `rgb(${[[0x93, 0xE0], [0x70, 0x57], [0xE6, 0x7E]].map(([a, b]) => Math.round(a + (b - a) * t)).join()})`;

/** Medidas del tablero para un lado dado. */
function layout(size, side) {
  const gap = Math.max(2, side * 0.008), cell = (side - gap * (size - 1)) / size, pitch = cell + gap;
  return { gap, cell, pitch, x: i => i % size * pitch, y: i => Math.floor(i / size) * pitch };
}

/** Dibujo del tablero, del camino y de los números. `side`: lado al que se va a ver, del que salen los grosores. */
export function drawing({ size, waypoints, walls = [] }, path, { side, solved = false, blocked = 0, excluded = new Set(), cls = '' }) {
  const { gap, cell, x, y } = layout(size, side), cells = size * size, half = cell / 2;
  const rect = (rx, ry, w, hh, r, fill, more = '') => `<rect x="${f(rx)}" y="${f(ry)}" width="${f(w)}" height="${f(hh)}" rx="${f(r)}" fill="${fill}"${more}/>`;
  const circle = (i, r, fill, more = '') => `<circle cx="${f(x(i) + half)}" cy="${f(y(i) + half)}" r="${f(r)}" fill="${fill}"${more}/>`;
  const at = k => ink(k / Math.max(cells - 1, 1)), order = new Map(path.map((c, k) => [c, k])), out = [];

  for (let i = 0; i < cells; i++) {
    out.push(order.has(i) ? rect(x(i), y(i), cell, cell, cell * 0.2, VISITED, ' fill-opacity=".55"') : rect(x(i), y(i), cell, cell, cell * 0.2, '#fff'));
    if (excluded.has(i)) {
      const a = cell * 0.3, b = cell * 0.7, X = d => f(x(i) + d), Y = d => f(y(i) + d);
      out.push(`<path d="M${X(a)} ${Y(a)}L${X(b)} ${Y(b)}M${X(b)} ${Y(a)}L${X(a)} ${Y(b)}" stroke="${FAINT}" stroke-width="3" stroke-linecap="round"/>`);
    }
  }
  const thick = Math.max(4, cell * 0.13), long = cell + gap;
  for (const [a, b] of walls) {
    out.push(b === a + 1 ? rect(x(a) + cell + gap / 2 - thick / 2, y(a) - gap / 2, thick, long, thick / 2, WALL)
      : rect(x(a) - gap / 2, y(a) + cell + gap / 2 - thick / 2, long, thick, thick / 2, WALL));
  }
  const width = cell * 0.42;
  for (let k = 1; k < path.length; k++) {
    const [a, b] = [path[k - 1], path[k]];
    out.push(`<path d="M${f(x(a) + half)} ${f(y(a) + half)}L${f(x(b) + half)} ${f(y(b) + half)}" stroke="${at(k)}" stroke-width="${f(width)}" stroke-linecap="round"/>`);
  }
  // Halo en la cabeza, para saber por dónde se sigue.
  if (!solved && path.length > 1) out.push(circle(path.at(-1), width * 0.625, at(path.length - 1), ' fill-opacity=".25"'));
  const dot = cell * 0.62;
  waypoints.forEach((c, i) => {
    const n = i + 1, warn = blocked === n;
    out.push(circle(c, dot / 2, order.has(c) ? at(order.get(c)) : warn ? DANGER : INK));
    if (warn) out.push(circle(c, dot / 2 + 3, 'none', ` stroke="${DANGER}" stroke-opacity=".5" stroke-width="2"`));
    out.push(`<text x="${f(x(c) + half)}" y="${f(y(c) + half + dot * 0.18)}" font-size="${f(dot * 0.5)}" font-weight="900" text-anchor="middle" fill="#fff">${n}</text>`);
  });
  return svg(`0 0 ${side} ${side}`, out.join(''), cls);
}

export const routeIcon = () => drawing({ size: 3, waypoints: [0, 4, 8] }, [0, 1, 2, 5, 4, 3, 6, 7, 8], { side: 38, solved: true, cls: 'icon' });

/** Camino completo, para el resultado. */
export const solvedPicture = puzzle => h('div', { class: 'picture whole', role: 'img', 'aria-label': 'Camino completo' }, drawing(puzzle, puzzle.solution, { side: 150, solved: true }));

export function routeView(game, ctx) {
  const { puzzle } = game, n = puzzle.size;
  const board = h('div', { class: 'route', role: 'application', tabindex: 0, 'aria-label': `Tablero de ${n} por ${n}, ${puzzle.waypoints.length} números. Usa las flechas para trazar el camino.` });
  const message = tip('Traza un camino desde el 1 por todas las casillas,', 'pasando por los números en orden.');
  const fill = h('span'), count = h('b', {}), progress = h('p', { class: 'route-progress', role: 'img' }, h('span', { class: 'track' }, fill), count);
  const undo = button('Deshacer', () => { game.undo(); changed(); }), clear = button('Borrar', () => { game.clear(); changed(); });
  const hint = button('Pista', () => { game.hint(); changed(); }, 'primary');

  function paint() {
    const { solved, path } = game, part = path.length / puzzle.cells;
    board.replaceChildren(drawing(puzzle, path, { side: 330, solved, blocked: game.blocked, excluded: game.excluded }));
    if (game.warning) message.set(game.warning, 'bad'); else message.set(game.message);
    count.textContent = `${path.length}/${puzzle.cells}`;
    fill.style.setProperty('width', `${part * 100}%`);
    fill.style.setProperty('background', `linear-gradient(90deg,${ink(0)},${ink(part)})`);
    progress.setAttribute('aria-label', `Casillas recorridas: ${path.length} de ${puzzle.cells}`);
    undo.disabled = !game.canUndo; clear.disabled = solved || !path.length; hint.disabled = solved;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos }, 900);
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }

  let stroke = null;
  const at = e => {
    const box = board.getBoundingClientRect(), { pitch } = layout(n, box.width), px = e.clientX - box.left, py = e.clientY - box.top;
    if (px < 0 || py < 0 || px > box.width || py > box.height) return -1;
    return Math.min(n - 1, Math.floor(py / pitch)) * n + Math.min(n - 1, Math.floor(px / pitch));
  };
  board.addEventListener('pointerdown', e => {
    const cell = at(e);
    if (stroke !== null || e.button !== 0 || cell < 0 || game.solved) return;
    board.setPointerCapture(e.pointerId);
    stroke = e.pointerId;
    game.begin(cell); changed();
  });
  board.addEventListener('pointermove', e => {
    if (e.pointerId !== stroke || game.solved) return;
    const path = game.path, blocked = game.blocked;
    const events = e.getCoalescedEvents?.() || [];
    for (const point of events.length ? events : [e]) { const cell = at(point); if (cell >= 0) game.drag(cell); }
    if (game.path !== path || game.blocked !== blocked) changed();
  });
  for (const type of ['pointerup', 'pointercancel']) board.addEventListener(type, e => {
    if (e.pointerId !== stroke) return;
    stroke = null;
    game.end();
    if (!game.solved) { paint(); ctx.save(); }
  });
  // Teclado: las flechas alargan el camino, o lo recortan al volver atrás.
  board.addEventListener('keydown', e => {
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!move || e.ctrlKey || e.metaKey || e.altKey || stroke !== null || game.solved) return;
    e.preventDefault();
    if (game.head === undefined) game.begin(puzzle.waypoints[0]);
    else {
      const r = Math.floor(game.head / n) + move[0], c = game.head % n + move[1];
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      game.begin(game.head); game.drag(r * n + c);
    }
    game.end(); changed();
  });

  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el, h('div', { class: 'board route-board' }, board), progress, h('div', { class: 'actions three' }, undo, clear, hint)),
    ready: () => { if (game.solved) finished(); },
  };
}
