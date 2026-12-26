// Sextet (6×6) y Nonet (9×9): mismas reglas y pistas que en iOS (NonetGame.swift) y Android (Nonet.kt).

const range = n => Array.from({ length: n }, (_, i) => i);
const bits = m => { let c = 0; for (; m; m &= m - 1) c++; return c; };
const boxHeight = n => (n === 6 ? 2 : 3);
const BOX_WIDTH = 3;

const tables = {};
/** Filas, columnas y bloques, y las casillas que ve cada una. */
function table(n) {
  if (tables[n]) return tables[n];
  const all = range(n * n), box = i => Math.floor(Math.floor(i / n) / boxHeight(n)) * (n / BOX_WIDTH) + Math.floor(i % n / BOX_WIDTH);
  const boxes = range(n).map(b => all.filter(i => box(i) === b));
  const units = [...range(n).map(r => all.filter(i => Math.floor(i / n) === r)), ...range(n).map(c => all.filter(i => i % n === c)), ...boxes];
  const peers = all.map(i => [...new Set(units.filter(u => u.includes(i)).flat())].filter(p => p !== i));
  return tables[n] = { units, boxes, peers };
}

/** Hasta `limit` soluciones, probando siempre en la casilla con menos opciones. */
export function solutions(size, givens, limit = 2) {
  const { peers } = table(size), g = givens.slice(), out = [];
  if (conflicts(size, g).size) return out;
  (function fill() {
    let best = -1, options = null;
    for (let i = 0; i < g.length; i++) {
      if (g[i]) continue;
      const used = new Set(peers[i].map(p => g[p])), free = range(size).map(d => d + 1).filter(d => !used.has(d));
      if (!free.length) return;
      if (!options || free.length < options.length) { best = i; options = free; }
    }
    if (best < 0) { out.push(g.slice()); return; }
    for (const d of options) { g[best] = d; fill(); if (out.length >= limit) break; }
    g[best] = 0;
  })();
  return out;
}

/** Casillas con una cifra repetida en su fila, columna o bloque. */
export function conflicts(size, values) {
  const out = new Set();
  for (const unit of table(size).units) for (const i of unit) {
    if (values[i] && unit.some(j => j !== i && values[j] === values[i])) out.add(i);
  }
  return out;
}

/** Código del calendario: las cifras por filas, 0 = vacía. null si no vale o no tiene una única solución. */
export function fromCode(code, size) {
  if (typeof code !== 'string' || code.length !== size * size || !/^\d+$/.test(code)) return null;
  const givens = [...code].map(Number);
  if (givens.some(d => d > size)) return null;
  const all = solutions(size, givens);
  return all.length === 1 ? { size, code, givens, solution: all[0], ...table(size) } : null;
}

export class SudokuGame {
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.values = puzzle.givens.slice();
    this.notes = puzzle.givens.map(() => 0); // máscara de bits: bit d = cifra d + 1
    this.undoStack = [];
    this.selected = null; this.notesMode = false; this.message = '';
    this.hints = 0; this.undos = 0; this.solved = false;
    if (saved?.code === puzzle.code && this.#fits(saved)) {
      this.values = saved.values; this.notes = saved.notes; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.#check();
    }
  }
  snapshot() { return { code: this.puzzle.code, values: this.values, notes: this.notes, hints: this.hints, undos: this.undos }; }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  get conflicts() { return conflicts(this.size, this.values); }
  isGiven(i) { return this.puzzle.givens[i] !== 0; }
  left(digit) { return this.size - this.values.filter(v => v === digit).length; }

  select(i) { if (!this.solved) { this.selected = i; this.message = ''; } }

  /** Pone la cifra en la casilla elegida (o la quita si ya estaba); en modo notas, la apunta o la borra. */
  enter(digit) {
    const i = this.selected;
    if (this.solved || i === null || this.isGiven(i) || !(digit >= 1 && digit <= this.size)) return;
    const bit = 1 << (digit - 1);
    if (this.notesMode) {
      if (this.values[i]) return;
      this.#change((v, n) => { n[i] ^= bit; });
    } else if (this.values[i] === digit) this.#change(v => { v[i] = 0; });
    else this.#change((v, n) => { v[i] = digit; n[i] = 0; for (const p of this.puzzle.peers[i]) n[p] &= ~bit; });
  }
  erase() {
    const i = this.selected;
    if (this.solved || i === null || this.isGiven(i) || !(this.values[i] || this.notes[i])) return;
    this.#change((v, n) => { v[i] = 0; n[i] = 0; });
  }
  undo() {
    if (!this.canUndo) return;
    ({ values: this.values, notes: this.notes } = this.undoStack.pop());
    this.undos++;
    this.message = '';
  }
  /** Vacía lo puesto. Se puede deshacer; el tiempo sigue. */
  reset() {
    if (this.solved) return;
    this.selected = null;
    this.#change((v, n) => { this.puzzle.givens.forEach((d, i) => { v[i] = d; n[i] = 0; }); });
  }
  /** Quita una cifra que no va o apunta las posibles de una casilla. Nunca escribe la buena. */
  hint() {
    if (this.solved) return;
    const { solution, peers } = this.puzzle;
    const wrong = this.values.findIndex((v, i) => v && v !== solution[i]);
    if (wrong >= 0) return this.#hinted(wrong, 'Este número no va aquí: lo quito', v => { v[wrong] = 0; });
    const candidates = this.values.map((v, i) => {
      if (v) return 0;
      const used = new Set(peers[i].map(p => this.values[p]));
      return range(this.size).reduce((m, d) => (used.has(d + 1) ? m : m | 1 << d), 0);
    });
    const count = i => bits(candidates[i]);
    const empty = range(this.values.length).filter(i => !this.values[i]);
    const pending = empty.filter(i => this.notes[i] !== candidates[i] && count(i) >= 2);
    const cell = pending.includes(this.selected) ? this.selected : pending.sort((a, b) => count(a) - count(b))[0];
    if (cell === undefined) {
      const least = empty.sort((a, b) => count(a) - count(b))[0];
      return this.#hinted(least, 'En esta casilla solo cabe un número: mira su fila, columna y bloque');
    }
    const removed = range(this.size).filter(d => this.notes[cell] >> d & 1 && !(candidates[cell] >> d & 1)).map(d => d + 1);
    this.#hinted(cell, removed.length ? `Aquí no puede ir el ${removed.join(', ')}: te dejo solo los posibles` : 'Te apunto los números que pueden ir en esta casilla',
      (v, n) => { n[cell] = candidates[cell]; });
  }
  #hinted(cell, message, edit) {
    this.selected = cell;
    this.hints++;
    if (edit) this.#change(edit);
    this.message = message;
  }
  #change(edit) {
    this.undoStack.push({ values: this.values, notes: this.notes });
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.values = this.values.slice(); this.notes = this.notes.slice();
    edit(this.values, this.notes);
    this.message = '';
    this.#check();
  }
  #check() {
    if (this.values.every(Boolean) && !this.conflicts.size) { this.solved = true; this.selected = null; }
  }
  #fits({ values, notes }) {
    const n = this.size, whole = (list, max) => Array.isArray(list) && list.length === n * n && list.every(x => Number.isInteger(x) && x >= 0 && x <= max);
    return whole(values, n) && whole(notes, 2 ** n - 1) && this.puzzle.givens.every((d, i) => !d || values[i] === d);
  }
}
