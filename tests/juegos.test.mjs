// node --test tests/juegos.test.mjs   (sin dependencias)
import test from 'node:test';
import assert from 'node:assert/strict';
import { SeededRandom, generate, solutions, evidence, fromCalendar, RegalGame, EMPTY, CROSS, CROWN } from '../jugar/regal.js';
import { VaultGame, evaluate, normalize } from '../jugar/vault.js';
import * as Sudoku from '../jugar/sudoku.js';
import * as Mosaic from '../jugar/mosaic.js';
import * as Route from '../jugar/route.js';
import * as Atoll from '../jugar/atoll.js';
import * as Plots from '../jugar/plots.js';
import * as Twine from '../jugar/twine.js';
import * as Meld from '../jugar/meld.js';
import * as Duo from '../jugar/duo.js';
import { parseCode, mergeMessages, react } from '../jugar/grupos.js';
import { weeks, playedDays, nextGoal, medalCounts } from '../jugar/ajustes.js';

test('semillas iguales que en iOS y Android', () => {
  assert.equal(SeededRandom.seed('regal', 12), 181417890720334444n);
  assert.equal(SeededRandom.seed('regal', 1), 8200111905984202198n);
  assert.equal(new SeededRandom(0).next().toString(16), 'e220a8397b1dcdaf');
});

test('Regal #12 es el tablero de la captura de iOS', () => {
  const p = generate(7, new SeededRandom(SeededRandom.seed('regal', 12)));
  assert.deepEqual(p.solution, [5, 1, 6, 4, 2, 0, 3]);
  const map = new Map();
  const canon = p.regions.flat().map(g => { if (!map.has(g)) map.set(g, String.fromCharCode(97 + map.size)); return map.get(g); }).join('');
  assert.equal(canon, 'aaaabbcaaaacccaaaacccaaaadccaaeadccfaegdddfaagddd');
});

test('todos los tamaños tienen solución única y las pistas llegan al final', () => {
  for (const size of [5, 6, 7, 8, 9, 10]) for (let s = 1; s <= 4; s++) {
    const p = fromCalendar(String(s * 7919), size);
    assert.deepEqual(solutions(size, p.regions, 2), [p.solution]);
    const g = new RegalGame(p);
    for (let step = 0; !g.solved && step < 500; step++) {
      g.hint();
      const t = [...g.evidence.targets];
      if (!t.length) { g.marks.forEach((m, i) => { if (m === EMPTY) { g.tap(i); g.tap(i); } }); continue; }
      for (const i of t) { assert.notEqual(p.solution[Math.floor(i / size)], i % size); g.tap(i); }
      assert.equal(g.evidence, null);
    }
    assert.ok(g.solved);
  }
  assert.equal(fromCalendar('x', 7), null);
  assert.equal(fromCalendar('5', 30), null);
});

test('Regal: tocar, arrastrar, deshacer, choques y guardar', () => {
  const p = fromCalendar('42', 7), g = new RegalGame(p);
  g.tap(0); assert.equal(g.marks[0], CROSS);
  g.tap(0); assert.equal(g.marks[0], CROWN);
  g.tap(1); g.tap(1);
  assert.match(g.conflicts.message, /misma fila/);
  assert.ok(g.dragCross(8, true)); assert.ok(g.dragCross(9, false)); assert.ok(!g.dragCross(9, false));
  g.undo(); assert.equal(g.marks[8] + g.marks[9], 0); assert.equal(g.undos, 1);
  const again = new RegalGame(p, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual(again.marks, g.marks);
  assert.deepEqual(new RegalGame(fromCalendar('43', 7), g.snapshot()).marks, Array(49).fill(0));
  assert.ok(evidence(g.marks, p).message);
});

test('Vault: letras repetidas, tildes y ñ', () => {
  assert.deepEqual(evaluate('salsa', 'pasta'), [1, 2, 0, 0, 2]);
  assert.equal(normalize('ÁÜñÑ'), 'auññ');
  assert.equal(normalize('N\u0303'), 'ñ');
});

test('Vault: escribir, errores, ganar y perder', () => {
  const dict = new Set(['salto', 'pecho', 'nieve', 'pasta', 'burro', 'perro', 'queso']);
  const write = (g, w) => { [...w].forEach(l => g.type(l)); return g.submit(); };
  const g = new VaultGame('guapo', dict);
  assert.ok(!write(g, 'sa')); assert.match(g.error, /Faltan/);
  assert.ok(write(g, 'lto'));
  assert.ok(!write(g, 'zzzzz')); assert.match(g.error, /diccionario/);
  for (let i = 0; i < 5; i++) g.delete();
  assert.deepEqual(g.current, ['', '', '', '', '']);
  assert.ok(!write(g, 'salto')); assert.match(g.error, /ya la has probado/);
  const again = new VaultGame('guapo', dict, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual(again.guesses, ['salto']);
  for (let i = 0; i < 5; i++) again.delete();
  assert.ok(write(again, 'guapo')); assert.ok(again.solved); assert.equal(again.attempts, 2); assert.equal(again.grid, '01002/22222');
  const lost = new VaultGame('guapo', dict);
  for (const w of ['salto', 'pecho', 'nieve', 'pasta', 'burro', 'perro']) assert.ok(write(lost, w));
  assert.ok(lost.finished && !lost.solved); assert.equal(lost.attempts, 0);
});

const SEXTET = '020400400003230504504031300005005010', SOLVED = '123456456123231564564231312645645312';

test('Sextet: códigos válidos, solución única y choques', () => {
  const p = Sudoku.fromCode(SEXTET, 6);
  assert.equal(p.solution.join(''), SOLVED);
  for (const bad of [null, '', '1'.repeat(36), '0'.repeat(36), SEXTET.replace('5', '7'), SEXTET + '0']) assert.equal(Sudoku.fromCode(bad, 6), null);
  assert.deepEqual([...Sudoku.conflicts(6, [1, 0, 0, 1, ...Array(32).fill(0)])], [0, 3]);
  assert.deepEqual([...Sudoku.conflicts(6, [1, 0, 0, 0, 0, 0, 0, 1, ...Array(28).fill(0)])].sort(), [0, 7]); // mismo bloque
});

test('Sextet: cifras, notas, deshacer, guardar y resolver', () => {
  const p = Sudoku.fromCode(SEXTET, 6), g = new Sudoku.SudokuGame(p);
  g.select(1); g.enter(5); assert.equal(g.values[1], 2); // las de partida no se tocan
  g.select(2); g.notesMode = true; g.enter(1); g.enter(3); assert.equal(g.notes[2], 0b101);
  g.notesMode = false; g.select(0); g.enter(1);
  assert.equal(g.notes[2], 0b100); // poner el 1 borra esa nota en las casillas que lo ven
  g.undo(); assert.equal(g.values[0], 0); assert.equal(g.notes[2], 0b101); assert.equal(g.undos, 1);
  g.enter(1); g.enter(1); assert.equal(g.values[0], 0);
  const again = new Sudoku.SudokuGame(p, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.values, again.notes, again.undos], [g.values, g.notes, 1]);
  assert.deepEqual(new Sudoku.SudokuGame(p, { ...g.snapshot(), values: Array(36).fill(1) }).values, p.givens);
  again.reset(); assert.deepEqual(again.values, p.givens); again.undo(); assert.equal(again.notes[2], 0b100);
  p.solution.forEach((d, i) => { if (!again.isGiven(i)) { again.select(i); again.enter(d); } });
  assert.ok(again.solved);
});

test('Sextet: las pistas corrigen y apuntan, pero nunca escriben la buena', () => {
  const p = Sudoku.fromCode(SEXTET, 6), g = new Sudoku.SudokuGame(p);
  g.select(0); g.enter(6); g.hint();
  assert.equal(g.values[0], 0); assert.match(g.message, /no va aquí/);
  for (let i = 0; i < 40; i++) {
    g.hint(); assert.ok(g.message);
    assert.deepEqual(g.values, p.givens);
    if (g.notes[g.selected]) assert.ok(g.notes[g.selected] >> (p.solution[g.selected] - 1) & 1);
  }
  assert.equal(g.hints, 41);
});

test('código de invitación: suelto, enlace o mensaje entero', () => {
  assert.equal(parseCode('  AB12cd34 '), 'ab12cd34');
  assert.equal(parseCode('https://fingames.app/i/abc123?x=1'), 'abc123');
  assert.equal(parseCode('Únete a mi grupo «Familia 2» en fingames\n3. Pega este código: 7F3K9Q2A'), '7f3k9q2a');
  for (const bad of ['', 'abc', 'hola a todos', 'ab-12']) assert.equal(parseCode(bad), null);
});

test('chat: mezclar páginas y reacciones', () => {
  const m = id => ({ id, reactions: [] });
  // El 4 se ha borrado: está dentro del tramo nuevo y no viene. El 1, más antiguo, se conserva.
  assert.deepEqual(mergeMessages([m(5), m(4), m(3), m(1)], [m(6), m(5), m(3)], 3).map(x => x.id), [6, 5, 3, 1]);
  assert.deepEqual(mergeMessages([m(5)], []), []);
  const once = react(m(1), '🔥');
  assert.deepEqual(once.reactions, [{ emoji: '🔥', count: 1, mine: true }]);
  assert.deepEqual(react(once, '🔥').reactions, []);
  assert.deepEqual(react({ id: 1, reactions: [{ emoji: '👑', count: 2, mine: false }] }, '👑').reactions, [{ emoji: '👑', count: 3, mine: true }]);
});

test('calendario y medallas', () => {
  const w = weeks(26); // 26 de diciembre de 2026: sábado
  assert.deepEqual(w[0], [null, 1, 2, 3, 4, 5, 6]);
  assert.equal(w.at(-1).at(-1), 26); assert.equal(w.at(-1).length, 6);
  assert.equal(weeks(400).flat().filter(Boolean).length, 140);
  assert.deepEqual(playedDays([{ number: 1, solved: true }, { number: 1, solved: false }]), { 1: { plays: 2, solved: 1 } });
  assert.equal(nextGoal(7), 14); assert.equal(nextGoal(365), 400);
  assert.deepEqual(medalCounts([{ kind: 'weekly_winner' }, { kind: 'weekly_winner' }, { kind: 'streak_7' }], 14, 10), { weekly_winner: 2, streak_7: 1, streak_14: 1, days_10: 1 });
});

const MOUNTAIN = ['.....#......', '....###.....', '...#####....', '...##.##..#.', '..##...####.', '..#.....###.', '.##......###', '.#........##', '##.........#', '############', '############', '............'];
const HOUSE = ['..##..', '.####.', '######', '#....#', '#.##.#', '#.##.#'];
const mosaic = (rows = HOUSE, saved) => new Mosaic.MosaicGame(Mosaic.fromDrawing({ name: 'Casa', rows }, rows.length), saved);
const tap = (g, i, tool = Mosaic.FILLED) => { g.tool = tool; g.begin(i); g.end(); };

test('Mosaic: números y deducción de líneas', () => {
  assert.deepEqual(Mosaic.clues([true, true, false, true]), [2, 1]);
  assert.deepEqual(Mosaic.clues([false, false]), []);
  const _ = null;
  assert.deepEqual(Mosaic.solveLine([_, _, _, _, _], [4]), [_, true, true, true, _]);
  assert.deepEqual(Mosaic.solveLine([_, _, _], []), [false, false, false]);
  assert.equal(Mosaic.solveLine([_, false, _], [2]), null);
  // Contra fuerza bruta: lo que tienen en común todas las colocaciones posibles.
  const all = Array.from({ length: 128 }, (_, m) => Array.from({ length: 7 }, (_, i) => !!(m >> i & 1)));
  const random = new SeededRandom(5), pick = k => Number(random.next() % BigInt(k));
  for (let t = 0; t < 1500; t++) {
    const target = all[pick(128)], noise = all[pick(128)], line = target.map(v => [null, null, v][pick(3)]);
    if (t % 5 === 0) line[pick(7)] = noise[0];
    const fits = all.filter(o => Mosaic.clues(o).join() === Mosaic.clues(target).join() && o.every((v, i) => line[i] === null || line[i] === v));
    assert.deepEqual(Mosaic.solveLine(line, Mosaic.clues(target)), fits.length ? line.map((_, i) => (fits.every(f => f[i] === fits[0][i]) ? fits[0][i] : null)) : null);
  }
});

test('Mosaic: tamaño por día y dibujos válidos', () => {
  assert.deepEqual([1, 6, 7, 12, 27].map(Mosaic.sizeFor), [8, 12, 6, 12, 12]);
  assert.equal(Mosaic.fromDrawing({ name: 'Montaña', rows: MOUNTAIN }, 12).size, 12);
  assert.equal(Mosaic.fromDrawing({ name: 'x', rows: ['#.....', '.#....', '......', '......', '......', '......'] }, 6), null, 'varias soluciones');
  assert.equal(Mosaic.fromDrawing({ name: 'x', rows: HOUSE }, 8), null);
  assert.equal(Mosaic.fromDrawing(null, 6), null);
});

test('Mosaic: trazos, fallos y vidas', () => {
  const g = mosaic();
  tap(g, 2); assert.equal(g.marks[2], Mosaic.FILLED);
  tap(g, 2); assert.equal(g.marks[2], Mosaic.EMPTY);
  tap(g, 2); tap(g, 3);
  assert.deepEqual(g.marks.slice(0, 6), [2, 2, 1, 1, 2, 2], 'la fila acertada se llena de X');
  // Un fallo corta el trazo y no se deshace.
  g.tool = Mosaic.FILLED; g.begin(18); g.drag(19); g.drag(20); g.end();
  assert.deepEqual([g.mistakes, g.lives, g.marks[19], g.marks[20]], [1, 2, Mosaic.WRONG, Mosaic.EMPTY]);
  g.undo(); assert.deepEqual([g.marks[18], g.marks[19], g.mistakes, g.undos], [Mosaic.EMPTY, Mosaic.WRONG, 1, 1]);
  tap(g, 19); assert.equal(g.mistakes, 1, 'una casilla fallada ya no responde');
  // Arrastrar X no pisa lo pintado.
  g.tool = Mosaic.CROSS; g.begin(20); g.drag(14); g.drag(8); g.end(); tap(g, 8, Mosaic.CROSS);
  g.tool = Mosaic.CROSS; g.begin(26); g.drag(2); g.end(); assert.equal(g.marks[2], Mosaic.FILLED);
  const again = mosaic(HOUSE, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.marks, again.mistakes, again.undos], [g.marks, 1, 1]);
  assert.equal(mosaic(MOUNTAIN, g.snapshot()).mistakes, 0, 'otro dibujo: empieza de cero');
  tap(g, 20, Mosaic.CROSS); tap(g, 20); tap(g, 21);
  assert.ok(g.failed && g.over && !g.solved && !g.canUndo);
});

test('Mosaic: pistas que nunca pintan y tablero resuelto', () => {
  const g = mosaic();
  tap(g, 2, Mosaic.CROSS);
  assert.ok(g.status.includes('impossible') || g.marks[2] === Mosaic.CROSS);
  g.hint(); assert.equal(g.message, 'Esta X sobra: la quito'); assert.equal(g.marks[2], Mosaic.EMPTY);
  for (let k = 0; k < 200 && !g.over; k++) {
    const before = g.marks.filter(m => m === Mosaic.FILLED).length;
    g.hint();
    assert.equal(g.marks.filter(m => m === Mosaic.FILLED).length, before);
    assert.ok(g.hinted.size);
    for (const i of g.hinted) if (g.marks[i] === Mosaic.EMPTY) { assert.ok(g.puzzle.solution[i]); tap(g, i); }
  }
  assert.ok(g.solved); assert.equal(g.mistakes, 0);
});

const ROUTE_28 = '5:18,10,22,8,0,6|9-14'; // el del lunes 28 de diciembre de 2026
const route = (code = ROUTE_28, saved) => new Route.RouteGame(Route.fromCode(code, +code[0]), saved);

test('Route: códigos válidos y solución única', () => {
  assert.deepEqual([28, 29, 31, 33, 34, 35].map(Route.sizeFor), [5, 6, 7, 8, 8, 5]);
  for (const code of [ROUTE_28, '6:29,27,25,13,20,6,15,9,16|14-15', '7:18,11,12,15,44,33,46,14,29,36', '8:22,63,36,29,34,60,25,4,9,7|7-15,31-39,52-60,57-58']) {
    const p = Route.fromCode(code, +code[0]);
    assert.ok(p.isSolution(p.solution), code);
  }
  assert.equal(Route.fromCode(ROUTE_28, 6), null, 'no es del tamaño del día');
  assert.equal(Route.fromCode('5:0,24', 5), null, 'varias soluciones');
  for (const bad of [null, '', '5:18', '5:18,18', '5:18,25', '9:1,2', '5:18,x', '5:18,10|9-15', '5:18,10|9', '5:18,10|24-25']) assert.equal(Route.parse(bad), null, String(bad));
});

test('Route: trazar, saltarse números, volver atrás y deshacer', () => {
  // La solución del ejemplo de la app: una serpiente que baja por columnas.
  const p = Route.parse('4:0,13,6,3|9-10'), g = new Route.RouteGame(p);
  g.begin(5); g.end(); assert.deepEqual([g.path, g.canUndo], [[], false], 'solo se empieza en el 1');
  g.begin(5); g.drag(0); g.drag(12); g.end();
  assert.deepEqual(g.path, [0, 4, 8, 12], 'rellena en línea recta');
  g.drag(13); assert.equal(g.path.length, 4, 'sin trazo no sigue');
  g.begin(13); g.drag(9); g.drag(10); assert.equal(g.path.at(-1), 9, 'no cruza el muro');
  g.drag(13); assert.equal(g.path.at(-1), 13, 'volver a la anterior quita el paso');
  g.drag(14); g.drag(10); g.drag(6); g.drag(2); g.drag(3); g.end();
  assert.deepEqual([g.path.at(-1), g.blocked, g.warning], [2, 4, 'El 4 va al final: antes pasa por todas las casillas']);
  g.begin(4); g.end(); assert.deepEqual([g.path, g.warning], [[0, 4], ''], 'tocar el camino lo corta');
  g.begin(5); g.drag(6); g.end(); assert.equal(g.warning, 'Antes del 3 te toca el 2');
  const again = new Route.RouteGame(p, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.path, again.undoStack.length], [[0, 4, 5], g.undoStack.length]);
  g.undo(); assert.deepEqual([g.path, g.undos], [[0, 4], 1]);
  g.clear(); assert.deepEqual([g.path, g.undos], [[], 1]);
  g.undo(); assert.deepEqual(g.path, [0, 4]);
  assert.deepEqual(new Route.RouteGame(p, { code: p.code, path: [0, 5] }).path, [], 'una partida imposible no se recupera');
  assert.deepEqual(route(ROUTE_28, g.snapshot()).path, [], 'otro tablero: empieza de cero');
});

test('Route: pistas que nunca alargan el camino y tablero resuelto', () => {
  const g = route(), { solution, neighbors } = g.puzzle;
  g.hint(); assert.match(g.message, /empieza en el 1/); assert.equal(g.path.length, 0);
  g.begin(solution[0]); g.end();
  let crossed = 0;
  while (!g.solved) {
    const next = solution[g.path.length], before = g.path;
    g.hint(); assert.equal(g.path, before); assert.ok(!g.excluded.has(next)); crossed += g.excluded.size;
    const wrong = [...g.excluded].find(c => !g.puzzle.numbers[c]);
    if (wrong !== undefined) {
      g.begin(wrong); g.end(); assert.equal(g.path.at(-1), wrong);
      g.hint(); assert.match(g.message, /recorto/); assert.deepEqual(g.path, before);
    }
    assert.ok(neighbors[g.head].includes(next));
    g.begin(next); g.end();
  }
  assert.ok(crossed > 0); assert.ok(!g.canUndo);
});

const ATOLL_29 = '6:...........62...1....5.........1....'; // el del martes 29 de diciembre de 2026
const EXAMPLE = '4:.3.1........2..2'; // el del tutorial de la app
const atoll = (code = EXAMPLE, saved) => new Atoll.AtollGame(Atoll.fromCode(code, +code[0]), saved);
const paint = (g, tool, ...cells) => { g.tool = tool; g.begin(cells[0]); cells.slice(1).forEach(c => g.drag(c)); g.end(); };

test('Atoll: códigos válidos y solución única', () => {
  assert.deepEqual([28, 29, 31, 33, 34, 35].map(Atoll.sizeFor), [5, 6, 7, 9, 9, 5]);
  assert.equal(Atoll.fromCode(EXAMPLE, 4).solution.map(l => (l ? '#' : '~')).join(''), '##~#~#~~~~~###~#');
  for (const code of [ATOLL_29, '7:2........2....1....2..........5...3...1.......1..', '9:.1.2..2.2..........2...3...........1.2.4.1..........1.....4......2......1......2.']) {
    const p = Atoll.fromCode(code, +code[0]);
    assert.ok(p.isSolved(p.solution), code);
  }
  assert.equal(Atoll.fromCode(ATOLL_29, 5), null, 'no es del tamaño del día');
  assert.equal(Atoll.fromCode('4:2..............2', 4), null, 'varias soluciones o ninguna');
  for (const bad of [null, '', '4:....', '4:0...............', '4:1...............', '3:1.1......']) assert.equal(Atoll.parse(bad), null, String(bad));
});

test('Atoll: trazos, deshacer y guardar', () => {
  const g = atoll();
  paint(g, Atoll.SEA, 1); assert.ok(!g.canUndo, 'los números no se tocan');
  paint(g, Atoll.SEA, 2, 1, 6, 7); assert.deepEqual([g.seaPainted, g.marks[1]], [3, Atoll.LAND]);
  paint(g, Atoll.LAND, 5, 6); assert.equal(g.marks[6], Atoll.SEA, 'arrastrar no pisa la otra herramienta');
  paint(g, Atoll.SEA, 2, 5, 6); assert.deepEqual([g.marks[2], g.marks[5], g.marks[6]], [Atoll.EMPTY, Atoll.LAND, Atoll.EMPTY], 'borrar solo borra lo suyo');
  g.undo(); assert.deepEqual([g.seaPainted, g.undos], [3, 1]);
  const again = atoll(EXAMPLE, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.marks, again.undos, again.undoStack.length], [g.marks, 1, 2]);
  assert.equal(atoll(ATOLL_29, g.snapshot()).seaPainted, 0, 'otro tablero: empieza de cero');
  assert.deepEqual([...g.islands], [3], 'el 1 rodeado de mar ya es arena');
});

test('Atoll: avisos de lo que rompe las reglas', () => {
  const why = (sea, land = []) => { const g = atoll(); if (sea.length) paint(g, Atoll.SEA, ...sea); if (land.length) paint(g, Atoll.LAND, ...land); return g.conflicts; };
  assert.equal(why([]).message, '');
  assert.deepEqual([why([4, 5, 8, 9]).message, [...why([4, 5, 8, 9]).cells].sort()], ['No puede haber un bloque de mar de 2×2', [4, 5, 8, 9]]);
  assert.equal(why([], [2]).message, 'Cada isla lleva un solo número');
  assert.equal(why([], [0, 4, 5]).message, 'La isla del 3 tiene demasiadas casillas');
  assert.equal(why([0, 2, 5]).message, 'La isla del 3 no puede llegar a 3');
  assert.equal(why([6, 9, 11, 14], [10]).message, 'Hay tierra que no llega a ningún número');
  assert.equal(why([0, 2], [4, 5]).message, 'El mar tiene que quedar unido');
  assert.equal(why([2], [6, 7]).message, 'La isla del 1 tiene demasiadas casillas');
});

test('Atoll: las pistas llegan al final y nunca estropean nada', () => {
  for (const code of [EXAMPLE, ATOLL_29]) {
    const g = atoll(code), { solution, clues } = g.puzzle, wrong = solution.findIndex((l, i) => l && !clues[i]);
    paint(g, Atoll.SEA, wrong); g.hint();
    assert.deepEqual([g.message, g.marks[wrong], g.hinted], ['Esta casilla está mal: la dejo vacía', Atoll.EMPTY, wrong]);
    for (let k = 0; k < 90 && !g.solved; k++) { g.hint(); assert.ok(g.marks.every((m, i) => m === Atoll.EMPTY || (m === Atoll.LAND) === solution[i])); assert.equal(g.conflicts.message, ''); }
    assert.ok(g.solved); assert.ok(!g.marks.includes(Atoll.EMPTY));
  }
  const g = atoll(); paint(g, Atoll.SEA, ...[2, 4, 6, 7, 8, 9, 10, 14]);
  assert.ok(g.solved, 'no hace falta marcar la tierra');
});

const PLOTS_30 = '6:....4..4.......8...4..8.4......22...'; // el del miércoles 30 de diciembre de 2026
const FIELD = '4:4...2.6.4.......'; // el del tutorial de la app
const plots = (code = FIELD, saved) => new Plots.PlotsGame(Plots.fromCode(code, +code[0]), saved);

test('Plots: códigos válidos y solución única', () => {
  assert.deepEqual([28, 29, 30, 31, 32, 33, 34].map(Plots.sizeFor), [5, 6, 6, 7, 7, 8, 8]);
  const p = Plots.fromCode(FIELD, 4);
  assert.deepEqual(p.solution.map(String).sort(), ['0,0,0,3', '1,0,1,1', '1,2,3,3', '2,0,3,1']);
  assert.deepEqual(p.shapes, { 0: 'wide', 4: 'wide', 6: 'tall', 8: 'square' });
  for (const code of [PLOTS_30, '5:.4..2...........65.6....2', '7:.....2....c.2.........8...4.............c25....2.', '8:..c4..4.....................8.6.2..8........3....3...3..3...2.6.']) {
    const q = Plots.fromCode(code, +code[0]);
    assert.ok(q.isSolution(q.solution), code);
  }
  assert.equal(Plots.fromCode(PLOTS_30, 5), null, 'no es del tamaño del día');
  assert.equal(Plots.fromCode('4:8..............8', 4), null, 'varias soluciones');
  for (const bad of [null, '', '4:4...', '4:0...............', '4:4...............', '3:9........', '4:G...............']) assert.equal(Plots.parse(bad), null, String(bad));
});

test('Plots: marcar, pisar, borrar, deshacer y guardar', () => {
  const g = plots();
  g.draw(3, 0); assert.deepEqual(g.plots, [[0, 0, 0, 3]], 'en cualquier dirección');
  g.draw(3, 0); assert.equal(g.undoStack.length, 1, 'repetir no cuenta');
  g.draw(15, 15); assert.equal(g.undoStack.length, 1, 'tocar fuera de una parcela no hace nada');
  g.draw(4, 5); g.draw(1, 9); assert.deepEqual(g.plots, [[0, 1, 2, 1]], 'quita las que pisa');
  g.draw(5, 5); assert.deepEqual(g.plots, []);
  g.undo(); g.undo(); assert.deepEqual([g.plots, g.undos, g.covered], [[[0, 0, 0, 3], [1, 0, 1, 1]], 2, 6]);
  const again = plots(FIELD, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.plots, again.undos, again.undoStack.length], [g.plots, 2, 2]);
  assert.deepEqual(plots(PLOTS_30, g.snapshot()).plots, [], 'otro tablero: empieza de cero');
  assert.deepEqual(plots(FIELD, { code: FIELD, plots: [[0, 0, 0, 9]] }).plots, [], 'una parcela fuera del tablero no vale');
});

test('Plots: parcelas que no cuadran', () => {
  const wrong = (a, b) => { const g = plots(); g.draw(a, b); return g.wrong.length === 1; };
  assert.ok(!wrong(0, 3)); assert.ok(!wrong(12, 13), 'sin número todavía no está mal');
  assert.ok(wrong(0, 4), 'dos números'); assert.ok(wrong(4, 9), 'dos números'); assert.ok(wrong(0, 2), 'tamaño');
  assert.ok(wrong(8, 11), 'tamaño bueno, forma mala');
});

test('Plots: las pistas arreglan lo que está mal y llegan al final', () => {
  const g = plots(); g.draw(4, 9); g.hint();
  assert.equal(g.hints, 1); assert.deepEqual(g.wrong, []); assert.equal(g.plots.length, 1);
  for (const code of [FIELD, PLOTS_30]) {
    const k = plots(code), total = k.puzzle.solution.length;
    for (let i = 0; i < total; i++) { assert.ok(!k.solved); k.hint(); }
    assert.ok(k.solved); assert.equal(k.hints, total);
    k.hint(); k.undo(); k.draw(0, 0); assert.ok(k.solved && k.hints === total, 'resuelto, ya no cambia');
  }
});

const BEADS = '4x4:CASAASEMLAPAUNOT|0-1-2-3,7-6-5-4,8-12-13-9,10-11-15-14'; // el del tutorial de la app: CASA, MESA, LUNA y PATO
const twine = (code = BEADS, saved) => new Twine.TwineGame(Twine.parse(code), saved);
const trace = (g, ...cells) => { g.begin(cells[0]); cells.slice(1).forEach(c => g.extend(c)); g.end(); };

test('Twine: códigos y tamaños', () => {
  assert.deepEqual([28, 29, 30, 31, 32, 33, 34].map(n => Twine.dimensionsFor(n).join('x')), ['4x4', '5x4', '5x4', '5x5', '5x5', '6x5', '6x5']);
  const p = Twine.fromCode(BEADS, [4, 4]);
  assert.deepEqual(p.paths.map(q => p.word(q)), ['CASA', 'MESA', 'LUNA', 'PATO']);
  assert.ok(Twine.fromCode('5x5:PENCLATTNIAQEICEUELONSEÑO|0-5-6-1-2-7-12,3-4-9-8-13-14-19,10-11-16-17-18,15-20-21-22-23-24', [5, 5]), 'con Ñ');
  assert.equal(Twine.fromCode(BEADS, [5, 4]), null, 'no es del tamaño del día');
  for (const bad of [null, '', BEADS.toLowerCase(), BEADS.replace('10-11', '10-9'), BEADS.replace('0-1-2-3,', ''), BEADS.replace('0-1-2-3', '0-2-1-3'), BEADS.replace('CASA', 'CAS')]) assert.equal(Twine.parse(bad), null, String(bad));
});

test('Twine: trazar, volver atrás, soltar, deshacer y guardar', () => {
  const g = twine();
  g.begin(0); [1, 5, 1, 2, 11, 3].forEach(c => g.extend(c)); assert.deepEqual(g.trace, [0, 1, 2, 3], 'vuelve atrás y no salta');
  g.end(); assert.deepEqual([g.found, g.trace], [[[0, 1, 2, 3]], []]);
  trace(g, 6, 5, 4); assert.equal(g.found.length, 1, 'no es una palabra escondida');
  g.begin(7); g.extend(3); assert.deepEqual(g.trace, [7], 'no pisa una palabra enhebrada'); g.cancel();
  g.begin(3); g.extend(7); assert.deepEqual(g.trace, [3], 'ni sale de ella'); g.cancel();
  trace(g, 0, 4); assert.equal(g.found.length, 0, 'soltarla: un toque, aunque el dedo se mueva');
  g.undo(); assert.deepEqual([g.found.length, g.undos], [1, 1]);
  trace(g, 7, 6, 5, 4);
  const again = twine(BEADS, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.found, again.undos, again.undoStack.length], [g.found, 1, 2]);
  assert.equal(twine(BEADS, { code: BEADS, found: [[0, 1, 5]] }).found.length, 0);
  trace(g, 8, 12, 13, 9); trace(g, 10, 11, 15, 14); assert.ok(g.solved);
  g.undo(); assert.ok(g.solved, 'resuelto, ya no cambia');
});

test('Twine: solo vale el camino de la solución', () => {
  const g = twine(); trace(g, 0, 4, 5, 1); assert.equal(g.found.length, 0, 'CASA o parecida por otro camino');
});

test('Twine: las pistas destapan primero los comienzos y luego la letra siguiente', () => {
  const g = twine(); trace(g, 0, 1, 2, 3);
  for (let i = 0; i < 4; i++) g.hint();
  assert.deepEqual([[...g.hinted], g.hints], [[7, 8, 10, 6], 4]);
  while (g.canHint) g.hint();
  assert.equal(g.hinted.size, 12); g.hint(); assert.equal(g.hints, 12); assert.equal(g.found.length, 1, 'no enhebra nada');
});

const MELD_32 = '5:0,0,16,16,0,0,4,4,4,4,0,0,4,2,2,0,0,2,1,1,0,0,2,1,1'; // el del viernes 1 de enero de 2027
const DROPS = '3:2,2,4,0,0,8,0,0,0'; // el del tutorial de la app
const meld = (code = DROPS, saved) => new Meld.MeldGame(Meld.parse(code), saved);

test('Meld: códigos, tamaños y solución', () => {
  assert.deepEqual([28, 29, 30, 31, 32, 33, 34].map(Meld.sizeFor), [4, 5, 5, 5, 5, 6, 6]);
  assert.equal(Meld.fromCode(MELD_32, 5).total, 64);
  assert.equal(Meld.fromCode(MELD_32, 4), null, 'no es del tamaño del día');
  assert.equal(Meld.fromCode('3:2,0,2,0,0,0,0,0,0', 3), null, 'sin solución');
  for (const bad of [null, '', '3:2,2', '3:2,0,0,0,0,0,0,0,0', '3:2,2,x,0,0,0,0,0,0', '9:1,1', '3:2,2,4,0,,8,0,0,0']) assert.equal(Meld.parse(bad), null, String(bad));
});

test('Meld: fundir, tocar, deshacer y guardar', () => {
  const g = meld();
  for (const [a, b] of [[1, 2], [0, 0], [0, 3], [3, 0], [0, 8]]) assert.ok(!g.merge(a, b), `${a}→${b}`);
  assert.ok(!g.canUndo);
  g.tap(0); assert.equal(g.selected, 0); g.tap(0); assert.equal(g.selected, -1);
  g.tap(0); g.tap(2); assert.equal(g.selected, 2, 'no es igual: pasa a ser la elegida'); g.tap(4); assert.equal(g.selected, -1, 'vacía');
  g.tap(0); g.tap(1); assert.deepEqual([g.values.slice(0, 3), g.lastMerge, g.left], [[0, 4, 4], 1, 3]);
  g.undo(); assert.deepEqual([g.values, g.undos, g.lastMerge], [g.puzzle.values, 1, -1]);
  g.merge(0, 1); g.merge(1, 2);
  const again = meld(DROPS, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.values, again.undos, again.undoStack.length], [g.values, 1, 2]);
  assert.equal(meld(DROPS, { code: DROPS, values: [0, 0, 0, 0, 0, 0, 0, 0, 2] }).left, 4, 'no conserva la suma');
  g.merge(2, 5); assert.ok(g.solved); assert.equal(g.values[5], 16);
  g.undo(); assert.ok(g.solved, 'resuelto, ya no cambia');
});

test('Meld: sin salida, la pista vuelve al último punto bueno', () => {
  const g = meld(); g.merge(1, 0); assert.ok(g.stuck);
  g.hint(); assert.deepEqual([g.values, g.hints, g.undos, g.stuck], [g.puzzle.values, 1, 0, false]);
  for (const code of [DROPS, MELD_32]) {
    const k = meld(code), total = k.left - 1;
    for (let i = 0; i < total; i++) { assert.ok(!k.solved); k.hint(); }
    assert.ok(k.solved); assert.equal(k.hints, total);
  }
});

const DUO_35 = '6:..LL............S..S.....S......L..L|LSLLSSLLSSLSSLSLSLSSLSLLLSSLLSSLLSSL'; // el del lunes 4 de enero de 2027
const SKY = '4:S..S..S..S..L..S|SLLSLSSLSSLLLLSS'; // el del tutorial de la app
const duo = (code = SKY, saved) => new Duo.DuoGame(Duo.parse(code), saved);

test('Duo: códigos y tamaños', () => {
  assert.deepEqual([28, 29, 30, 31, 32, 33, 34].map(Duo.sizeFor), [6, 6, 6, 8, 8, 8, 8]);
  assert.equal(Duo.fromCode(DUO_35, 6).size, 6);
  assert.equal(Duo.fromCode(DUO_35, 8), null, 'no es del tamaño del día');
  for (const bad of [null, '', SKY.slice(0, -1), SKY.replace('4:S', '4:L'), SKY.replace('|SL', '|LS'), SKY.replace('4:', '5:'), SKY.replace('|', '')]) assert.equal(Duo.parse(bad), null, String(bad));
});

test('Duo: tocar, avisos, deshacer y guardar', () => {
  const g = duo();
  g.tap(0); assert.ok(!g.canUndo, 'las del principio no se tocan');
  g.tap(1); assert.equal(g.cells[1], Duo.SUN); assert.deepEqual([...g.conflicts].sort(), [0, 1, 3], 'sobran soles');
  g.tap(2); assert.deepEqual([...g.conflicts].filter(i => i < 4).sort(), [0, 1, 2, 3], 'tres seguidos');
  g.tap(2); g.tap(1); assert.deepEqual([g.cells[1], g.cells[2], g.conflicts.size], [Duo.MOON, Duo.MOON, 0]);
  g.tap(1); assert.equal(g.cells[1], Duo.EMPTY);
  g.undo(); assert.deepEqual([g.cells[1], g.undos], [Duo.MOON, 1]);
  const again = duo(SKY, JSON.parse(JSON.stringify(g.snapshot())));
  assert.deepEqual([again.cells, again.undos, again.undoStack.length], [g.cells, 1, 4]);
  assert.deepEqual(duo(SKY, { code: SKY, cells: Array(16).fill(1) }).cells, duo().cells, 'cambia las del principio: empieza de cero');
});

test('Duo: la pista vacía lo que está mal y luego completa', () => {
  const g = duo(); g.tap(1); g.hint(); assert.deepEqual([g.cells[1], g.hints], [Duo.EMPTY, 1]);
  for (const code of [SKY, DUO_35]) {
    const k = duo(code), total = k.cells.filter(v => !v).length;
    for (let i = 0; i < total; i++) { assert.ok(!k.solved); k.hint(); assert.equal(k.conflicts.size, 0); }
    assert.ok(k.solved); assert.equal(k.hints, total);
    k.hint(); k.undo(); k.tap(1); assert.ok(k.solved && k.hints === total, 'resuelto, ya no cambia');
  }
});
