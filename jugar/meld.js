// Reglas de Meld: fundir gotas vecinas iguales en su suma hasta dejar una sola. Mismo comportamiento que MeldGame.swift: un cambio va en los dos sitios.

/** Tamaño según el día (el #1 fue martes): lunes 4, de martes a viernes 5, fin de semana 6. */
export const sizeFor = number => [4, 5, 5, 5, 5, 6, 6][number % 7];

const left = values => values.reduce((n, v) => n + (v > 0), 0);

class Puzzle {
  /** `values`: lo que vale la gota de cada casilla, por filas; 0 = vacía. */
  constructor(code, size, values) {
    Object.assign(this, { code, size, values, cells: size * size, total: values.reduce((a, b) => a + b, 0) });
    this.neighbors = values.map((_, i) => {
      const r = Math.floor(i / size), c = i % size;
      return [r > 0 && i - size, r < size - 1 && i + size, c > 0 && i - 1, c < size - 1 && i + 1].filter(n => n !== false);
    });
  }
  moves(values) { return values.flatMap((v, i) => (v ? this.neighbors[i].filter(j => values[j] === v).map(j => [i, j]) : [])); }

  /** Cuántas gotas hay unidas a la de `start`, contando solo las que cumplen `ok`. Las apunta en `seen`. */
  #joined(start, ok, seen) {
    const stack = [start];
    let n = 0;
    seen[start] = true;
    while (stack.length) { n++; for (const j of this.neighbors[stack.pop()]) if (!seen[j] && ok(j)) { seen[j] = true; stack.push(j); } }
    return n;
  }
  /** Desde aquí ya no se puede ganar, sin necesidad de probar: las gotas no están todas unidas, o las más pequeñas (que solo se funden entre sí) forman un grupo impar. */
  #hopeless(values) {
    const least = Math.min(...values.filter(Boolean)), seen = [];
    if (this.#joined(values.findIndex(Boolean), j => values[j] > 0, []) < left(values)) return true;
    return values.some((v, i) => v === least && !seen[i] && this.#joined(i, j => values[j] === least, seen) % 2);
  }
  /** La primera fusión de un camino ganador, o null si ya no se puede ganar (o ya está ganado). `limit` acota lo que se explora. */
  winningMove(values, limit = 2e6) {
    const dead = new Set();
    let explored = 0;
    const solvable = v => {
      if (left(v) === 1) return true;
      const key = v.join();
      if (dead.has(key) || explored > limit) return false;
      explored++;
      if (!this.#hopeless(v)) for (const m of this.moves(v)) if (solvable(merged(v, m))) return true;
      dead.add(key);
      return false;
    };
    return this.moves(values).find(m => solvable(merged(values, m))) || null;
  }
  isSolvable(values) { return left(values) === 1 || this.winningMove(values) !== null; }
}
function merged(values, [from, to]) {
  const v = values.slice();
  v[to] += v[from]; v[from] = 0;
  return v;
}

/** Texto «5:3,3,0,6,…» de Supabase (lado y números por filas), sin comprobar que tenga solución. Null si está mal. */
export function parse(code) {
  const m = /^([3-8]):(\d+(?:,\d+)*)$/.exec(code || '');
  if (!m) return null;
  const size = +m[1], values = m[2].split(',').map(Number);
  return values.length === size * size && left(values) >= 2 ? new Puzzle(code, size, values) : null;
}

const checked = new Set(); // tableros ya comprobados: algunos tardan medio segundo
/** Tablero del día, o null si no es válido, no es del tamaño del día o no tiene solución. */
export function fromCode(code, size) {
  const puzzle = parse(code);
  if (puzzle?.size !== size || !(checked.has(code) || puzzle.isSolvable(puzzle.values))) return null;
  checked.add(code);
  return puzzle;
}

export class MeldGame {
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.values = puzzle.values;
    this.undoStack = [];
    this.selected = -1;  // gota elegida con un toque
    this.lastMerge = -1; // última fusión, que se ve un poco más grande
    this.hints = 0; this.undos = 0;
    if (saved?.code === puzzle.code && this.#valid(saved.values)) {
      this.values = saved.values; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.undoStack = (saved.undoStack || []).filter(v => this.#valid(v));
    }
  }
  snapshot() { return { code: this.puzzle.code, values: this.values, undoStack: this.undoStack, hints: this.hints, undos: this.undos }; }
  get left() { return left(this.values); }
  get solved() { return this.left === 1; }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  /** Quedan varias gotas y ninguna pareja vecina igual. */
  get stuck() { return !this.solved && !this.puzzle.moves(this.values).length; }

  /** Suelta la gota `from` sobre `to`. Devuelve si se han fundido. */
  merge(from, to) {
    const { values, puzzle } = this;
    if (this.solved || !values[from] || values[from] !== values[to] || !puzzle.neighbors[from].includes(to)) return false;
    this.undoStack.push(values);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.values = merged(values, [from, to]);
    this.selected = -1;
    this.lastMerge = to;
    return true;
  }
  /** Toque: elige una gota; si ya había otra elegida, vecina e igual, la funde sobre esta. */
  tap(cell) {
    if (this.solved || (this.selected >= 0 && this.merge(this.selected, cell))) return;
    this.selected = this.values[cell] && this.selected !== cell ? cell : -1;
  }
  undo() {
    if (!this.canUndo) return;
    this.#back();
    this.undos++;
  }
  /** Hace la siguiente fusión buena o, si ya no se puede ganar, vuelve al último momento con salida. */
  hint() {
    if (this.solved) return;
    const move = this.puzzle.winningMove(this.values);
    this.hints++;
    if (move) this.merge(...move);
    else while (this.undoStack.length) { this.#back(); if (this.puzzle.isSolvable(this.values)) break; }
  }

  #back() { this.values = this.undoStack.pop(); this.selected = this.lastMerge = -1; }
  /** Un estado guardado vale si tiene el tamaño del tablero y conserva la suma. */
  #valid(v) { return Array.isArray(v) && v.length === this.puzzle.cells && v.every(x => Number.isInteger(x) && x >= 0) && v.reduce((a, b) => a + b, 0) === this.puzzle.total; }
}
