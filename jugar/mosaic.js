// Reglas de Mosaic (nonograma). Mismo comportamiento que MosaicGame.swift y MosaicSolver.swift: un cambio va en los tres sitios.

export const EMPTY = 0, FILLED = 1, CROSS = 2, WRONG = 3; // WRONG: pintada por error, se queda como X roja
export const MAX_MISTAKES = 3;
const range = n => Array.from({ length: n }, (_, i) => i);

/** Bloques de casillas pintadas seguidas. Una línea vacía da []. */
export function clues(line) {
  const out = []; let run = 0;
  for (const on of line) { if (on) run++; else if (run) { out.push(run); run = 0; } }
  if (run) out.push(run);
  return out;
}

/** Lo que se deduce de una línea (null: no se sabe, true: pintada, false: vacía), o null si es imposible. */
export function solveLine(line, blocks) {
  const n = line.length, k = blocks.length, table = () => Array.from({ length: n + 2 }, () => Array(k + 1).fill(false));
  const blockFits = (i, j) => i + blocks[j] <= n && !line.slice(i, i + blocks[j]).includes(false) && line[i + blocks[j]] !== true;
  // fits[i][j]: las casillas i..<n pueden acoger los bloques j..<k (i puede llegar a n + 1).
  const fits = table(), after = (i, j) => Math.min(i + blocks[j] + 1, n + 1);
  fits[n][k] = fits[n + 1][k] = true;
  for (let i = n - 1; i >= 0; i--) for (let j = k; j >= 0; j--) {
    fits[i][j] = (line[i] !== true && fits[i + 1][j]) || (j < k && blockFits(i, j) && fits[after(i, j)][j + 1]);
  }
  if (!fits[0][0]) return null;
  // Recorre solo los caminos que llevan a una colocación completa.
  const canFill = Array(n).fill(false), canEmpty = Array(n).fill(false), reach = table();
  reach[0][0] = true;
  for (let i = 0; i < n; i++) for (let j = 0; j <= k; j++) {
    if (!reach[i][j]) continue;
    if (line[i] !== true && fits[i + 1][j]) { canEmpty[i] = true; reach[i + 1][j] = true; }
    if (j < k && blockFits(i, j) && fits[after(i, j)][j + 1]) {
      canFill.fill(true, i, i + blocks[j]);
      if (i + blocks[j] < n) canEmpty[i + blocks[j]] = true;
      reach[after(i, j)][j + 1] = true;
    }
  }
  return line.map((_, t) => (canFill[t] && canEmpty[t] ? null : canFill[t]));
}

/** Se resuelve solo con lógica de filas y columnas (y por tanto tiene una única solución). */
function solvable(puzzle) {
  const grid = Array(puzzle.size ** 2).fill(null);
  for (let changed = true; changed;) {
    changed = false;
    for (const { cells, clues: blocks } of puzzle.lines) {
      const solved = solveLine(cells.map(i => grid[i]), blocks);
      if (!solved) return false;
      cells.forEach((i, t) => { if (grid[i] !== solved[t]) { grid[i] = solved[t]; changed = true; } });
    }
  }
  return !grid.includes(null);
}

/** Tamaño según el día (el #1 fue martes): lunes 6, martes y miércoles 8, jueves y viernes 10, fin de semana 12. */
export const sizeFor = number => [6, 8, 8, 10, 10, 12, 12][number % 7];

/** Tablero de un dibujo de Supabase ({ name, rows } con # y .), o null si no es válido o no es del tamaño del día. */
export function fromDrawing(drawing, size) {
  const rows = drawing?.rows;
  if (rows?.length !== size || !rows.every(r => r.length === size && /^[#.]+$/.test(r))) return null;
  const code = rows.join(''), solution = [...code].map(c => c === '#');
  const line = cells => ({ cells, clues: clues(cells.map(i => solution[i])) });
  const puzzle = {
    size, code, name: drawing.name, solution,
    // Primero las filas y luego las columnas.
    lines: [...range(size).map(r => line(range(size).map(c => r * size + c))), ...range(size).map(c => line(range(size).map(r => r * size + c)))],
  };
  return solvable(puzzle) ? puzzle : null;
}

export class MosaicGame {
  #stroke = null; // marca que se aplica durante un trazo
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.marks = puzzle.solution.map(() => EMPTY);
    this.undoStack = [];
    this.tool = FILLED;
    this.hints = 0; this.undos = 0; this.mistakes = 0;
    this.message = ''; this.hinted = new Set();
    this.solved = false;
    if (saved?.code === puzzle.code && this.#fits(saved.marks)) {
      this.marks = saved.marks; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.mistakes = saved.marks.filter(m => m === WRONG).length;
      this.#check();
    }
  }
  snapshot() { return { code: this.puzzle.code, marks: this.marks, hints: this.hints, undos: this.undos }; }
  get lives() { return Math.max(0, MAX_MISTAKES - this.mistakes); }
  get failed() { return this.lives === 0; }
  get over() { return this.solved || this.failed; }
  get canUndo() { return this.undoStack.length > 0 && !this.over; }

  /** Empieza un trazo; un toque es un trazo de una casilla. Tocar lo ya marcado con la misma herramienta lo borra. */
  begin(i) {
    if (this.over || this.marks[i] === undefined || this.marks[i] === WRONG) return;
    this.#stroke = this.marks[i] === this.tool ? EMPTY : this.tool;
    this.#push();
    this.#apply(i);
  }
  /** Sigue el trazo sin pisar lo hecho con la otra herramienta. */
  drag(i) {
    const now = this.marks[i], other = this.tool === FILLED ? CROSS : FILLED;
    if (this.over || this.#stroke === null || now === undefined || now === this.#stroke || now === WRONG || now === other) return;
    this.#apply(i);
  }
  end() {
    this.#stroke = null;
    // Un trazo que no cambió nada no ocupa sitio en «deshacer».
    if (this.undoStack.at(-1)?.every((m, i) => m === this.marks[i])) this.undoStack.pop();
  }
  /** Los errores no se deshacen: siguen contando y su X roja se queda. */
  undo() {
    if (!this.canUndo) return;
    const last = this.undoStack.pop();
    this.marks = this.marks.map((m, i) => (m === WRONG ? WRONG : last[i]));
    this.undos++;
  }

  /** Quita una X mal puesta o descarta casillas que ya no pueden ir pintadas. Nunca pinta. */
  hint() {
    if (this.over) return;
    const { solution, lines } = this.puzzle, n = this.size;
    const extra = this.marks.findIndex((m, i) => m === CROSS && solution[i]);
    if (extra >= 0) return this.#hinted([extra], 'Esta X sobra: la quito', EMPTY);
    let safe = null;
    for (const [k, line] of lines.entries()) {
      const solved = solveLine(this.#states(line), line.clues), name = k < n ? 'esta fila' : 'esta columna';
      if (!solved) continue;
      const open = value => line.cells.filter((i, t) => this.marks[i] === EMPTY && solved[t] === value);
      const blanks = open(false);
      if (blanks.length) return this.#hinted(blanks, `Con sus números, en ${name} estas casillas ya no pueden ir pintadas`, CROSS);
      const fills = open(true);
      if (fills.length) safe ||= [fills, `Fíjate en ${name}: estas casillas ya son seguras`];
    }
    if (safe) return this.#hinted(...safe);
    const blank = this.marks.findIndex((m, i) => m === EMPTY && !solution[i]);
    if (blank >= 0) this.#hinted([blank], 'Esta casilla va en blanco', CROSS);
  }

  /** Estado de cada fila y luego de cada columna: 'open', 'done' o 'impossible' (las X puestas ya no dejan cumplirla). */
  get status() {
    return this.puzzle.lines.map(line => (this.#done(line) ? 'done' : solveLine(this.#states(line), line.clues) ? 'open' : 'impossible'));
  }

  #done(line) { return clues(line.cells.map(i => this.marks[i] === FILLED)).join() === line.clues.join(); }
  #states(line) { return line.cells.map(i => [null, true, false, false][this.marks[i]]); }
  #push() {
    this.undoStack.push(this.marks);
    if (this.undoStack.length > 200) this.undoStack.shift();
  }
  #apply(i) {
    this.hinted = new Set(); this.message = '';
    this.marks = this.marks.slice();
    if (this.#stroke === FILLED && !this.puzzle.solution[i]) {
      this.marks[i] = WRONG;
      this.mistakes++;
      this.#stroke = null; // un fallo corta el trazo: no se pierden varias vidas de un solo gesto
      return;
    }
    this.marks[i] = this.#stroke;
    // Una fila o columna ya acertada no admite más: sus huecos se llenan de X.
    if (this.#stroke === FILLED) for (const k of [Math.floor(i / this.size), this.size + i % this.size]) {
      const line = this.puzzle.lines[k];
      if (this.#done(line)) for (const c of line.cells) if (this.marks[c] === EMPTY) this.marks[c] = CROSS;
    }
    this.#check();
  }
  #hinted(cells, message, mark) {
    if (mark !== undefined) {
      this.#push();
      this.marks = this.marks.slice();
      for (const i of cells) this.marks[i] = mark;
    }
    this.hints++;
    this.hinted = new Set(cells);
    this.message = message;
  }
  /** Resuelto cuando lo pintado coincide con el dibujo; las X no cuentan. */
  #check() { this.solved = this.marks.every((m, i) => (m === FILLED) === this.puzzle.solution[i]); }
  #fits(marks) {
    return Array.isArray(marks) && marks.length === this.marks.length
      && marks.every((m, i) => [EMPTY, CROSS].includes(m) || (m === FILLED && this.puzzle.solution[i]) || (m === WRONG && !this.puzzle.solution[i]));
  }
}
