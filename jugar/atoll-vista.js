// Pantalla de Atoll: mar, islas de arena y herramientas como en las apps (AtollComponents.swift, AtollBoardView.swift y AtollGameView.swift).
import { h, svg, button, tip } from './ui.js';
import { SEA, LAND } from './atoll.js';
import { strokes } from './trazos.js';

const waves = () => svg('0 0 100 100', '<path d="M18 40Q31 32 44 40T70 40M30 64Q43 56 56 64T82 64" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/>');
const swell = () => svg('0 0 24 24', `<path d="${[6, 12, 18].map(y => `M2 ${y}q2.5-3 5 0t5 0 5 0 5 0`).join('')}" fill="none" stroke="#2C5F8E" stroke-width="2.2" stroke-linecap="round"/>`, 'swell');

/** Lo de dentro de una casilla. `look`: '', 'sea', 'dot' o 'island'. */
const inside = (look, clue) => (clue ? [h('b', {}, String(clue))] : look === 'sea' ? [waves()] : look === 'dot' ? [h('i')] : []);
const sample = (look, clue) => h('span', { class: `isle ${look}` }, inside(look, clue));

/** Tablero fijo: icono y resultado. `land`: tierra por casilla. */
function still(size, land, clues, cls, label) {
  const el = h('div', { class: `atoll ${cls}`, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) }, land.map((on, i) => sample(on ? 'island' : 'sea', clues[i])));
  el.style.setProperty('--n', size);
  return el;
}
export const atollIcon = () => still(3, [1, 1, 0, 0, 1, 0, 0, 0, 0], [0, 3], 'icon');
export const archipelago = puzzle => h('div', { class: 'picture whole' }, still(puzzle.size, puzzle.solution, puzzle.clues, 'mini', 'Islas completas'));

export function atollView(game, ctx) {
  const { puzzle, size: n } = game;
  const cells = game.marks.map((_, i) => h('button', { type: 'button', role: 'gridcell', class: 'isle', tabindex: i ? -1 : 0 }));
  const grid = h('div', { class: `atoll ${n > 7 ? 'big' : ''}`, role: 'grid', 'aria-label': `Tablero de ${n} por ${n}` },
    Array.from({ length: n }, (_, r) => h('div', { role: 'row', class: 'cells' }, cells.slice(r * n, r * n + n))));
  grid.style.setProperty('--n', n);
  const message = tip('Pinta el mar. Cada número es una isla de ese tamaño;', 'el mar, unido y sin bloques de 2×2.');
  const fill = h('span', { class: 'water' }), count = h('b'), progress = h('p', { class: 'route-progress', role: 'img' }, swell(), h('span', { class: 'track' }, fill), count);
  const choose = (mark, icon, label) => h('button', { type: 'button', class: 'choice', onclick: () => { game.tool = mark; paint(); } }, icon, label);
  const tools = [[SEA, choose(SEA, sample('sea'), 'Mar')], [LAND, choose(LAND, sample('dot'), 'Tierra')]];
  const undo = button('Deshacer', () => { game.undo(); changed(); }), hint = button('Pista', () => { game.hint(); changed(); }, 'primary');
  const shown = [];

  function paint() {
    const { islands, marks } = game, bad = ctx.showConflicts ? game.conflicts : { cells: new Set(), message: '' };
    cells.forEach((el, i) => {
      const clue = puzzle.clues[i], look = islands.has(i) ? 'island' : ['', 'sea', 'dot'][marks[i]];
      if (shown[i] !== look) { shown[i] = look; el.replaceChildren(...inside(look, clue)); }
      el.className = `isle ${look} ${bad.cells.has(i) ? 'bad' : ''} ${game.hinted === i && !game.solved ? 'hinted' : ''}`;
      const what = clue ? `número ${clue}${look === 'island' ? ', isla completa' : ''}` : { sea: 'mar', dot: 'tierra', island: 'isla completa' }[look] || 'vacía';
      el.setAttribute('aria-label', `Fila ${Math.floor(i / n) + 1}, columna ${i % n + 1}: ${what}`);
    });
    if (bad.message) message.set(bad.message, 'bad'); else message.set(game.message);
    count.textContent = `${game.seaPainted}/${puzzle.seaTotal}`;
    fill.style.setProperty('width', `${Math.min(1, game.seaPainted / puzzle.seaTotal) * 100}%`);
    progress.setAttribute('aria-label', `Mar pintado: ${game.seaPainted} de ${puzzle.seaTotal}`);
    for (const [mark, el] of tools) el.setAttribute('aria-pressed', String(game.tool === mark));
    undo.disabled = !game.canUndo; hint.disabled = game.solved;
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos }, 900);
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }
  strokes(grid, cells, n, game, { changed, released: () => { paint(); ctx.save(); }, swap: () => { game.tool = game.tool === SEA ? LAND : SEA; paint(); } });

  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el, h('div', { class: `board atoll-board ${n > 7 ? 'big' : ''}` }, grid), progress,
      h('div', { class: 'choices' }, tools.map(t => t[1])), h('div', { class: 'actions' }, undo, hint)),
    ready: () => { if (game.solved) finished(); },
  };
}
