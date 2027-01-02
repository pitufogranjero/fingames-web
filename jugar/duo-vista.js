// Pantalla de Duo: rejilla de soles y lunas como en las apps (Duo.swift).
import { h, svg, tip, tool } from './ui.js';
import { SUN, MOON } from './duo.js';

const SUN_COLOR = '#F2A93B', MOON_COLOR = '#3D4C8F', GIVEN = '#E4DEF3', DANGER = '#E0577E', DANGER_SOFT = '#FFE3EA', ACCENT = '#7450D2', SIDE = 330;
const f = x => +x.toFixed(2);

/** Medidas del tablero para un lado dado. */
function layout(n, side) {
  const gap = Math.max(2, side * 0.01), cell = (side - gap * (n - 1)) / n;
  return { cell, pitch: cell + gap };
}
/** Luna: un círculo al que le falta otro igual, corrido arriba a la derecha. */
function moon(cx, cy, r) {
  const at = (x, y) => `${f(cx + x * r)} ${f(cy + y * r)}`;
  return `<path d="M${at(-0.136, -0.9907)}A${f(r)} ${f(r)} 0 1 0 ${at(0.776, 0.6307)}A${f(r)} ${f(r)} 0 0 1 ${at(-0.136, -0.9907)}Z" fill="${MOON_COLOR}"/>`;
}

/** Dibujo del tablero. `side`: lado al que se va a ver. `cursor`: casilla del teclado. */
function drawing(n, cells, { side, givens = [], bad = new Set(), cursor = -1, cls = '' }) {
  const { cell, pitch } = layout(n, side), out = [];
  cells.forEach((v, i) => {
    const x = i % n * pitch, y = Math.floor(i / n) * pitch, c = cell / 2;
    const box = more => `<rect x="${f(x)}" y="${f(y)}" width="${f(cell)}" height="${f(cell)}" rx="${f(cell * 0.2)}" ${more}/>`;
    out.push(box(`fill="${bad.has(i) ? DANGER_SOFT : givens[i] ? GIVEN : '#fff'}"`));
    if (v === SUN) out.push(`<circle cx="${f(x + c)}" cy="${f(y + c)}" r="${f(cell * 0.3)}" fill="${SUN_COLOR}"/>`);
    if (v === MOON) out.push(moon(x + c, y + c, cell * 0.3));
    if (bad.has(i)) out.push(box(`class="bad" fill="none" stroke="${DANGER}" stroke-width="2"`));
    if (i === cursor) out.push(box(`class="cursor" fill="none" stroke="${ACCENT}" stroke-width="3"`));
  });
  return svg(`0 0 ${side} ${side}`, out.join(''), cls);
}

export const duoIcon = () => drawing(2, [SUN, MOON, MOON, SUN], { side: 38, cls: 'icon' });
/** Tablero completo, para el resultado. */
export const sky = ({ size, solution, givens }) => h('div', { class: 'picture whole', role: 'img', 'aria-label': 'Tablero completo' }, drawing(size, solution, { side: 150, givens }));

export function duoView(game, ctx) {
  const { puzzle } = game, { size: n, givens } = puzzle;
  const board = h('div', { class: 'duo', role: 'application', tabindex: 0 }), message = tip('Toca una casilla: sol, luna o vacía.');
  const undo = tool('undo', 'Deshacer', () => { game.undo(); changed(); }), hint = tool('hint', 'Pista', () => { game.hint(); changed(); });
  let cursor = 0, keys = false; // casilla del teclado, y si se está usando

  function paint() {
    const { cells } = game, bad = ctx.showConflicts ? game.conflicts : new Set();
    board.replaceChildren(drawing(n, cells, { side: SIDE, givens, bad, cursor: keys ? cursor : -1 }));
    const where = `Fila ${Math.floor(cursor / n) + 1}, columna ${cursor % n + 1}: ${['vacía', 'sol', 'luna'][cells[cursor]]}${givens[cursor] ? ', fija' : ''}${bad.has(cursor) ? ', no cuadra' : ''}. `;
    board.setAttribute('aria-label', `${keys ? where : ''}Tablero de ${n} por ${n}. ${cells.filter(Boolean).length} de ${n * n} casillas puestas.`);
    message.set(bad.size ? 'Hay tres iguales seguidos o sobran de uno' : '', 'bad');
    undo.disabled = !game.canUndo; hint.disabled = game.solved;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos }, 900);
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }
  function tap(cell) {
    const before = game.cells;
    game.tap(cell);
    if (game.cells !== before) changed(); else paint();
  }

  board.addEventListener('click', e => {
    const box = board.getBoundingClientRect(), { pitch } = layout(n, box.width), at = d => Math.max(0, Math.min(n - 1, Math.floor(d / pitch)));
    if (game.solved) return;
    keys = false;
    cursor = at(e.clientY - box.top) * n + at(e.clientX - box.left);
    tap(cursor);
  });
  // Teclado: flechas para moverse y espacio para cambiar la casilla.
  board.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || game.solved) return;
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], act = (e.key === ' ' || e.key === 'Enter') && !e.repeat;
    if (!move && !act) return;
    e.preventDefault();
    if (move && keys) {
      const r = Math.floor(cursor / n) + move[0], c = cursor % n + move[1];
      if (r >= 0 && c >= 0 && r < n && c < n) cursor = r * n + c;
    }
    keys = true;
    if (act) tap(cursor); else paint();
  });
  board.addEventListener('blur', () => { if (keys) { keys = false; paint(); } });

  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el, h('div', { class: 'board duo-board' }, board), h('div', { class: 'tools' }, undo, hint)),
    ready: () => { if (game.solved) finished(); },
  };
}
