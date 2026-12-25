// node --test tests/juegos.test.mjs   (sin dependencias)
import test from 'node:test';
import assert from 'node:assert/strict';
import { SeededRandom, generate, solutions, evidence, fromCalendar, RegalGame, EMPTY, CROSS, CROWN } from '../jugar/regal.js';
import { VaultGame, evaluate, normalize } from '../jugar/vault.js';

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
