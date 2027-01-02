// Reglas de Duo: soles y lunas a partes iguales en cada fila y columna, nunca tres iguales seguidos. Mismo comportamiento que Duo.swift: un cambio va en los dos sitios.

/** Tamaño según el día (el #1 fue martes): de lunes a miércoles 6, de jueves a domingo 8. */
export const sizeFor = number => (number % 7 < 3 ? 6 : 8);
export const EMPTY = 0, SUN = 1, MOON = 2;

/** Casillas de cada fila y de cada columna. */
const lines = n => Array.from({ length: n }, (_, k) => [Array.from({ length: n }, (_, j) => k * n + j), Array.from({ length: n }, (_, j) => j * n + k)]).flat();
const followsRules = (cells, n) => !cells.includes(EMPTY) && lines(n).every(line =>
  line.filter(i => cells[i] === SUN).length * 2 === n && line.every((c, k) => k < 2 || cells[c] !== cells[line[k - 1]] || cells[c] !== cells[line[k - 2]]));

/** Texto «6:S.L…|SLSL…» de Supabase: pistas y solución por filas. Null si está mal. */
export function parse(code) {
  const m = /^([468]|10):([SL.]+)\|([SL]+)$/.exec(code || '');
  if (!m) return null;
  const size = +m[1], [givens, solution] = [m[2], m[3]].map(t => [...t].map(c => '.SL'.indexOf(c)));
  const good = givens.length === size * size && solution.length === size * size && followsRules(solution, size) && givens.every((v, i) => !v || v === solution[i]);
  return good ? { code, size, givens, solution } : null;
}
/** Tablero del día, o null si no es válido o no es del tamaño del día. */
export function fromCode(code, size) {
  const puzzle = parse(code);
  return puzzle?.size === size ? puzzle : null;
}

export class DuoGame {
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.cells = puzzle.givens;
    this.undoStack = [];
    this.hints = 0; this.undos = 0;
    if (saved?.code === puzzle.code && this.#valid(saved.cells)) {
      this.cells = saved.cells; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.undoStack = (saved.undoStack || []).filter(c => this.#valid(c));
    }
  }
  snapshot() { return { code: this.puzzle.code, cells: this.cells, undoStack: this.undoStack, hints: this.hints, undos: this.undos }; }
  /** Vale cualquier tablero lleno que cumpla las reglas. */
  get solved() { return followsRules(this.cells, this.puzzle.size); }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  /** Casillas que rompen una regla: tres iguales seguidos o más de la mitad en una línea. */
  get conflicts() {
    const { cells } = this, n = this.puzzle.size, out = new Set();
    for (const line of lines(n)) {
      for (let k = 2; k < n; k++) {
        const three = line.slice(k - 2, k + 1);
        if (cells[three[0]] && three.every(i => cells[i] === cells[three[0]])) three.forEach(i => out.add(i));
      }
      for (const v of [SUN, MOON]) {
        const all = line.filter(i => cells[i] === v);
        if (all.length > n / 2) all.forEach(i => out.add(i));
      }
    }
    return out;
  }

  /** Toque: vacía, sol, luna y otra vez vacía. Las del principio no se tocan. */
  tap(i) { if (!this.solved && !this.puzzle.givens[i]) this.#put(i, (this.cells[i] + 1) % 3); }
  undo() {
    if (!this.canUndo) return;
    this.cells = this.undoStack.pop();
    this.undos++;
  }
  /** Vacía una casilla mal puesta, sin decir qué va; si no hay ninguna, completa una. */
  hint() {
    if (this.solved) return;
    const { cells } = this, { solution } = this.puzzle, wrong = cells.findIndex((v, i) => v && v !== solution[i]);
    const i = wrong >= 0 ? wrong : cells.indexOf(EMPTY);
    this.hints++;
    this.#put(i, wrong >= 0 ? EMPTY : solution[i]);
  }

  #put(i, value) {
    this.undoStack.push(this.cells);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.cells = this.cells.map((v, k) => (k === i ? value : v));
  }
  #valid(cells) {
    const { givens } = this.puzzle;
    return Array.isArray(cells) && cells.length === givens.length && cells.every((v, i) => [EMPTY, SUN, MOON].includes(v) && (!givens[i] || v === givens[i]));
  }
}
