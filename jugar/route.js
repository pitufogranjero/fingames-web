// Reglas de Route: un camino que pasa por todas las casillas. Mismo comportamiento que RoutePuzzle.swift, RouteGame.swift y RouteSolver.swift: un cambio va en los tres sitios.

/** Tamaño según el día (el #1 fue martes): lunes 5, martes y miércoles 6, jueves y viernes 7, fin de semana 8. */
export const sizeFor = number => [5, 6, 6, 7, 7, 8, 8][number % 7];

class Puzzle {
  /** `waypoints[0]` es la casilla del 1. `walls`: pares de casillas vecinas, la menor primero. Las casillas van por filas. */
  constructor(code, size, waypoints, walls) {
    Object.assign(this, { code, size, waypoints, walls, cells: size * size });
    this.numbers = Array(this.cells).fill(0); // número de cada casilla, o 0
    waypoints.forEach((c, i) => { this.numbers[c] = i + 1; });
    const blocked = new Set(walls.map(w => w.join('-')));
    this.neighbors = this.numbers.map((_, c) => [c - size, c + size, c - 1, c + 1]
      .filter(d => this.touching(c, d) && !blocked.has(`${Math.min(c, d)}-${Math.max(c, d)}`)));
  }
  touching(a, b) {
    const n = this.size;
    return b >= 0 && b < n * n && Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs(a % n - b % n) === 1;
  }
  /** Un comienzo válido del camino: desde el 1, paso a paso y con los números en orden. */
  isPrefix(path) {
    if (!Array.isArray(path)) return false;
    if (!path.length) return true;
    return path[0] === this.waypoints[0] && new Set(path).size === path.length
      && path.every((c, i) => i === 0 || this.neighbors[path[i - 1]].includes(c))
      && path.map(c => this.numbers[c]).filter(Boolean).every((n, i) => n === i + 1);
  }
  isSolution(path) { return path.length === this.cells && this.isPrefix(path) && path.at(-1) === this.waypoints.at(-1); }
  /** La única solución; se calcula la primera vez que hace falta. */
  get solution() { return this.solved ||= solve(this, 1)[0]; }
}

/** Texto «6:0,14,22|3-4,10-16» de Supabase (tamaño, números en orden y muros), sin comprobar que tenga solución. Null si está mal. */
export function parse(code) {
  const m = /^(\d):(\d+(?:,\d+)+)(?:\|((?:\d+-\d+(?:,\d+-\d+)*)?))?$/.exec(code || '');
  if (!m) return null;
  const size = +m[1], waypoints = m[2].split(',').map(Number);
  const walls = m[3] ? m[3].split(',').map(w => w.split('-').map(Number).sort((a, b) => a - b)) : [];
  if (size < 4 || size > 8 || new Set(waypoints).size !== waypoints.length || waypoints.some(c => c >= size * size)) return null;
  const puzzle = new Puzzle(code, size, waypoints, walls);
  return walls.every(([a, b]) => a < size * size && puzzle.touching(a, b)) ? puzzle : null;
}

const checked = {}; // tableros ya comprobados: algunos de 8×8 tardan casi un segundo
/** Tablero del día, o null si no es válido, no es del tamaño del día o no tiene una única solución. */
export function fromCode(code, size) {
  const puzzle = parse(code);
  if (puzzle?.size !== size) return null;
  if (checked[code]) return checked[code];
  const found = solve(puzzle, 2);
  if (found.length !== 1) return null;
  puzzle.solved = found[0];
  return (checked[code] = puzzle);
}

/** Busca hasta `limit` soluciones, con poda. */
export function solve({ cells, neighbors, numbers, waypoints }, limit = 2) {
  const end = waypoints.at(-1), used = Array(cells).fill(false), path = [waypoints[0]], found = [];
  let nodes = 0;
  used[path[0]] = true;
  // Las casillas libres siguen conectadas con la cabeza y ninguna (salvo el final) queda en un callejón.
  const promising = head => {
    const seen = Array(cells).fill(false), stack = [head];
    let count = 0;
    while (stack.length) for (const d of neighbors[stack.pop()]) if (!used[d] && !seen[d]) { seen[d] = true; count++; stack.push(d); }
    if (count !== cells - path.length) return false;
    for (let c = 0; c < cells; c++) {
      if (used[c]) continue;
      let ways = 0;
      for (const d of neighbors[c]) if (!used[d] || d === head) ways++;
      if (ways < (c === end ? 1 : 2)) return false;
    }
    return true;
  };
  (function go(head, next) {
    if (++nodes > 5e6) return;
    if (path.length === cells) { if (head === end) found.push(path.slice()); return; }
    if (head === end || !promising(head)) return;
    for (const d of neighbors[head]) {
      if (used[d] || (numbers[d] && numbers[d] !== next)) continue;
      used[d] = true; path.push(d);
      go(d, numbers[d] ? next + 1 : next);
      used[d] = false; path.pop();
      if (found.length >= limit) return;
    }
  })(path[0], 2);
  return found;
}

export class RouteGame {
  #start = null; // camino al empezar el trazo
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.path = [];
    this.undoStack = [];
    this.hints = 0; this.undos = 0;
    this.#quiet();
    if (saved?.code === puzzle.code && puzzle.isPrefix(saved.path)) {
      this.path = saved.path; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.undoStack = (saved.undoStack || []).filter(p => puzzle.isPrefix(p));
    }
  }
  snapshot() { return { code: this.puzzle.code, path: this.path, undoStack: this.undoStack, hints: this.hints, undos: this.undos }; }
  get head() { return this.path.at(-1); }
  get solved() { return this.puzzle.isSolution(this.path); }
  /** Números alcanzados: el siguiente que toca es `reached + 1`. */
  get reached() { return this.path.filter(c => this.puzzle.numbers[c]).length; }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  /** Aviso al intentar saltarse un número. */
  get warning() {
    const n = this.blocked;
    if (!n) return '';
    return n === this.puzzle.waypoints.length && this.reached === n - 1 ? `El ${n} va al final: antes pasa por todas las casillas` : `Antes del ${n} te toca el ${this.reached + 1}`;
  }

  /** Empieza un trazo: el 1 arranca el camino, una casilla del camino lo corta ahí y una vecina de la cabeza lo sigue. */
  begin(cell) {
    if (this.solved) return;
    this.#start = this.path;
    this.#quiet();
    const i = this.path.indexOf(cell);
    if (i >= 0) this.path = this.path.slice(0, i + 1);
    else if (this.path.length) this.#extend(cell);
    else if (cell === this.puzzle.waypoints[0]) this.path = [cell];
  }
  /** El trazo pasa por una casilla: volver a la anterior quita el último paso. Si se salta casillas en línea recta, se rellenan. */
  drag(cell) {
    if (this.solved || !this.#start) return;
    const { head, path } = this, n = this.puzzle.size;
    if (head === undefined) { if (cell === this.puzzle.waypoints[0]) this.path = [cell]; return; }
    if (cell === head) return;
    const i = path.indexOf(cell);
    if (i >= 0) {
      // Solo cerca de la cabeza, para que rozar un tramo antiguo no borre medio camino.
      if (path.length - 1 - i <= 4) this.path = path.slice(0, i + 1);
      return;
    }
    const sameRow = Math.floor(head / n) === Math.floor(cell / n);
    if (!sameRow && head % n !== cell % n) return;
    const step = Math.sign(cell - head) * (sameRow ? 1 : n);
    for (let c = head + step; this.#extend(c) && c !== cell; c += step);
  }
  end() {
    if (this.#start && this.#start.join() !== this.path.join()) this.#push(this.#start);
    this.#start = null;
  }
  undo() {
    if (!this.canUndo) return;
    this.path = this.undoStack.pop();
    this.undos++;
    this.#quiet();
  }
  /** Borra todo el camino (se puede deshacer). */
  clear() {
    if (this.solved || !this.path.length) return;
    this.#push(this.path);
    this.path = [];
    this.#quiet();
  }
  /** Recorta el camino si se ha torcido o tacha las casillas por las que no sigue. Nunca lo alarga. */
  hint() {
    if (this.solved) return;
    const { path, puzzle } = this, { solution } = puzzle;
    this.hints++;
    this.#quiet();
    const wrong = path.findIndex((c, i) => c !== solution[i]);
    if (wrong >= 0) {
      this.#push(path);
      this.path = solution.slice(0, wrong);
      this.message = 'El camino se torcía: lo recorto hasta el último paso bueno';
    } else if (!path.length) {
      this.message = 'El camino empieza en el 1: arrastra desde ahí';
    } else {
      this.excluded = new Set(puzzle.neighbors[this.head].filter(c => !path.includes(c) && c !== solution[path.length]));
      this.message = this.excluded.size ? 'Desde aquí, el camino no sigue por las casillas tachadas'
        : 'Desde aquí solo hay una salida posible: mira bien los muros y las casillas libres';
    }
  }

  #quiet() { this.message = ''; this.excluded = new Set(); this.blocked = 0; }
  #push(path) {
    this.undoStack.push(path);
    if (this.undoStack.length > 300) this.undoStack.shift();
  }
  #extend(cell) {
    const { puzzle, path, head } = this;
    if (!puzzle.neighbors[head].includes(cell) || path.includes(cell) || head === puzzle.waypoints.at(-1)) return false;
    const n = puzzle.numbers[cell];
    // El último número solo cierra el camino si ya se han cubierto todas las demás casillas.
    if (n && (n !== this.reached + 1 || (n === puzzle.waypoints.length && path.length + 1 < puzzle.cells))) { this.blocked = n; return false; }
    this.path = [...path, cell];
    this.#quiet();
    return true;
  }
}
