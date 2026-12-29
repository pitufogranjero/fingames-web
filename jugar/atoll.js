// Reglas de Atoll: islas del tamaño de cada número en un mar unido y sin bloques de 2×2.
// Mismo comportamiento que AtollPuzzle.swift, AtollGame.swift y AtollSolver.swift: un cambio va en los tres sitios.

export const EMPTY = 0, SEA = 1, LAND = 2; // LAND: marcada como isla; los números lo son siempre

/** Tamaño según el día (el #1 fue martes): lunes 5, martes y miércoles 6, jueves y viernes 7, fin de semana 9. */
export const sizeFor = number => [5, 6, 6, 7, 7, 9, 9][number % 7];

class Puzzle {
  /** `clues[casilla]`: tamaño de su isla, o 0 si no tiene número. */
  constructor(code, size, clues) {
    Object.assign(this, { code, size, clues });
    this.numbered = clues.flatMap((c, i) => (c ? [i] : []));
    this.seaTotal = clues.length - clues.reduce((a, b) => a + b, 0);
    this.neighbors = clues.map((_, i) => {
      const c = i % size;
      return [i >= size && i - size, i + size < clues.length && i + size, c > 0 && i - 1, c < size - 1 && i + 1].filter(x => x !== false);
    });
    // Bloques de 2×2.
    this.squares = clues.flatMap((_, i) => (i % size < size - 1 && i + size < clues.length ? [[i, i + 1, i + size, i + size + 1]] : []));
  }
  /** Grupos de casillas que cumplen `include`, unidas por los lados. */
  regions(include) {
    const seen = new Set(), out = [];
    this.clues.forEach((_, i) => {
      if (seen.has(i) || !include(i)) return;
      const group = [], stack = [i];
      seen.add(i);
      while (stack.length) {
        const x = stack.pop();
        group.push(x);
        for (const y of this.neighbors[x]) if (!seen.has(y) && include(y)) { seen.add(y); stack.push(y); }
      }
      out.push(group);
    });
    return out;
  }
  /** `land[casilla]`: cada isla lleva un solo número igual a su tamaño, y el mar está unido y sin bloques de 2×2. */
  isSolved(land) {
    return this.numbered.every(i => land[i])
      && this.regions(i => land[i]).every(g => { const n = g.filter(i => this.clues[i]); return n.length === 1 && this.clues[n[0]] === g.length; })
      && !this.squares.some(q => q.every(i => !land[i])) && this.regions(i => !land[i]).length <= 1;
  }
}

/** Texto «6:.2…» de Supabase (tamaño y una letra por casilla), sin comprobar que tenga solución. Null si está mal. */
export function parse(code) {
  const m = /^([4-9]):([.1-9]+)$/.exec(code || '');
  if (!m || m[2].length !== m[1] ** 2) return null;
  const puzzle = new Puzzle(code, +m[1], [...m[2]].map(c => (c === '.' ? 0 : +c)));
  return puzzle.numbered.length >= 2 && puzzle.seaTotal > 0 ? puzzle : null;
}

const checked = {}; // tableros ya comprobados
/** Tablero del día con su solución, o null si no es válido, no es del tamaño del día o no se llega solo con lógica. */
export function fromCode(code, size) {
  if (checked[code]?.size === size) return checked[code];
  const puzzle = parse(code);
  if (puzzle?.size !== size) return null;
  puzzle.solution = solve(puzzle);
  return puzzle.solution && (checked[code] = puzzle);
}

/** Formas posibles de cada isla: { cells, border }. Unidas, de su tamaño y sin tocar otro número. */
function shapesOf({ clues, numbered, neighbors }) {
  return numbered.map(root => {
    const forbidden = new Set(numbered.filter(i => i !== root).flatMap(i => [i, ...neighbors[i]])), out = [];
    // Enumeración de Redelmeier: cada conjunto con la raíz aparece una sola vez.
    (function grow(cells, untried, seen) {
      if (cells.length === clues[root]) {
        out.push({ cells, border: [...new Set(cells.flatMap(i => neighbors[i]))].filter(i => !cells.includes(i)) });
        return;
      }
      untried.forEach((x, k) => {
        const fresh = neighbors[x].filter(y => !seen.has(y));
        grow([...cells, x], [...untried.slice(k + 1), ...fresh.filter(y => !forbidden.has(y))], new Set([...seen, ...fresh]));
      });
    })([root], neighbors[root].filter(y => !forbidden.has(y)), new Set([root, ...neighbors[root]]));
    return out;
  });
}

/** Resuelve solo con deducciones forzadas, así que la solución es única. Devuelve la tierra por casilla, o null. */
export function solve(puzzle) {
  const { clues, numbered, neighbors, squares } = puzzle, total = clues.length;
  const state = Array(total).fill(EMPTY);
  for (const i of numbered) state[i] = LAND;
  let shapes = shapesOf(puzzle);
  const fits = s => !s.cells.some(i => state[i] === SEA) && !s.border.some(i => state[i] === LAND);

  /** ¿Lo supuesto ya es imposible? Un número sin formas, tierra sin isla posible, un 2×2 de mar seguro o mar que no puede unirse. */
  const contradiction = () => {
    const reach = Array(total).fill(false);
    for (const list of shapes) {
      let any = false;
      for (const s of list) if (fits(s)) { any = true; for (const i of s.cells) reach[i] = true; }
      if (!any) return true;
    }
    return state.some((s, i) => s === LAND && !reach[i]) || squares.some(q => q.every(i => !reach[i]))
      || puzzle.regions(i => state[i] !== LAND).filter(g => g.some(i => !reach[i])).length > 1;
  };

  for (let round = 0; round < 400; round++) {
    let changed = false;
    const set = (i, value) => { if (state[i] === EMPTY) { state[i] = value; changed = true; } };
    shapes = shapes.map(list => list.filter(fits)); // lo sabido solo crece: lo que no cabe ya no vuelve
    if (shapes.some(list => !list.length)) return null;
    const reach = new Set(shapes.flat().flatMap(s => s.cells));
    for (const list of shapes) {
      // Lo que está en todas las formas posibles es tierra; con una sola, lo que la rodea es mar.
      for (const i of list[0].cells) if (list.every(s => s.cells.includes(i))) set(i, LAND);
      if (list.length === 1) for (const i of list[0].border) set(i, SEA);
    }
    for (let i = 0; i < total; i++) if (!reach.has(i)) set(i, SEA);
    // Tres de mar en un 2×2: la cuarta es tierra.
    for (const q of squares) if (q.filter(i => state[i] === SEA).length === 3) q.forEach(i => set(i, LAND));
    // Un trozo de mar con una sola salida la toma.
    const seas = puzzle.regions(i => state[i] === SEA);
    if (seas.length > 1) for (const sea of seas) {
      const exits = [...new Set(sea.flatMap(i => neighbors[i]).filter(i => state[i] === EMPTY))];
      if (!exits.length) return null;
      if (exits.length === 1) { set(exits[0], SEA); break; }
    }
    if (changed) continue;
    if (!state.includes(EMPTY)) break;
    // Probar una casilla: si suponerla mar (o tierra) choca enseguida, es lo contrario.
    for (let i = 0; i < total && !changed; i++) {
      if (state[i] !== EMPTY) continue;
      for (const guess of [SEA, LAND]) {
        state[i] = guess;
        const bad = contradiction();
        state[i] = EMPTY;
        if (bad) { set(i, guess === SEA ? LAND : SEA); break; }
      }
    }
    if (!changed) return null;
  }
  const land = state.map(s => s === LAND);
  return !state.includes(EMPTY) && puzzle.isSolved(land) ? land : null;
}

export class AtollGame {
  #stroke = null; // marca que se aplica durante un trazo
  constructor(puzzle, saved) {
    this.puzzle = puzzle;
    this.size = puzzle.size;
    this.marks = puzzle.clues.map(c => (c ? LAND : EMPTY));
    this.undoStack = [];
    this.tool = SEA;
    this.hints = 0; this.undos = 0;
    this.solved = false;
    this.#quiet();
    if (saved?.code === puzzle.code && this.#fits(saved.marks)) {
      this.marks = saved.marks; this.hints = saved.hints | 0; this.undos = saved.undos | 0;
      this.undoStack = (saved.undoStack || []).filter(m => this.#fits(m));
      this.#check();
    }
  }
  snapshot() { return { code: this.puzzle.code, marks: this.marks, undoStack: this.undoStack, hints: this.hints, undos: this.undos }; }
  get over() { return this.solved; }
  get canUndo() { return this.undoStack.length > 0 && !this.solved; }
  get seaPainted() { return this.marks.filter(m => m === SEA).length; }

  /** Empieza un trazo; un toque es un trazo de una casilla. Tocar lo ya marcado con la misma herramienta lo borra. */
  begin(i) {
    if (this.solved || this.marks[i] === undefined || this.puzzle.clues[i]) return;
    this.#stroke = this.marks[i] === this.tool ? EMPTY : this.tool;
    this.#quiet();
    this.#push();
    this.#apply(i);
  }
  /** Sigue el trazo sin pisar lo hecho con la otra herramienta. */
  drag(i) {
    const now = this.marks[i];
    if (this.solved || this.#stroke === null || now === undefined || this.puzzle.clues[i] || now === this.#stroke || now === (this.tool === SEA ? LAND : SEA)) return;
    this.#apply(i);
  }
  end() {
    this.#stroke = null;
    if (this.undoStack.at(-1)?.every((m, i) => m === this.marks[i])) this.undoStack.pop();
  }
  undo() {
    if (!this.canUndo) return;
    this.marks = this.undoStack.pop();
    this.undos++;
    this.#quiet();
  }

  /** Corrige una casilla mal puesta; si no, pinta el mar que es evidente; si no lo hay, descarta una casilla. */
  hint() {
    if (this.solved) return;
    const { marks, puzzle } = this, { clues, solution, neighbors } = puzzle;
    const wrong = marks.findIndex((m, i) => m !== EMPTY && !clues[i] && (m === LAND) !== solution[i]);
    if (wrong >= 0) return this.#hinted([wrong], 'Esta casilla está mal: la dejo vacía', EMPTY);
    for (const island of puzzle.regions(i => marks[i] === LAND)) {
      const clue = island.find(i => clues[i]);
      if (clue === undefined || clues[clue] !== island.length) continue;
      const around = [...new Set(island.flatMap(i => neighbors[i]))].filter(i => marks[i] === EMPTY).sort((a, b) => a - b);
      if (around.length) return this.#hinted(around, 'Esta isla ya está completa: todo lo que la rodea es mar', SEA);
    }
    // Casilla entre dos islas distintas: si fuera tierra las uniría.
    const owner = new Map(puzzle.regions(i => solution[i]).flatMap((g, k) => g.map(i => [i, k])));
    const between = marks.findIndex((m, i) => m === EMPTY && !solution[i] && new Set(neighbors[i].filter(j => marks[j] === LAND).map(j => owner.get(j))).size >= 2);
    if (between >= 0) return this.#hinted([between], 'Esta casilla tocaría dos islas distintas: es mar', SEA);
    const land = marks.findIndex((m, i) => m === EMPTY && solution[i]);
    if (land >= 0) return this.#hinted([land], 'Esta casilla no es mar: forma parte de una isla', LAND);
    const sea = marks.indexOf(EMPTY);
    if (sea >= 0) this.#hinted([sea], 'Esta casilla no puede ser isla: es mar', SEA);
  }

  /** Casillas de las islas ya cerradas por el mar con su número y su tamaño justo. */
  get islands() {
    const { clues } = this.puzzle;
    return new Set(this.puzzle.regions(i => this.marks[i] !== SEA).filter(g => {
      const n = g.filter(i => clues[i]);
      return n.length === 1 && clues[n[0]] === g.length;
    }).flat());
  }
  /** { cells, message } de las reglas que ya se incumplen, sin mirar la solución. El mensaje es el del primer problema. */
  get conflicts() {
    const { puzzle, marks } = this, { clues } = puzzle, found = [];
    const add = (message, cells) => found.push({ message, cells });
    for (const q of puzzle.squares) if (q.every(i => marks[i] === SEA)) add('No puede haber un bloque de mar de 2×2', q);
    for (const island of puzzle.regions(i => marks[i] === LAND)) {
      const own = island.filter(i => clues[i]), n = clues[own[0]];
      if (own.length > 1) add('Cada isla lleva un solo número', own);
      else if (own.length && island.length > n) add(`La isla del ${n} tiene demasiadas casillas`, island);
    }
    // Zonas encerradas por el mar: tienen que poder dar su isla.
    for (const zone of puzzle.regions(i => marks[i] !== SEA)) {
      const own = zone.filter(i => clues[i]), n = clues[own[0]], land = zone.filter(i => marks[i] === LAND);
      if (!own.length) { if (land.length) add('Hay tierra que no llega a ningún número', land); }
      else if (own.length === 1 && zone.length < n) add(`La isla del ${n} no puede llegar a ${n}`, zone);
    }
    // El mar tiene que poder unirse por casillas que no sean tierra.
    const seas = puzzle.regions(i => marks[i] !== LAND).map(g => g.filter(i => marks[i] === SEA)).filter(g => g.length);
    if (seas.length > 1) add('El mar tiene que quedar unido', seas.slice(1).flat());
    return { cells: new Set(found.flatMap(p => p.cells)), message: found[0]?.message || '' };
  }

  #quiet() { this.message = ''; this.hinted = -1; }
  #push() {
    this.undoStack.push(this.marks);
    if (this.undoStack.length > 200) this.undoStack.shift();
  }
  #apply(i) {
    this.marks = this.marks.slice();
    this.marks[i] = this.#stroke;
    this.#check();
  }
  #hinted(cells, message, mark) {
    this.#push();
    this.hints++;
    this.marks = this.marks.map((m, i) => (cells.includes(i) ? mark : m));
    this.hinted = cells[0];
    this.message = message;
    this.#check();
  }
  /** Resuelto cuando lo que no es mar forma las islas; la tierra que falte se completa sola. */
  #check() {
    this.solved = this.puzzle.isSolved(this.marks.map(m => m !== SEA));
    if (this.solved) this.marks = this.marks.map(m => m || LAND);
  }
  #fits(marks) {
    return Array.isArray(marks) && marks.length === this.puzzle.clues.length
      && marks.every((m, i) => (this.puzzle.clues[i] ? m === LAND : [EMPTY, SEA, LAND].includes(m)));
  }
}
