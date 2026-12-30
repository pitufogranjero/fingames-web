// Reglas de Plots: dividir el tablero en rectángulos con un solo número, que es su tamaño. Mismo comportamiento que PlotsPuzzle.swift y PlotsGame.swift: un cambio va en los dos sitios.

/** Tamaño según el día (el #1 fue martes): lunes 5, martes y miércoles 6, jueves y viernes 7, fin de semana 8. */
export const sizeFor = number => [5, 6, 6, 7, 7, 8, 8][number % 7];

/** Una parcela es [arriba, izquierda, abajo, derecha], con los bordes incluidos. */
export const between = (a, b, n) => {
  const [r, s, c, d] = [Math.floor(a / n), Math.floor(b / n), a % n, b % n];
  return [Math.min(r, s), Math.min(c, d), Math.max(r, s), Math.max(c, d)];
};
export const area = ([t, l, b, r]) => (b - t + 1) * (r - l + 1);
const overlap = (p, q) => !(q[1] > p[3] || q[3] < p[1] || q[0] > p[2] || q[2] < p[0]);
const has = ([t, l, b, r], cell, n) => { const y = Math.floor(cell / n), x = cell % n; return y >= t && y <= b && x >= l && x <= r; };
const same = (p, q) => p.join() === q.join();
const shapeOf = ([t, l, b, r]) => (r - l === b - t ? 'square' : r - l > b - t ? 'wide' : 'tall');
const cellsOf = ([t, l, b, r], n) => {
  const out = [];
  for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) out.push(y * n + x);
  return out;
};

class Puzzle {
  /** `clues`: tamaño de la parcela en la casilla de su número, o 0. */
  constructor(code, size, clues) { Object.assign(this, { code, size, clues, cells: size * size }); }
  /** Casillas con número dentro de una parcela. */
  cluesIn(rect) { return cellsOf(rect, this.size).filter(c => this.clues[c]); }
  isSolution(plots) {
    return plots.reduce((sum, p) => sum + area(p), 0) === this.cells
      && plots.every(p => { const inside = this.cluesIn(p); return inside.length === 1 && this.clues[inside[0]] === area(p); })
      && new Set(plots.flatMap(p => cellsOf(p, this.size))).size === this.cells;
  }
  /** Forma de la parcela de cada número (square, wide o tall), sacada de la solución. */
  get shapes() {
    return this.shaped ||= Object.fromEntries(this.solution.map(p => [this.cluesIn(p)[0], shapeOf(p)]));
  }
}

/** Texto «6:..4.2…» de Supabase («.» vacía; 1-9 y a-z = tamaño), sin comprobar que tenga solución. Null si está mal. */
export function parse(code) {
  const m = /^(\d+):([.1-9a-z]+)$/.exec(code || ''), size = m ? +m[1] : 0;
  if (size < 4 || size > 10 || m[2].length !== size * size) return null;
  const clues = [...m[2]].map(ch => (ch === '.' ? 0 : parseInt(ch, 36)));
  return clues.reduce((a, b) => a + b) === size * size ? new Puzzle(code, size, clues) : null;
}

/** Tablero del día, o null si no es válido, no es del tamaño del día o no tiene una única solución. */
export function fromCode(code, size) {
  const puzzle = parse(code);
  if (puzzle?.size !== size) return null;
  const found = solve(puzzle, 2);
  if (found.length !== 1) return null;
  puzzle.solution = found[0];
  return puzzle;
}

/** Busca hasta `limit` soluciones: cada número elige uno de los rectángulos posibles que lo contienen. */
export function solve(puzzle, limit = 2) {
  const { size: n, clues, cells } = puzzle, cover = Array.from({ length: cells }, () => []);
  clues.forEach((total, k) => {
    const y = Math.floor(k / n), x = k % n;
    for (let h = 1; h <= Math.min(total, n); h++) {
      const w = total / h;
      if (!Number.isInteger(w) || w > n) continue;
      for (let t = Math.max(0, y - h + 1); t <= Math.min(y, n - h); t++) for (let l = Math.max(0, x - w + 1); l <= Math.min(x, n - w); l++) {
        const rect = [t, l, t + h - 1, l + w - 1];
        if (puzzle.cluesIn(rect).length === 1) { const inside = cellsOf(rect, n); for (const c of inside) cover[c].push({ k, rect, inside }); }
      }
    }
  });
  const filled = Array(cells).fill(false), used = new Set(), chosen = [], found = [];
  (function go() {
    let best = null;
    for (let c = 0; c < cells; c++) {
      if (filled[c]) continue;
      const options = cover[c].filter(o => !used.has(o.k) && o.inside.every(i => !filled[i]));
      if (!options.length) return;
      if (!best || options.length < best.length) { best = options; if (options.length === 1) break; }
    }
    if (!best) { found.push(chosen.slice()); return; }
    for (const { k, rect, inside } of best) {
      used.add(k); chosen.push(rect); for (const i of inside) filled[i] = true;
      go();
      used.delete(k); chosen.pop(); for (const i of inside) filled[i] = false;
      if (found.length >= limit) return;
    }
  })();
  return found;
}

export class PlotsGame {
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.plots = [];
    this.undoStack = [];
    this.hints = 0; this.undos = 0;
    if (saved?.code === puzzle.code && this.#valid(saved.plots)) {
      this.plots = saved.plots; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.undoStack = (saved.undoStack || []).filter(p => this.#valid(p));
    }
  }
  snapshot() { return { code: this.puzzle.code, plots: this.plots, undoStack: this.undoStack, hints: this.hints, undos: this.undos }; }
  get solved() { return this.puzzle.isSolution(this.plots); }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  get covered() { return this.plots.reduce((sum, p) => sum + area(p), 0); }
  plotAt(cell) { return this.plots.find(p => has(p, cell, this.puzzle.size)); }

  /** Parcelas que ya se ve que están mal: con más de un número, o con uno que no cuadra con su tamaño o su forma. */
  get wrong() {
    const { puzzle } = this;
    return this.plots.filter(p => {
      const inside = puzzle.cluesIn(p);
      return inside.length > 1 || (inside.length === 1 && (puzzle.clues[inside[0]] !== area(p) || puzzle.shapes[inside[0]] !== shapeOf(p)));
    });
  }

  /** Marca la parcela que va de `a` a `b` y quita las que pise. Si es una sola casilla, borra la parcela que la tenga. */
  draw(a, b) {
    if (this.solved) return;
    if (a === b) {
      const hit = this.plotAt(a);
      if (hit) this.#commit(this.plots.filter(p => p !== hit));
    } else this.#place(between(a, b, this.puzzle.size));
  }
  undo() {
    if (!this.canUndo) return;
    this.plots = this.undoStack.pop();
    this.undos++;
  }
  /** Coloca una parcela de la solución que falte, empezando por donde haya otra mal puesta. */
  hint() {
    if (this.solved) return;
    const missing = this.puzzle.solution.filter(s => !this.plots.some(p => same(p, s)));
    this.hints++;
    this.#place(missing.find(s => this.plots.some(p => overlap(p, s))) || missing[0]);
  }

  #place(rect) { this.#commit([...this.plots.filter(p => !overlap(p, rect)), rect]); }
  #commit(next) {
    if (JSON.stringify(next) === JSON.stringify(this.plots)) return;
    this.undoStack.push(this.plots);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.plots = next;
  }
  #valid(plots) {
    const n = this.puzzle.size;
    return Array.isArray(plots) && plots.every(p => Array.isArray(p) && p.length === 4 && p.every(v => Number.isInteger(v) && v >= 0 && v < n) && p[0] <= p[2] && p[1] <= p[3]);
  }
}
