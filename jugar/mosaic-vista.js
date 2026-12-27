// Pantalla de Mosaic: números, cuadrícula, vidas y herramientas como en las apps (MosaicBoardView.swift y MosaicGameView.swift).
import { h, svg, button, tip } from './ui.js';
import { FILLED, CROSS, WRONG, MAX_MISTAKES } from './mosaic.js';

const cross = () => svg('0 0 100 100', '<path d="M12 12 88 88M88 12 12 88" stroke="currentColor" stroke-width="18" stroke-linecap="round"/>', 'x');
const HEART = 'M12 21C5 15.8 2 12.2 2 8.3 2 5.3 4.3 3 7.1 3c2 0 3.8 1.1 4.9 2.9C13.1 4.1 14.9 3 16.9 3 19.7 3 22 5.3 22 8.3c0 3.9-3 7.5-10 12.7Z';
const heart = full => svg('0 0 24 24', `<path d="${HEART}" stroke="currentColor" stroke-width="2" fill="${full ? 'currentColor' : 'none'}"/>`, full ? 'full' : '');

/** Dibujo descubierto, para el resultado. */
export function picture(puzzle) {
  const cells = puzzle.solution.map(on => h('span', { class: on ? 'on' : '' }));
  const el = h('div', { class: 'picture', role: 'img', 'aria-label': `Dibujo: ${puzzle.name}` }, cells);
  el.style.setProperty('--n', puzzle.size);
  return el;
}

export function mosaicView(game, ctx) {
  const n = game.size, { lines } = game.puzzle, group = n % 5 === 0 ? 5 : n % 4 === 0 ? 4 : 3;
  const cells = game.marks.map((_, i) => h('button', { type: 'button', role: 'gridcell', class: 'px', tabindex: i ? -1 : 0 }));
  const numbers = lines.map((line, k) => h('div', { class: `clue ${k < n ? 'across' : 'down'}`, role: 'img' }, (line.clues.length ? line.clues : [0]).map(c => h('span', {}, String(c)))));
  // Pistas en la primera fila y columna; una pista de 1px cada pocas casillas da el hueco que ayuda a contar.
  const track = i => 3 + i + Math.floor(i / group);
  const tracks = size => `max-content 0 ${Array.from({ length: n }, (_, i) => (i && i % group === 0 ? '1px ' : '') + size).join(' ')}`;
  const grid = h('div', { class: `mosaic ${n > 10 ? 'big' : ''}`, role: 'grid', 'aria-label': `Cuadrícula de ${n} por ${n}` });
  grid.style.setProperty('grid-template-columns', tracks('minmax(0,1fr)'));
  grid.style.setProperty('grid-template-rows', tracks('auto'));
  const place = (el, row, col) => { el.style.setProperty('grid-area', `${row} / ${col}`); return el; };
  numbers.forEach((el, k) => grid.append(k < n ? place(el, track(k), 1) : place(el, 1, track(k - n))));
  grid.append(...Array.from({ length: n }, (_, r) => h('div', { role: 'row', class: 'cells' }, cells.slice(r * n, r * n + n).map((el, c) => place(el, track(r), track(c))))));

  const lives = h('p', { class: 'lives', role: 'img' });
  const message = tip('Pinta los bloques que indican los números.', 'Cada fallo te quita una vida: tienes 3.');
  const choose = (mark, icon, label) => h('button', { type: 'button', class: 'choice', onclick: () => { game.tool = mark; paint(); } }, icon, label);
  const tools = [[FILLED, choose(FILLED, h('span', { class: 'ink' }), 'Pintar')], [CROSS, choose(CROSS, cross(), 'Marcar X')]];
  const undo = button('Deshacer', () => { game.undo(); changed(); }), hint = button('Pista', () => { game.hint(); changed(); }, 'primary');
  const shown = [];

  function paint() {
    const status = game.status.map(s => (s === 'impossible' && !ctx.showConflicts ? 'open' : s));
    numbers.forEach((el, k) => {
      el.className = `clue ${k < n ? 'across' : 'down'} ${status[k]}`;
      el.setAttribute('aria-label', `${k < n ? 'Fila' : 'Columna'} ${k % n + 1}: ${lines[k].clues.join(', ') || '0'}${status[k] === 'done' ? '. Completada' : ''}`);
    });
    cells.forEach((el, i) => {
      const mark = game.marks[i];
      if (shown[i] !== mark) {
        shown[i] = mark;
        el.className = `px ${['', 'on', 'off', 'wrong'][mark]}`;
        el.replaceChildren(...(mark === CROSS || mark === WRONG ? [cross()] : []));
        el.setAttribute('aria-label', `Fila ${Math.floor(i / n) + 1}, columna ${i % n + 1}: ${['vacía', 'pintada', 'X', 'fallo'][mark]}`);
      }
      el.classList.toggle('hinted', game.hinted.has(i));
    });
    lives.replaceChildren(...Array.from({ length: MAX_MISTAKES }, (_, i) => heart(i < game.lives)));
    lives.setAttribute('aria-label', `Errores que quedan: ${game.lives} de ${MAX_MISTAKES}`);
    if (status.includes('impossible')) message.set('Hay una línea que ya no cuadra con sus números', 'bad'); else message.set(game.message);
    for (const [mark, el] of tools) el.setAttribute('aria-pressed', String(game.tool === mark));
    undo.disabled = !game.canUndo; hint.disabled = game.over;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos, mistakes: game.mistakes, solved: game.solved }, game.solved ? 700 : 1200);
  function changed() { paint(); if (game.over) finished(); else ctx.save(); }

  // Tocar aplica la herramienta; arrastrar la aplica a todas las casillas por las que pasa.
  let stroke = null;
  const at = (x, y) => {
    const a = cells[0].getBoundingClientRect(), z = cells.at(-1).getBoundingClientRect();
    if (x < a.left || y < a.top || x > z.right || y > z.bottom) return -1;
    let r = 0, c = 0;
    for (let i = 1; i < n; i++) { if (cells[i].getBoundingClientRect().left <= x) c = i; if (cells[i * n].getBoundingClientRect().top <= y) r = i; }
    return r * n + c;
  };
  const end = () => { if (!stroke) return; stroke = null; game.end(); if (!game.over) { paint(); ctx.save(); } };
  grid.addEventListener('pointerdown', e => {
    const i = at(e.clientX, e.clientY);
    if (stroke || e.button !== 0 || i < 0 || game.over) return;
    grid.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, x: e.clientX, y: e.clientY, last: i };
    grid.classList.add('touch'); // el marco del foco solo se enseña con teclado
    focusCell(i);
    game.begin(i); changed();
  });
  grid.addEventListener('pointermove', e => {
    if (!stroke || e.pointerId !== stroke.id || game.over) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) / 6));
    let moved = false;
    for (let s = 1; s <= steps && !game.over; s++) {
      const i = at(stroke.x + (e.clientX - stroke.x) * s / steps, stroke.y + (e.clientY - stroke.y) * s / steps);
      if (i >= 0 && i !== stroke.last) { stroke.last = i; game.drag(i); moved = true; }
    }
    stroke.x = e.clientX; stroke.y = e.clientY;
    if (moved) changed();
  });
  for (const type of ['pointerup', 'pointercancel']) grid.addEventListener(type, e => { if (e.pointerId === stroke?.id) end(); });
  // Teclado: flechas para moverse, espacio o Intro para marcar y X para cambiar de herramienta.
  const focusCell = i => { cells.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); cells[i].focus({ preventScroll: true }); };
  const tap = i => { if (game.over) return; game.begin(i); game.end(); changed(); };
  grid.addEventListener('keydown', e => {
    grid.classList.remove('touch');
    const i = cells.indexOf(document.activeElement);
    if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    const r = Math.floor(i / n), c = i % n;
    const to = { ArrowUp: r > 0 && i - n, ArrowDown: r < n - 1 && i + n, ArrowLeft: c > 0 && i - 1, ArrowRight: c < n - 1 && i + 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); if (to !== false) focusCell(to); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tap(i); }
    else if (e.key.toLowerCase() === 'x' && !e.repeat) { game.tool = game.tool === FILLED ? CROSS : FILLED; paint(); }
  });
  grid.addEventListener('focusout', e => { if (!grid.contains(e.relatedTarget)) grid.classList.remove('touch'); });
  // Los lectores de pantalla activan con un clic sin puntero.
  grid.addEventListener('click', e => { const i = cells.indexOf(e.target.closest('.px')); if (e.detail === 0 && !e.pointerType && i >= 0) tap(i); });

  paint();
  return {
    node: h('section', { class: 'play-area' }, lives, message.el, h('div', { class: `board mosaic-board ${n > 10 ? 'big' : ''}` }, grid),
      h('div', { class: 'choices' }, tools.map(t => t[1])), h('div', { class: 'actions' }, undo, hint)),
    ready: () => { if (game.over) finished(); },
  };
}
