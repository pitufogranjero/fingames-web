// Pantalla de Twine: cuentas, hilos y huecos de las palabras como en las apps (TwineViews.swift).
import { h, svg, tool } from './ui.js';

const THREADS = ['#7450D2', '#E0577E', '#2E9C8F', '#E59A2F', '#4A7BD8', '#B0489E', '#6E9A3C'];
const INK = '#2E3140', ACCENT = '#7450D2', ACCENT_SOFT = '#E6DEFA', SHADOW = '#C8CCD6';
const thread = i => THREADS[i % THREADS.length];
const f = x => +x.toFixed(2);

/** Medidas del tablero para un ancho dado. */
function layout({ rows, columns }, width) {
  const gap = Math.max(2, width * 0.01), cell = (width - gap * (columns - 1)) / columns, pitch = cell + gap;
  return { cell, pitch, height: rows * pitch - gap, x: i => i % columns * pitch + cell / 2, y: i => Math.floor(i / columns) * pitch + cell / 2 };
}

/** Dibujo del tablero. `side`: ancho al que se va a ver, del que salen los grosores. `cursor`: casilla del teclado. */
function drawing(puzzle, found, { side, trace = [], hinted = new Set(), cursor = -1 }) {
  const { cell, height, x, y } = layout(puzzle, side), bead = cell * 0.78, out = [];
  const line = (path, color, opacity) => path.length > 1 && out.push(`<polyline points="${path.map(c => `${f(x(c))},${f(y(c))}`).join(' ')}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${f(cell * 0.5)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  const circle = (i, r, more) => out.push(`<circle cx="${f(x(i))}" cy="${f(y(i))}" r="${f(r)}" ${more}/>`);
  found.forEach((path, i) => line(path, thread(i), 0.85));
  line(trace, INK, 0.35);
  puzzle.letters.forEach((letter, i) => {
    const k = found.findIndex(p => p.includes(i)), traced = trace.includes(i), hint = hinted.has(i) && !traced;
    if (k >= 0) circle(i, bead / 2, `fill="${thread(k)}"`);
    else circle(i, bead / 2, `fill="${traced ? ACCENT_SOFT : '#fff'}" stroke="${traced || hint ? ACCENT : SHADOW}" stroke-width="${hint ? '3.5" stroke-dasharray="4 3' : 2}"`);
    out.push(`<text x="${f(x(i))}" y="${f(y(i) + bead * 0.48 * 0.36)}" font-size="${f(bead * 0.48)}" font-weight="900" text-anchor="middle" fill="${k < 0 ? INK : '#fff'}">${letter}</text>`);
    if (i === cursor) circle(i, cell / 2 - 1.5, `class="cursor" fill="none" stroke="${INK}" stroke-width="3"`);
  });
  return svg(`0 0 ${side} ${f(height)}`, out.join(''));
}

export const twineIcon = () => svg('0 0 38 38', `<path d="M6.84 26.6C15.2 3.8 22.8 34.2 31.16 11.4" fill="none" stroke="#E0577E" stroke-width="3.04" stroke-linecap="round"/>${
  [['H', 7.6, 25.08], ['I', 19, 19], ['L', 30.4, 12.92]].map(([t, x, y]) => `<circle cx="${x}" cy="${y}" r="6.46" fill="${ACCENT}"/><text x="${x}" y="${f(y + 2.74)}" font-size="7.6" font-weight="900" text-anchor="middle" fill="#fff">${t}</text>`).join('')}`, 'icon');

/** Todas las palabras enhebradas, para el resultado. */
export const woven = puzzle => h('div', { class: 'picture whole woven', role: 'img', 'aria-label': 'Tablero completo' }, drawing(puzzle, puzzle.paths, { side: 150 }));

export function twineView(game, ctx) {
  const { puzzle } = game, { rows, columns, cells } = puzzle, total = puzzle.paths.length;
  const board = h('div', { class: 'twine', role: 'application', tabindex: 0 });
  const frame = h('div', { class: 'board twine-board' }, board), status = h('p', { class: 'tip', 'aria-live': 'polite' }), slots = h('div', { class: 'slots', role: 'list' });
  frame.style.setProperty('--shape', columns / rows);
  board.style.setProperty('aspect-ratio', `330 / ${layout(puzzle, 330).height}`);
  const undo = tool('undo', 'Deshacer', () => { game.undo(); changed(); }), hint = tool('hint', 'Pista', () => { game.hint(); changed(); });
  let stroke = null, cursor = 0, keys = false; // dedo del trazo; casilla del teclado, y si se está usando

  /** Los huecos ocupan justo su línea más larga, para que el grupo quede centrado y sus líneas empiecen a la vez. */
  function fit() {
    slots.style.removeProperty('width');
    const left = slots.getBoundingClientRect().left, right = Math.max(...[...slots.children].map(s => s.getBoundingClientRect().right));
    if (right > left) slots.style.setProperty('width', `${Math.ceil(right - left)}px`);
  }
  let shown = null;
  function paint() {
    const { found, trace } = game;
    board.replaceChildren(drawing(puzzle, found, { side: 330, trace, hinted: game.hinted, cursor: keys ? cursor : -1 }));
    const text = trace.length ? puzzle.word(trace) : `Encuentra ${total} palabras`;
    if (status.textContent !== text) status.textContent = text;
    const where = `${puzzle.letters[cursor]}, fila ${Math.floor(cursor / columns) + 1}, columna ${cursor % columns + 1}${game.foundAt(cursor) >= 0 ? `, en ${puzzle.word(found[game.foundAt(cursor)])}` : game.hinted.has(cursor) ? ', destapada con una pista' : ''}. `;
    board.setAttribute('aria-label', `${keys ? where : ''}Rejilla de letras de ${rows} por ${columns}. ${found.length} de ${total} palabras.`);
    if (shown !== found) {
      shown = found;
      slots.replaceChildren(...found.map((p, i) => {
        const el = h('span', { class: 'slot', role: 'listitem' }, puzzle.word(p));
        el.style.setProperty('background', thread(i));
        return el;
      }), ...game.missing.map(p => p.length).sort((a, b) => a - b).map(n => h('span', { class: 'slot empty', role: 'listitem' }, h('span', { 'aria-hidden': 'true' }, '•'.repeat(n)), h('span', { class: 'sr' }, `Falta una de ${n} letras`))));
      fit();
    }
    undo.disabled = !game.canUndo; hint.disabled = !game.canHint;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos }, 900);
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }
  function finish() {
    const before = game.found;
    game.end();
    if (game.found !== before) changed(); else paint();
  }

  const at = e => {
    const box = board.getBoundingClientRect(), { pitch } = layout(puzzle, box.width), x = e.clientX - box.left, y = e.clientY - box.top;
    if (x < 0 || y < 0 || x > box.width || y > box.height) return -1;
    return Math.min(rows - 1, Math.floor(y / pitch)) * columns + Math.min(columns - 1, Math.floor(x / pitch));
  };
  board.addEventListener('pointerdown', e => {
    const cell = at(e);
    if (stroke !== null || e.button !== 0 || cell < 0 || game.solved) return;
    board.setPointerCapture(e.pointerId);
    stroke = e.pointerId; keys = false; cursor = cell;
    game.begin(cell); paint();
  });
  board.addEventListener('pointermove', e => {
    if (e.pointerId !== stroke) return;
    const before = game.trace, events = e.getCoalescedEvents?.() || [];
    for (const point of events.length ? events : [e]) { const cell = at(point); if (cell >= 0) game.extend(cell); }
    if (game.trace !== before) { cursor = game.trace.at(-1); paint(); }
  });
  for (const type of ['pointerup', 'pointercancel']) board.addEventListener(type, e => {
    if (e.pointerId !== stroke) return;
    stroke = null;
    if (type === 'pointercancel') game.cancel();
    finish();
  });
  // Teclado: espacio en la primera letra, flechas por la palabra y espacio al acabar. Dos veces en una palabra enhebrada la suelta.
  board.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || stroke !== null || game.solved) return;
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], tracing = game.trace.length > 0;
    if (move) {
      const r = Math.floor(cursor / columns) + move[0], c = cursor % columns + move[1];
      if (keys && r >= 0 && c >= 0 && r < rows && c < columns) {
        cursor = r * columns + c;
        if (tracing) { game.extend(cursor); cursor = game.trace.at(-1); }
      }
    } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      if (tracing) { e.preventDefault(); keys = true; finish(); return; }
      game.begin(cursor);
    } else if (e.key === 'Escape' && tracing) game.cancel();
    else return;
    e.preventDefault();
    keys = true;
    paint();
  });
  board.addEventListener('blur', () => { if (keys && stroke === null) { keys = false; game.cancel(); paint(); } });

  addEventListener('resize', fit);
  paint();
  return {
    node: h('section', { class: 'play-area' }, status, slots, frame, h('div', { class: 'tools' }, undo, hint)),
    ready: () => { fit(); document.fonts?.ready.then(fit); if (game.solved) finished(); },
    leave: () => removeEventListener('resize', fit),
  };
}
