// Reglas de Twine: una rejilla de letras que se reparte entera en palabras escondidas. Mismo comportamiento que TwineGame.swift: un cambio va en los dos sitios.

/** [filas, columnas] según el día (el #1 fue martes): lunes 4×4, martes y miércoles 5×4, jueves y viernes 5×5, fin de semana 6×5. */
export const dimensionsFor = number => [[4, 4], [5, 4], [5, 4], [5, 5], [5, 5], [6, 5], [6, 5]][number % 7];

const same = (a, b) => a.join() === b.join();

class Puzzle {
  /** `paths`: casillas de cada palabra, en el orden de sus letras. Las casillas van por filas. */
  constructor(code, rows, columns, letters, paths) { Object.assign(this, { code, rows, columns, letters, paths, cells: rows * columns }); }
  word(path) { return path.map(c => this.letters[c]).join(''); }
  touching(a, b) {
    const n = this.columns;
    return Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs(a % n - b % n) === 1;
  }
}

/** Texto «5x4:LETRAS|0-1-2-6,3-7-…» de Supabase. Null si está mal. */
export function parse(code) {
  const m = /^([3-8])x([3-8]):(\p{Lu}+)\|(\d+(?:-\d+){2,}(?:,\d+(?:-\d+){2,})*)$/u.exec(code || '');
  if (!m) return null;
  const letters = [...m[3]], paths = m[4].split(',').map(p => p.split('-').map(Number));
  const puzzle = new Puzzle(code, +m[1], +m[2], letters, paths), all = paths.flat();
  const whole = letters.length === puzzle.cells && all.length === puzzle.cells && new Set(all).size === all.length && Math.max(...all) < puzzle.cells;
  return whole && paths.every(p => p.every((c, i) => !i || puzzle.touching(p[i - 1], c))) ? puzzle : null;
}

/** Tablero del día, o null si no es válido o no es del tamaño del día. */
export function fromCode(code, [rows, columns]) {
  const puzzle = parse(code);
  return puzzle?.rows === rows && puzzle.columns === columns ? puzzle : null;
}

export class TwineGame {
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.found = [];         // caminos de las palabras enhebradas
    this.trace = [];         // camino que se está trazando
    this.undoStack = [];
    this.hinted = new Set(); // letras destapadas con pistas
    this.hints = 0; this.undos = 0;
    if (saved?.code === puzzle.code && this.#valid(saved.found)) {
      this.found = saved.found; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.undoStack = (saved.undoStack || []).filter(f => this.#valid(f));
      this.hinted = new Set((saved.hinted || []).filter(c => c >= 0 && c < puzzle.cells));
    }
  }
  snapshot() { return { code: this.puzzle.code, found: this.found, undoStack: this.undoStack, hinted: [...this.hinted], hints: this.hints, undos: this.undos }; }
  get solved() { return this.found.length === this.puzzle.paths.length; }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  get canHint() { return !this.solved && this.#nextHint() !== undefined; }
  /** Caminos de las palabras que faltan. */
  get missing() { return this.puzzle.paths.filter(p => !this.found.some(f => same(f, p))); }
  /** Posición en `found` de la palabra que usa esa casilla, o -1. */
  foundAt(cell) { return this.found.findIndex(p => p.includes(cell)); }

  begin(cell) { if (!this.solved) this.trace = [cell]; }
  /** Alarga el trazo a una casilla vecina libre, o lo recorta si se vuelve atrás. */
  extend(cell) {
    const { trace } = this, last = trace.at(-1);
    if (this.solved || !trace.length || cell === last) return;
    if (trace.length > 1 && trace.at(-2) === cell) { this.trace = trace.slice(0, -1); return; }
    if (!this.puzzle.touching(last, cell) || trace.includes(cell) || this.foundAt(cell) >= 0 || this.foundAt(trace[0]) >= 0) return;
    this.trace = [...trace, cell];
  }
  /** Fin del trazo: tocar una palabra enhebrada la suelta y trazar una de las escondidas la enhebra. Solo vale el camino de la solución: otro con las mismas letras podría dejar el tablero sin salida. */
  end() {
    const { trace } = this;
    this.trace = [];
    if (this.solved || !trace.length) return;
    if (trace.length === 1) {
      const i = this.foundAt(trace[0]);
      if (i >= 0) this.#commit(this.found.filter((_, k) => k !== i));
    } else if (this.missing.some(p => same(p, trace))) this.#commit([...this.found, trace]);
  }
  cancel() { this.trace = []; }
  undo() {
    if (!this.canUndo) return;
    this.found = this.undoStack.pop();
    this.trace = [];
    this.undos++;
  }
  /** Destapa dónde empieza una palabra que falte; cuando ya se ven todos los comienzos, la letra siguiente, y así. */
  hint() {
    const cell = this.solved ? undefined : this.#nextHint();
    if (cell === undefined) return;
    this.hinted.add(cell);
    this.hints++;
  }

  #nextHint() {
    const pool = this.missing, longest = Math.max(0, ...pool.map(p => p.length));
    for (let k = 0; k < longest; k++) {
      const p = pool.find(q => k < q.length && !this.hinted.has(q[k]) && q.slice(0, k).every(c => this.hinted.has(c)));
      if (p) return p[k];
    }
  }
  #commit(next) {
    this.undoStack.push(this.found);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.found = next;
  }
  /** Solo palabras de este tablero, sin repetir. */
  #valid(found) {
    return Array.isArray(found) && found.every(f => Array.isArray(f) && this.puzzle.paths.some(p => same(p, f))) && new Set(found.map(String)).size === found.length;
  }
}
