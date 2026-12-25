// Regal: mismo generador, reglas y pistas que en iOS (RegalGenerator.swift) y Android (Regal.kt).
// Con la misma semilla sale exactamente el mismo tablero, así que cualquier cambio debe hacerse en los tres sitios.

const M = (1n << 64n) - 1n;

/** SplitMix64 más los algoritmos de la librería de Swift (Lemire, shuffled y randomElement). */
export class SeededRandom {
  constructor(seed) { this.state = BigInt(seed) & M; }
  next() {
    this.state = (this.state + 0x9E3779B97F4A7C15n) & M;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & M;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & M;
    return z ^ (z >> 31n);
  }
  int(upper) {
    const u = BigInt(upper);
    let m = this.next() * u;
    if ((m & M) < u) {
      const t = ((1n << 64n) - u) % u;
      while ((m & M) < t) m = this.next() * u;
    }
    return Number(m >> 64n);
  }
  shuffled(list) {
    const a = list.slice();
    let amount = a.length, i = 0;
    while (amount > 1) {
      const r = this.int(amount); amount--;
      [a[i], a[i + r]] = [a[i + r], a[i]]; i++;
    }
    return a;
  }
  pick(list) { return list.length ? list[this.int(list.length)] : null; }

  /** FNV-1a de «juego#número» (con el mismo valor inicial que las apps). */
  static seed(game, number) {
    let h = 1469598103934665603n;
    for (const b of new TextEncoder().encode(`${game}#${number}`)) h = ((h ^ BigInt(b)) * 1099511628211n) & M;
    return h;
  }
}

const range = n => Array.from({ length: n }, (_, i) => i);
const around = (n, r, c) => [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n);

/** Hasta `limit` soluciones. Cada solución es la columna de la corona de cada fila. */
export function solutions(n, regions, limit = 2) {
  const cells = range(n).map(() => []);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) cells[regions[r][c]].push([r, c]);
  const rows = Array(n).fill(false), cols = Array(n).fill(false), used = Array(n).fill(false), cur = Array(n).fill(-1);
  const out = [];
  const free = (r, c) => !rows[r] && !cols[c] &&
    !(r > 0 && cur[r - 1] >= 0 && Math.abs(cur[r - 1] - c) <= 1) &&
    !(r < n - 1 && cur[r + 1] >= 0 && Math.abs(cur[r + 1] - c) <= 1);
  (function place(k) {
    if (out.length >= limit) return;
    if (k === n) { out.push(cur.slice()); return; }
    let best = -1, bestCells = [];
    for (let g = 0; g < n; g++) {
      if (used[g]) continue;
      const cs = cells[g].filter(([r, c]) => free(r, c));
      if (!cs.length) return;
      if (best < 0 || cs.length < bestCells.length) { best = g; bestCells = cs; }
    }
    used[best] = true;
    for (const [r, c] of bestCells) {
      rows[r] = cols[c] = true; cur[r] = c;
      place(k + 1);
      rows[r] = cols[c] = false; cur[r] = -1;
    }
    used[best] = false;
  })(0);
  return out;
}

export function isValid(crowns, regions) {
  const n = regions.length;
  return crowns.length === n && new Set(crowns).size === n &&
    new Set(crowns.map((c, r) => regions[r][c])).size === n &&
    crowns.every((c, r) => r === 0 || Math.abs(c - crowns[r - 1]) > 1);
}

function randomQueens(n, rng) {
  const perm = [];
  (function place(row) {
    if (row === n) return true;
    for (const c of rng.shuffled(range(n))) {
      if (perm.includes(c) || (perm.length && Math.abs(perm[perm.length - 1] - c) <= 1)) continue;
      perm.push(c);
      if (place(row + 1)) return true;
      perm.pop();
    }
    return false;
  })(0);
  return perm;
}

function growRegions(n, queens, rng) {
  const regions = range(n).map(() => Array(n).fill(-1));
  const frontier = [];
  queens.forEach((c, r) => { regions[r][c] = r; frontier.push([r, c]); });
  let filled = n;
  while (filled < n * n && frontier.length) {
    const i = rng.int(frontier.length);
    const [r, c] = frontier[i];
    const next = rng.pick(around(n, r, c).filter(([a, b]) => regions[a][b] < 0));
    if (!next) { frontier.splice(i, 1); continue; }
    regions[next[0]][next[1]] = regions[r][c];
    frontier.push(next);
    filled++;
  }
  return regions;
}

function connectedWithout(n, regions, g, cr, cc) {
  const cells = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (regions[r][c] === g && !(r === cr && c === cc)) cells.push(r * n + c);
  if (!cells.length) return false;
  const inRegion = new Set(cells), seen = new Set([cells[0]]), stack = [cells[0]];
  while (stack.length) {
    const k = stack.pop();
    for (const [x, y] of around(n, Math.floor(k / n), k % n)) {
      const kk = x * n + y;
      if (inRegion.has(kk) && !seen.has(kk)) { seen.add(kk); stack.push(kk); }
    }
  }
  return seen.size === cells.length;
}

function repair(n, queens, start, steps = 300) {
  const regions = start.map(r => r.slice());
  for (let s = 0; s < steps; s++) {
    const all = solutions(n, regions, 2);
    const alt = all.find(a => a.some((c, r) => c !== queens[r]));
    if (!alt) return all.length === 1 ? regions : null;
    let moved = false;
    for (let r = 0; r < n && !moved; r++) {
      const c = alt[r];
      if (c === queens[r]) continue;
      const g = regions[r][c];
      if (!connectedWithout(n, regions, g, r, c)) continue;
      const to = around(n, r, c).find(([x, y]) => regions[x][y] !== g);
      if (to) { regions[r][c] = regions[to[0]][to[1]]; moved = true; }
    }
    if (!moved) return null;
  }
  return null;
}

/** Hasta 7×7 al azar; desde 8×8 se repara hasta dejar una sola solución. */
export function generate(n, rng) {
  for (let i = 0; i < (n <= 7 ? 20000 : 300); i++) {
    const queens = randomQueens(n, rng);
    if (queens.length !== n) continue;
    let regions = growRegions(n, queens, rng);
    if (n > 7) {
      regions = repair(n, queens, regions);
      if (regions) return { size: n, regions, solution: queens };
    } else if (solutions(n, regions, 2).length === 1) return { size: n, regions, solution: queens };
  }
  return null;
}

/** Tablero del calendario de Supabase; null si ese día no tiene semilla. */
export function fromCalendar(seed, size) {
  if (!/^\d{1,20}$/.test(seed || '') || !(size >= 5 && size <= 10)) return null;
  return generate(size, new SeededRandom(seed));
}

export const EMPTY = 0, CROSS = 1, CROWN = 2;

const CONFLICTS = {
  row: 'Estas dos coronas están en la misma fila',
  column: 'Estas dos coronas están en la misma columna',
  touching: 'Estas dos coronas se tocan en diagonal',
  region: 'Estas dos coronas están en el mismo color',
};

export class RegalGame {
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.board = puzzle.regions.flat().join('');
    this.marks = Array(this.size ** 2).fill(EMPTY);
    this.undoStack = [];
    this.hints = 0; this.undos = 0; this.solved = false; this.evidence = null;
    if (saved && saved.board === this.board && saved.marks?.length === this.marks.length && saved.marks.every(m => m === 0 || m === 1 || m === 2)) {
      this.marks = saved.marks; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.#check();
    }
  }
  snapshot() { return { board: this.board, marks: this.marks, hints: this.hints, undos: this.undos }; }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }

  /** Vacía → X → corona → vacía. */
  tap(i) { if (!this.solved) this.#set(i, (this.marks[i] + 1) % 3); }

  /** X al arrastrar, solo en casillas vacías. Todo el trazo se deshace de una vez. */
  dragCross(i, isFirst) {
    if (this.solved || this.marks[i] !== EMPTY) return false;
    this.#set(i, CROSS, isFirst);
    return true;
  }
  undo() {
    if (!this.canUndo) return;
    this.marks = this.undoStack.pop();
    this.undos++;
    this.evidence = null;
  }
  /** Señala casillas donde no puede ir corona y por qué. Nunca pone ni señala una corona. */
  hint() {
    if (this.solved || this.evidence) return;
    const e = evidence(this.marks, this.puzzle);
    if (!e) return;
    this.evidence = { ...e, before: new Map([...e.targets].map(t => [t, this.marks[t]])) };
    this.hints++;
  }
  /** { cells, message } de las coronas que chocan. */
  get conflicts() {
    const n = this.size, cs = this.marks.flatMap((m, i) => m === CROWN ? [i] : []);
    const cells = new Set(); let message = '';
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
      const [r1, c1, r2, c2] = [Math.floor(cs[a] / n), cs[a] % n, Math.floor(cs[b] / n), cs[b] % n];
      const why = r1 === r2 ? 'row' : c1 === c2 ? 'column'
        : Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1 ? 'touching'
        : this.puzzle.regions[r1][c1] === this.puzzle.regions[r2][c2] ? 'region' : null;
      if (why) { cells.add(cs[a]).add(cs[b]); message ||= CONFLICTS[why]; }
    }
    return { cells, message };
  }
  #set(i, mark, record = true) {
    if (record) { this.undoStack.push(this.marks); if (this.undoStack.length > 200) this.undoStack.shift(); }
    this.marks = this.marks.slice();
    this.marks[i] = mark;
    this.#check();
    const e = this.evidence;
    if (!e) return;
    const left = [...e.targets].filter(t => this.marks[t] === e.before.get(t));
    this.evidence = this.solved || !left.length ? null : { ...e, targets: new Set(left) };
  }
  #check() {
    const n = this.size, crowns = [];
    for (let r = 0; r < n; r++) {
      const cs = range(n).filter(c => this.marks[r * n + c] === CROWN);
      if (cs.length !== 1) return;
      crowns.push(cs[0]);
    }
    if (isValid(crowns, this.puzzle.regions)) this.solved = true;
  }
}

// Pistas (RegalHints.kt) ----------------------------------------------------

export function evidence(marks, puzzle) {
  const n = puzzle.size, all = range(n * n);
  const row = i => Math.floor(i / n), col = i => i % n, reg = i => puzzle.regions[row(i)][col(i)];
  const isSolution = i => puzzle.solution[row(i)] === col(i);
  const found = (targets, because, message) => ({ targets: new Set(targets), because: new Set(because), message });

  // 1. Errores: sin corregirlos, cualquier deducción partiría de algo falso.
  let bad = all.find(i => marks[i] === CROWN && !isSolution(i));
  if (bad !== undefined) return found([bad], [], 'Esta corona no puede ir aquí');
  bad = all.find(i => marks[i] === CROSS && isSolution(i));
  if (bad !== undefined) return found([bad], [], 'Esta X está mal puesta: aquí todavía no se puede descartar');

  const open = all.filter(i => marks[i] === EMPTY);
  if (!open.length) return null;
  const openSet = new Set(open);
  const possible = new Set(all.filter(i => marks[i] !== CROSS));
  const rows = range(n).map(r => all.filter(i => row(i) === r));
  const cols = range(n).map(c => all.filter(i => col(i) === c));
  const regions = range(n).map(g => all.filter(i => reg(i) === g));
  const attacks = (x, y) => y !== x && (row(y) === row(x) || col(y) === col(x) || reg(y) === reg(x) ||
    (Math.abs(row(y) - row(x)) <= 1 && Math.abs(col(y) - col(x)) <= 1));

  // 2. Lo que descarta una corona ya puesta.
  for (const crown of all.filter(i => marks[i] === CROWN)) {
    const t = open.filter(y => attacks(crown, y));
    if (t.length) return found(t, [crown], 'Esta corona descarta su fila, su columna, su color y las casillas de alrededor');
  }

  // 3 y 5. `k` colores encerrados en `k` filas o columnas (y al revés).
  const confinement = k => {
    for (const isRow of [true, false]) {
      const lines = isRow ? rows : cols, line = isRow ? row : col;
      for (const colorsIntoLines of [true, false]) {
        const [from, to, key, other] = colorsIntoLines ? [regions, lines, line, reg] : [lines, regions, reg, line];
        for (const group of combinations(n, k)) {
          const cells = group.flatMap(g => from[g]).filter(i => possible.has(i));
          const used = [...new Set(cells.map(key))];
          if (used.length !== k) continue;
          const t = used.flatMap(u => to[u]).filter(i => openSet.has(i) && !group.includes(other(i)));
          if (t.length) return found(t, cells, lockedMessage(k, isRow, colorsIntoLines));
        }
      }
    }
    return null;
  };
  const one = confinement(1);
  if (one) return one;

  // 4. Una corona aquí dejaría sin sitio a una fila, una columna o un color.
  const units = [...rows.map(u => [u, 'esta fila']), ...cols.map(u => [u, 'esta columna']), ...regions.map(u => [u, 'este color'])];
  for (const x of open) for (const [cells, name] of units) {
    if (cells.includes(x)) continue;
    const left = cells.filter(i => possible.has(i));
    if (left.length && left.every(y => attacks(x, y))) return found([x], left, `Una corona aquí dejaría sin sitio a ${name}`);
  }
  for (let k = 2; k <= Math.min(3, n - 1); k++) { const e = confinement(k); if (e) return e; }

  // 6. Sin deducción sencilla: una casilla que la solución descarta.
  const other = open.find(i => !isSolution(i));
  if (other !== undefined) return found([other], [], 'Aquí no puede ir corona (verlo pide pensar unos pasos más)');
  return found([], [], 'Ya está todo descartado: las coronas van en los huecos que quedan');
}

function lockedMessage(k, isRow, colorsIntoLines) {
  const line = isRow ? 'fila' : 'columna', lines = line + 's';
  if (k === 1) return colorsIntoLines
    ? `Este color solo cabe en esta ${line}: el resto de la ${line} se descarta`
    : `Esta ${line} solo puede llevar su corona en este color: el resto del color se descarta`;
  return colorsIntoLines
    ? `Estos ${k} colores solo caben en estas ${k} ${lines}: el resto de esas ${lines} se descarta`
    : `Estas ${k} ${lines} solo tienen sitio en estos ${k} colores: el resto de esos colores se descarta`;
}

function combinations(n, k) {
  const out = [], cur = [];
  (function go(start) {
    if (cur.length === k) { out.push(cur.slice()); return; }
    for (let i = start; i < n; i++) { cur.push(i); go(i + 1); cur.pop(); }
  })(0);
  return out;
}
