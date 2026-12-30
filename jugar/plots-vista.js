// Pantalla de Plots: huerto, parcelas y etiquetas como en las apps (PlotsViews.swift).
import { h, svg, tip, tool } from './ui.js';
import { between, area, parse } from './plots.js';

const FIELDS = ['#CFE8C4', '#F6E2A6', '#D8E9F2', '#F3D0BE', '#E2DAF5', '#E8EFB8', '#C9E6DD', '#F7D7E2'];
const SOIL = '#F4EFE6', BORDER = '#3F5A2E', INK = '#2E3140', ACCENT = '#7450D2', ACCENT_DARK = '#5B3DB8', DANGER = '#E0577E', DANGER_SOFT = '#FFE3EA';
const TAGS = { wide: [0.82, 0.5], tall: [0.5, 0.82], square: [0.64, 0.64] }; // la etiqueta tiene la forma de su parcela
const f = x => +x.toFixed(2);

/** Medidas del tablero para un lado dado. */
function layout(n, side) {
  const gap = Math.max(2, side * 0.01), cell = (side - gap * (n - 1)) / n;
  return { cell, pitch: cell + gap };
}

/** Dibujo del tablero. `side`: lado al que se va a ver, del que salen los grosores. `cursor`: casilla del teclado. */
function drawing(puzzle, plots, { side, wrong = [], preview = null, cursor = -1, cls = '' }) {
  const n = puzzle.size, { cell, pitch } = layout(n, side), radius = cell * 0.18, out = [];
  const rect = (x, y, w, hh, r, more) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(hh)}" rx="${f(r)}" ${more}/>`;
  const span = ([t, l, b, r], inset, more) => rect(l * pitch + inset, t * pitch + inset, (r - l) * pitch + cell - 2 * inset, (b - t) * pitch + cell - 2 * inset, radius * 1.4, more);
  const text = (x, y, size, fill, value) => `<text x="${f(x)}" y="${f(y + size * 0.36)}" font-size="${f(size)}" font-weight="900" text-anchor="middle" fill="${fill}">${value}</text>`;

  for (let i = 0; i < puzzle.cells; i++) out.push(rect(i % n * pitch, Math.floor(i / n) * pitch, cell, cell, radius, `fill="${SOIL}"`));
  for (const p of plots) {
    const bad = wrong.includes(p), dash = puzzle.cluesIn(p).length ? '' : ' stroke-dasharray="5 4"';
    out.push(span(p, 1, `fill="${bad ? DANGER_SOFT : FIELDS[(p[0] * n + p[1]) % 8]}" stroke="${bad ? DANGER : BORDER}" stroke-width="${f(Math.max(2.5, cell * 0.08))}"${dash}`));
  }
  if (preview) {
    out.push(span(preview, 0, `fill="${ACCENT}" fill-opacity=".18" stroke="${ACCENT}" stroke-width="2.5"`));
    out.push(text(preview[3] * pitch + cell * 0.78, preview[0] * pitch + cell * 0.2, cell * 0.32, ACCENT_DARK, area(preview)));
  }
  puzzle.clues.forEach((total, i) => {
    if (!total) return;
    const [w, hh] = TAGS[puzzle.shapes[i]], x = i % n * pitch + cell / 2, y = Math.floor(i / n) * pitch + cell / 2;
    out.push(rect(x - cell * w / 2, y - cell * hh / 2, cell * w, cell * hh, cell * 0.1, `fill="#fff" stroke="${INK}" stroke-opacity=".7" stroke-width="${f(Math.max(1.2, cell * 0.035))}"`));
    out.push(text(x, y, cell * 0.34, INK, total));
  });
  if (cursor >= 0) out.push(rect(cursor % n * pitch + 2, Math.floor(cursor / n) * pitch + 2, cell - 4, cell - 4, radius, `class="cursor" fill="none" stroke="${ACCENT}" stroke-width="3"`));
  return svg(`0 0 ${side} ${side}`, out.join(''), cls);
}

const ICON_PLOTS = [[0, 0, 0, 3], [1, 0, 1, 1], [1, 2, 3, 3], [2, 0, 3, 1]];
export function plotsIcon() {
  const puzzle = parse('4:4...2.6.4.......');
  puzzle.solution = ICON_PLOTS;
  return drawing(puzzle, ICON_PLOTS.slice(0, 3), { side: 38, cls: 'icon' }); // la última, sin marcar, como en la app
}
/** Huerto completo, para el resultado. */
export const garden = puzzle => h('div', { class: 'picture whole', role: 'img', 'aria-label': 'Tablero completo' }, drawing(puzzle, puzzle.solution, { side: 150 }));

export function plotsView(game, ctx) {
  const { puzzle } = game, n = puzzle.size;
  const board = h('div', { class: 'plots', role: 'application', tabindex: 0 });
  const message = tip('Arrastra para marcar una parcela.', 'Tócala para borrarla.');
  const undo = tool('undo', 'Deshacer', () => { game.undo(); changed(); }), hint = tool('hint', 'Pista', () => { game.hint(); changed(); });
  let start = -1, current = -1, stroke = null; // casillas del trazo, y el dedo que lo hace
  let cursor = 0, keys = false;                // casilla del teclado, y si se está usando

  function paint() {
    const wrong = ctx.showConflicts ? game.wrong : [];
    const preview = start >= 0 && start !== current ? between(start, current, n) : null;
    board.replaceChildren(drawing(puzzle, game.plots, { side: 330, wrong, preview, cursor: keys ? cursor : -1 }));
    const clue = puzzle.clues[cursor], where = `Fila ${Math.floor(cursor / n) + 1}, columna ${cursor % n + 1}${clue ? `, número ${clue}, ${{ square: 'cuadrada', wide: 'apaisada', tall: 'alargada' }[puzzle.shapes[cursor]]}` : ''}${game.plotAt(cursor) ? ', en una parcela' : ''}. `;
    board.setAttribute('aria-label', `${keys ? where : ''}Tablero de ${n} por ${n}. ${game.covered} de ${puzzle.cells} casillas en parcelas.`);
    message.set(wrong.length ? 'Hay una parcela que no cuadra' : '', 'bad');
    undo.disabled = !game.canUndo; hint.disabled = game.solved;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos }, 900);
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }
  /** Termina el trazo: marca la parcela, o la borra si es una sola casilla. */
  function finish() {
    const a = start, b = current, before = game.plots;
    start = current = -1;
    game.draw(a, b);
    if (game.plots !== before) changed(); else paint();
  }

  const at = e => {
    const box = board.getBoundingClientRect(), { pitch } = layout(n, box.width), x = e.clientX - box.left, y = e.clientY - box.top;
    if (x < 0 || y < 0 || x > box.width || y > box.height) return -1;
    return Math.min(n - 1, Math.floor(y / pitch)) * n + Math.min(n - 1, Math.floor(x / pitch));
  };
  board.addEventListener('pointerdown', e => {
    const cell = at(e);
    if (stroke !== null || e.button !== 0 || cell < 0 || game.solved) return;
    board.setPointerCapture(e.pointerId);
    stroke = e.pointerId; keys = false;
    start = current = cursor = cell;
    paint();
  });
  board.addEventListener('pointermove', e => {
    const cell = e.pointerId === stroke ? at(e) : -1;
    if (cell >= 0 && cell !== current) { current = cursor = cell; paint(); }
  });
  board.addEventListener('pointerup', e => {
    if (e.pointerId !== stroke) return;
    stroke = null;
    finish();
  });
  board.addEventListener('pointercancel', e => {
    if (e.pointerId !== stroke) return;
    stroke = null; start = current = -1;
    paint();
  });
  // Teclado: espacio en una esquina, flechas hasta la contraria y espacio otra vez. Dos veces en la misma casilla borra.
  board.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || stroke !== null || game.solved) return;
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (move) {
      const r = Math.floor(cursor / n) + move[0], c = cursor % n + move[1];
      if (keys && r >= 0 && c >= 0 && r < n && c < n) cursor = r * n + c;
      if (start >= 0) current = cursor;
    } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      if (start < 0) start = current = cursor; else { keys = true; e.preventDefault(); finish(); return; }
    } else if (e.key === 'Escape' && start >= 0) start = current = -1;
    else return;
    e.preventDefault();
    keys = true;
    paint();
  });
  board.addEventListener('blur', () => { if (keys && stroke === null) { keys = false; start = current = -1; paint(); } });

  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el, h('div', { class: 'board plots-board' }, board), h('div', { class: 'tools' }, undo, hint)),
    ready: () => { if (game.solved) finished(); },
  };
}
