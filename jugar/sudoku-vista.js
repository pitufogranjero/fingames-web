// Pantalla de Sextet: mismo tablero, herramientas y teclado que en las apps (NonetBoardView.swift).
import { h, svg, tip } from './ui.js';

const ICONS = {
  undo: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  erase: '<path d="M9 5h12v14H9l-6-7zM12 9l5 6M17 9l-5 6"/>',
  notes: '<path d="m4 20 1-5L16 4l4 4L9 19zM14 6l4 4"/>',
  hint: '<path d="M9 18h6M10 21h4M8 15a7 7 0 1 1 8 0z"/>',
  reset: '<path d="M4 4v6h6M4.5 10A8 8 0 1 1 4 14"/>',
};

export function sudokuView(game, ctx) {
  const n = game.size, { boxes, peers } = game.puzzle, digits = Array.from({ length: n }, (_, i) => i + 1);
  const cells = game.values.map((_, i) => h('button', { type: 'button', tabindex: i ? -1 : 0, onclick: () => { game.select(i); paint(); }, onfocus: () => { if (game.selected !== i) { game.select(i); paint(); } } }));
  const board = h('div', { class: 'board sudoku', role: 'group', 'aria-label': `Tablero de ${n}×${n}` }, boxes.map(b => h('div', { class: 'block' }, b.map(i => cells[i]))));
  board.style.setProperty('--across', n / 3);
  const message = tip(`Del 1 al ${n} en cada fila, columna y bloque,`, 'sin repetir.');
  const act = f => () => { f(); changed(); };
  const tool = (icon, label, onclick) => h('button', { type: 'button', class: 'tool', onclick }, svg('0 0 24 24', ICONS[icon]), h('span', {}, label));
  const undo = tool('undo', 'Deshacer', act(() => game.undo())), erase = tool('erase', 'Borrar', act(() => game.erase()));
  const notes = tool('notes', 'Notas: no', act(() => { game.notesMode = !game.notesMode; })), hint = tool('hint', 'Pista', act(() => game.hint()));
  const reset = tool('reset', 'Reiniciar', () => { if (confirm('¿Empezar de cero? Se borran todas las cifras y notas que has puesto. El tiempo sigue corriendo.')) act(() => game.reset())(); });
  const nums = digits.map(d => h('button', { type: 'button', class: 'num', onclick: act(() => game.enter(d)) }, String(d), h('small')));
  const keypad = h('div', { class: 'keypad' }, nums);

  function paint() {
    const s = game.selected, bad = ctx.showConflicts ? game.conflicts : new Set(), near = new Set(s === null ? [] : peers[s]);
    cells.forEach((el, i) => {
      const v = game.values[i], noted = digits.filter(d => game.notes[i] >> (d - 1) & 1);
      const look = i === s ? 'on' : bad.has(i) ? 'bad' : s !== null && v && v === game.values[s] ? 'same' : near.has(i) ? 'related' : '';
      el.className = `digit ${game.isGiven(i) ? 'given' : ''} ${look}`;
      el.replaceChildren(v || !noted.length ? String(v || '') : h('span', { class: 'notes' }, digits.map(d => h('span', {}, noted.includes(d) ? String(d) : ''))));
      el.setAttribute('aria-label', `Fila ${Math.floor(i / n) + 1}, columna ${i % n + 1}: ${v ? `${v}${game.isGiven(i) ? ', fija' : ''}${bad.has(i) ? ', repetida' : ''}` : noted.length ? `notas ${noted.join(', ')}` : 'vacía'}`);
      el.tabIndex = i === (s ?? 0) ? 0 : -1;
    });
    if (bad.size) message.set('Hay una cifra repetida', 'bad'); else message.set(game.message);
    undo.disabled = !game.canUndo;
    notes.setAttribute('aria-pressed', game.notesMode);
    notes.lastChild.textContent = `Notas: ${game.notesMode ? 'sí' : 'no'}`;
    keypad.classList.toggle('noting', game.notesMode);
    nums.forEach((el, k) => {
      const left = game.left(k + 1);
      el.lastChild.textContent = left > 0 ? left : '✓';
      el.disabled = left <= 0 && !game.notesMode;
      el.setAttribute('aria-label', `${game.notesMode ? 'Nota' : 'Poner'} ${k + 1}`);
    });
  }
  const finished = () => ctx.done({ hints: game.hints, undos: game.undos });
  function changed() { paint(); if (game.solved) finished(); else ctx.save(); }

  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const s = game.selected, step = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      e.preventDefault();
      const to = s === null ? 0 : s + step;
      if (to < 0 || to >= n * n || (Math.abs(step) === 1 && s !== null && Math.floor(to / n) !== Math.floor(s / n))) return;
      game.select(to); paint(); cells[to].focus({ preventScroll: true });
    } else if (/^[1-9]$/.test(e.key)) { if (+e.key <= n) act(() => game.enter(+e.key))(); }
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); act(() => game.erase())(); }
    else if (e.key.toLowerCase() === 'n' && !e.repeat) act(() => { game.notesMode = !game.notesMode; })();
  };
  document.addEventListener('keydown', onKey);
  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el, board, h('div', { class: 'tools' }, undo, erase, notes, hint, reset), keypad),
    ready: () => { if (game.solved) finished(); },
    leave: () => document.removeEventListener('keydown', onKey),
  };
}
