// FinGames en la web: los juegos del día, con la misma cuenta, resultados y rankings que las apps.
import * as api from './api.js';
import * as Regal from './regal.js';
import * as Vault from './vault.js';
import * as Sudoku from './sudoku.js';
import { sudokuView } from './sudoku-vista.js';
import * as Mosaic from './mosaic.js';
import { mosaicView, picture } from './mosaic-vista.js';
import * as Route from './route.js';
import { routeView, routeIcon, solvedPicture } from './route-vista.js';
import * as Atoll from './atoll.js';
import { atollView, atollIcon, archipelago } from './atoll-vista.js';
import * as Plots from './plots.js';
import { plotsView, plotsIcon, garden } from './plots-vista.js';
import * as Twine from './twine.js';
import { twineView, twineIcon, woven } from './twine-vista.js';
import * as Meld from './meld.js';
import { meldView, meldIcon, drops } from './meld-vista.js';
import * as Duo from './duo.js';
import { duoView, duoIcon, sky } from './duo-vista.js';
import { h, svg, button, clock, tip, glyph, avatar, share, COLORS } from './ui.js';
import { groupsScreen, groupScreen, chatScreen, myGroups } from './grupos.js';
import { settingsScreen, medalsScreen, aboutScreen } from './ajustes.js';

const root = document.getElementById('app');
const sizeNote = (r, rows, columns = rows) => ` · ${rows}×${columns}${isClean(r) ? ' · sin ayudas ✦' : r.hints ? ` · ${r.hints} ${r.hints === 1 ? 'pista' : 'pistas'}` : ''}`;
// En el orden en que se desbloquean en las apps. `columns`: lo que lee de daily_calendar; `puzzle` devuelve null si ese día no hay.
const GAMES = {
  regal: {
    name: 'Regal', emoji: '👑', columns: 'regal_seed,regal_size',
    puzzle: day => Regal.fromCalendar(day.regal_seed, day.regal_size),
    play: (puzzle, saved, ctx) => { const game = new Regal.RegalGame(puzzle, saved); return [game, regalView(game, ctx)]; },
    detail: 'Una corona por fila, columna y color',
    how: ['Pon una corona en cada fila, en cada columna y en cada color.',
      'Dos coronas nunca se tocan, ni siquiera en diagonal.',
      'Pulsa una vez para marcar una X y dos veces para poner la corona. Arrastra para marcar varias X seguidas.',
      'Cada tablero tiene una única solución y se llega solo con lógica. Cada pista suma 10 segundos en el ranking.'],
  },
  vault: {
    name: 'Vault', emoji: '🔐', columns: 'vault_word', dictionary: true,
    puzzle: day => (Vault.isWellFormed(day.vault_word) ? day.vault_word : null),
    play: (puzzle, saved, ctx) => { const game = new Vault.VaultGame(puzzle, dictionary, saved); return [game, vaultView(game, ctx)]; },
    detail: 'Abre la caja con la palabra de 5 letras',
    how: ['Adivina la palabra de 5 letras en 6 intentos.',
      'Lila: la letra está en su sitio. Rosa: está en la palabra, pero en otro sitio. Gris: no está.',
      'Las tildes no cuentan y la Ñ es una letra más. Puedes escribir con el teclado del ordenador.',
      'La palabra es la misma para todo el mundo y cambia cada día a medianoche.'],
  },
  sextet: {
    name: 'Sextet', emoji: '🔢', columns: 'sextet_code',
    puzzle: day => Sudoku.fromCode(day.sextet_code, 6),
    play: (puzzle, saved, ctx) => { const game = new Sudoku.SudokuGame(puzzle, saved); return [game, sudokuView(game, ctx)]; },
    detail: 'Del 1 al 6 sin repetir, en un tablero mini',
    how: ['Pon del 1 al 6 en cada fila, en cada columna y en cada bloque, sin repetir.',
      'Elige una casilla y luego una cifra. Si repites una cifra, se marca en rojo.',
      '¿Dudas? Activa Notas y apunta en pequeño las cifras posibles. Se borran solas al poner la buena.',
      'Con el teclado del ordenador: flechas para moverte, del 1 al 6 para poner la cifra y N para las notas.',
      'Cada tablero tiene una única solución y se llega solo con lógica. Cada pista suma 15 segundos en el ranking.'],
  },
  mosaic: {
    name: 'Mosaic', emoji: '🧩', columns: 'mosaic_drawings(name,rows)', lost: 'Sin vidas',
    puzzle: (day, number) => Mosaic.fromDrawing(day.mosaic_drawings, Mosaic.sizeFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Mosaic.MosaicGame(puzzle, saved); return [game, mosaicView(game, ctx)]; },
    detail: 'Pinta lo que dicen los números y descubre el dibujo',
    title: r => (r.solved ? `¡Resuelto en ${clock(r.seconds)}!` : 'Se acabaron las vidas'),
    note: r => (!r.solved ? ' · mañana, otro dibujo' : isClean(r) ? ' · sin ayudas ✦' : r.mistakes ? ` · ${r.mistakes} de ${Mosaic.MAX_MISTAKES} errores` : ''),
    reveal: puzzle => [picture(puzzle), `Hoy tocaba: ${puzzle.name}`],
    how: ['Los números dicen cuántas casillas seguidas hay que pintar en esa fila o columna, en ese orden: con 3 1 van tres seguidas, un hueco y otra suelta.',
      'Busca lo que es seguro: un bloque de 4 en 5 casillas siempre ocupa las 3 del centro.',
      'Marca con X las casillas que seguro van vacías. Arrastra para pintar o marcar varias.',
      'Cuando aciertas todas las casillas de una línea, sus números se marcan y el resto se llena de X solo.',
      'Pintar una casilla que va en blanco es un error. Tienes 3 vidas al día: si las gastas, ese dibujo se queda sin resolver.',
      'Con el teclado del ordenador: flechas para moverte, espacio para marcar y X para cambiar de herramienta.',
      'Hay una única solución y se llega solo con lógica. Cada pista suma 10 segundos en el ranking.'],
  },
  route: {
    name: 'Route', emoji: '🧭', columns: 'route_code',
    puzzle: (day, number) => Route.fromCode(day.route_code, Route.sizeFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Route.RouteGame(puzzle, saved); return [game, routeView(game, ctx)]; },
    detail: 'Une los números con un camino que lo llene todo',
    title: r => `¡Resuelto en ${clock(r.seconds)}!`,
    note: r => sizeNote(r, Route.sizeFor(r.number)),
    reveal: puzzle => [solvedPicture(puzzle), ''],
    how: ['Empieza en el 1. Arrastra de casilla en casilla, en horizontal o vertical. Los muros no se pueden cruzar.',
      'Pasa por los números en orden: 1, 2, 3… No puedes saltarte ninguno.',
      '¿Te has equivocado? Vuelve atrás por el camino o toca una casilla suya para cortarlo ahí.',
      'Termina en el último número después de haber pasado por todas las casillas.',
      'Con el teclado del ordenador: las flechas alargan el camino, o lo recortan si vuelves atrás.',
      'No hay vidas ni errores: el camino solo deja dar pasos válidos. Cada tablero tiene una única solución y se llega con lógica. Cada pista suma 15 segundos en el ranking.'],
  },
  atoll: {
    name: 'Atoll', emoji: '🏝️', columns: 'atoll_code',
    puzzle: (day, number) => Atoll.fromCode(day.atoll_code, Atoll.sizeFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Atoll.AtollGame(puzzle, saved); return [game, atollView(game, ctx)]; },
    detail: 'Pinta el mar y deja islas del tamaño de cada número',
    title: r => `¡Resuelto en ${clock(r.seconds)}!`,
    note: r => sizeNote(r, Atoll.sizeFor(r.number)),
    reveal: puzzle => [archipelago(puzzle), ''],
    how: ['Cada número es una isla con ese número de casillas. Todo lo que no es isla es mar.',
      'Empieza por lo seguro: un 1 ya es una isla entera, así que lo que lo rodea es mar.',
      'El mar tiene que quedar todo unido y no puede formar bloques de 2×2.',
      'Marca con un punto la tierra que tengas clara. Cuando una isla queda cerrada con su tamaño justo, se vuelve arena.',
      'No hay vidas: si algo rompe las reglas, se marca en rojo. Elige «Mar» o «Tierra» y arrastra para pintar varias casillas.',
      'Con el teclado del ordenador: flechas para moverte, espacio para pintar y X para cambiar de herramienta.',
      'Cada tablero tiene una única solución y se llega con lógica. Cada pista suma 10 segundos en el ranking.'],
  },
  plots: {
    name: 'Plots', emoji: '🌱', columns: 'plots_code',
    puzzle: (day, number) => Plots.fromCode(day.plots_code, Plots.sizeFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Plots.PlotsGame(puzzle, saved); return [game, plotsView(game, ctx)]; },
    detail: 'Reparte el huerto en parcelas del tamaño de cada número',
    title: r => `¡Resuelto en ${clock(r.seconds)}!`,
    note: r => sizeNote(r, Plots.sizeFor(r.number)),
    reveal: puzzle => [garden(puzzle), ''],
    how: ['Arrastra de una casilla a otra para marcar una parcela rectangular.',
      'Cada parcela lleva un solo número, que dice cuántas casillas tiene. La etiqueta dice su forma: cuadrada, apaisada o alargada.',
      'Si no cuadra, se marca en rojo. Tócala para borrarla o usa Deshacer.',
      'Cubre todo el tablero sin huecos y listo.',
      'Con el teclado del ordenador: espacio en una esquina, flechas hasta la contraria y espacio otra vez.',
      'No hay vidas: tómate tu tiempo. Cada tablero tiene una única solución y se llega con lógica. Cada pista suma 20 segundos en el ranking.'],
  },
  twine: {
    name: 'Twine', emoji: '🧵', columns: 'twine_code',
    puzzle: (day, number) => Twine.fromCode(day.twine_code, Twine.dimensionsFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Twine.TwineGame(puzzle, saved); return [game, twineView(game, ctx)]; },
    detail: 'Enhebra las palabras escondidas usando todas las letras',
    title: r => `¡Resuelto en ${clock(r.seconds)}!`,
    note: r => sizeNote(r, ...Twine.dimensionsFor(r.number)),
    reveal: puzzle => [woven(puzzle), ''],
    how: ['Arrastra por letras vecinas (arriba, abajo o a los lados) para formar una palabra.',
      'Si es una de las palabras escondidas, se queda enhebrada con su color.',
      'Arriba ves cuántas palabras faltan y cuántas letras tiene cada una. Toca una palabra para soltarla.',
      'Usa todas las letras, cada una en una sola palabra, y listo.',
      'Con el teclado del ordenador: espacio en la primera letra, flechas por la palabra y espacio al acabar.',
      'No hay vidas: tómate tu tiempo. Las palabras son comunes, en español y sin tildes. La pista marca dónde empieza una palabra y suma 15 segundos en el ranking.'],
  },
  meld: {
    name: 'Meld', emoji: '💧', columns: 'meld_code',
    puzzle: (day, number) => Meld.fromCode(day.meld_code, Meld.sizeFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Meld.MeldGame(puzzle, saved); return [game, meldView(game, ctx)]; },
    detail: 'Funde gotas iguales hasta que solo quede una',
    title: r => `¡Resuelto en ${clock(r.seconds)}!`,
    note: r => sizeNote(r, Meld.sizeFor(r.number)),
    reveal: puzzle => [drops(puzzle), ''],
    how: ['Arrastra una gota sobre una vecina igual (arriba, abajo o a los lados).',
      'Se funden en su suma donde la sueltas. La casilla que dejas queda vacía para siempre.',
      'Piensa el orden: una gota sin pareja al lado se queda atascada.',
      'Deja una sola gota y listo.',
      'Toca una gota y luego su vecina si prefieres no arrastrar. Con el teclado del ordenador: flechas para moverte y espacio para elegirlas.',
      'No hay vidas: si te quedas sin movimientos, deshaz. La pista hace la siguiente fusión buena, o te devuelve al último punto con salida, y suma 30 segundos en el ranking.'],
  },
  duo: {
    name: 'Duo', emoji: '☀️', columns: 'duo_code',
    puzzle: (day, number) => Duo.fromCode(day.duo_code, Duo.sizeFor(number)),
    play: (puzzle, saved, ctx) => { const game = new Duo.DuoGame(puzzle, saved); return [game, duoView(game, ctx)]; },
    detail: 'Soles y lunas a partes iguales, nunca tres seguidos',
    title: r => `¡Resuelto en ${clock(r.seconds)}!`,
    note: r => sizeNote(r, Duo.sizeFor(r.number)),
    reveal: puzzle => [sky(puzzle), ''],
    how: ['Toca una casilla para poner un sol; otra vez, una luna; otra vez, vacía.',
      'Cada fila y columna lleva mitad soles y mitad lunas, y nunca tres iguales seguidos.',
      'Rellena todo el tablero y listo.',
      'Con el teclado del ordenador: flechas para moverte y espacio para cambiar la casilla.',
      'No hay vidas: tómate tu tiempo. Cada tablero tiene una única solución y se llega con lógica. Cada pista suma 10 segundos en el ranking.'],
  },
};

let me = null;          // { id, alias, admin }
let results = [];       // resultados de la cuenta, de todos los juegos
let unsaved = [];       // resultados sin subir que el navegador no ha dejado guardar
let leave = null;       // limpieza de la pantalla actual

// Utilidades ------------------------------------------------------------------

const CROWN = '<path d="M12 33 31 50 50 21 69 50 88 33 79 79H21Z" fill="#F5C23A" stroke="#B9860A" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="21" r="6.5" fill="#F0567F"/>';
const crown = () => svg('0 0 100 100', CROWN, 'crown');
const cross = () => svg('0 0 100 100', '<path d="M12 12 88 88M88 12 12 88" stroke="#6B7080" stroke-width="16" stroke-linecap="round"/>', 'cross');
const icons = {
  regal: () => {
    const colors = ['#D9CCFA', '#FFD3E0', '#FFD3E0', '#C8EEE6', '#C8EEE6', '#FFE9A8', '#C8EEE6', '#D4E4FF', '#FFE9A8'];
    const cells = colors.map((c, i) => `<rect x="${i % 3 * 34}" y="${Math.floor(i / 3) * 34}" width="30" height="30" rx="6" fill="${c}"/>`).join('');
    const crowns = [[34, 0], [68, 34], [0, 68]].map(([x, y]) => `<g transform="translate(${x + 4} ${y + 4}) scale(.22)">${CROWN}</g>`).join('');
    return svg('0 0 98 98', cells + crowns, 'icon');
  },
  vault: () => svg('0 0 100 100', `<circle cx="50" cy="50" r="49" fill="#7450D2"/><circle cx="50" cy="50" r="31" fill="none" stroke="#fff" stroke-width="6"/>${
    Array.from({ length: 8 }, (_, i) => `<path d="M50 22v9" stroke="#fff" stroke-width="5" stroke-linecap="round" transform="rotate(${i * 45} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="9" fill="#E0567F"/>`, 'icon'),
  sextet: () => svg('0 0 99 99', `<rect y="13" width="99" height="73" rx="21" fill="#fff" opacity=".92"/>${[3, 6, 1, 5, 2, 4].map((d, i) => {
    const x = i % 3 * 33 + 16.5, y = 32 + Math.floor(i / 3) * 35;
    return `<rect x="${x - 14}" y="${y - 14}" width="28" height="28" rx="7" fill="${i === 1 ? '#7450D2' : '#F6F4FB'}"/><text x="${x}" y="${y + 7}" font-size="19" font-weight="900" text-anchor="middle" fill="${i === 1 ? '#fff' : '#2E3140'}">${d}</text>`;
  }).join('')}`, 'icon'),
  mosaic: () => svg('0 0 98 98', [...'.#.#.##########.###...#..'].map((c, i) => `<rect x="${i % 5 * 20}" y="${Math.floor(i / 5) * 20}" width="17" height="17" rx="3" fill="${c === '#' ? '#E0577E' : '#E9E5F8'}"/>`).join(''), 'icon'),
  route: routeIcon,
  atoll: atollIcon,
  plots: plotsIcon,
  twine: twineIcon,
  meld: meldIcon,
  duo: duoIcon,
};

const store = {
  key: k => `fingames.${me.id}.${k}`,
  get(k) { try { return JSON.parse(localStorage.getItem(this.key(k))); } catch { return null; } },
  /** false si el navegador no deja guardar (p. ej. sin espacio). */
  set(k, v) { try { v === null ? localStorage.removeItem(this.key(k)) : localStorage.setItem(this.key(k), JSON.stringify(v)); return true; } catch { return false; } },
};

/** Número del puzzle de hoy en la hora local: el #1 es el 1 de diciembre de 2026. */
function today(now = new Date()) {
  return Math.max(1, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 1)) / 864e5) + 1);
}
function untilMidnight() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const s = Math.max(0, Math.floor((next - now) / 1000));
  return [s / 3600, s % 3600 / 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
}
const resultOf = (game, number) => results.find(r => r.game === game && r.number === number);
const isClean = r => r.solved && !r.hints && !r.undos && !r.mistakes;
const attemptsText = a => `${a || '✗'}/${Vault.MAX_ATTEMPTS}`;

/** Días seguidos con algún juego resuelto, terminando hoy (o ayer si hoy aún no se ha jugado). */
function streak(number, game) {
  const days = new Set(results.filter(r => r.solved && (!game || r.game === game)).map(r => r.number));
  let d = days.has(number) ? number : number - 1, n = 0;
  while (days.has(d)) { n++; d--; }
  return n;
}
function maxStreak(game) { // sin juego: la de cualquiera
  let best = 0, run = 0, prev = NaN;
  for (const d of [...new Set(results.filter(r => r.solved && (!game || r.game === game)).map(r => r.number))].sort((a, b) => a - b)) {
    run = d === prev + 1 ? run + 1 : 1; prev = d; best = Math.max(best, run);
  }
  return best;
}

let visits = 0;
function show(...nodes) {
  leave?.(); leave = null;
  root.replaceChildren(...nodes.flat().filter(Boolean));
  scrollTo(0, 0);
}
/** Lo que necesitan las pantallas de grupos.js y ajustes.js. */
const app = {
  get me() { return me; }, get results() { return results; }, store, show, today, streak, maxStreak,
  go: route => go(route),
  onLeave: f => { leave = f; },
  /** Devuelve una función que dice si se sigue en esta visita a la pantalla. */
  visit: () => { const v = visits; return () => v === visits; },
  error: (e, retry) => (e?.status === 401 ? loginScreen() : errorScreen(retry)),
  webGames: () => Object.keys(GAMES),
  template: (key, vars) => fill(key, vars),
  logOut: () => logOut(),
  forget: () => forget(),
};
const go = route => { if (location.hash === route) render(); else location.hash = route; };

// Cuenta ----------------------------------------------------------------------

function loginScreen(error = '') {
  const start = provider => async e => {
    root.querySelectorAll('.btn').forEach(b => { b.disabled = true; });
    try { await api.signIn(provider); } catch { loginScreen('No se ha podido abrir el inicio de sesión. Inténtalo otra vez.'); }
  };
  show(h('section', { class: 'panel narrow center' },
    h('img', { src: '../assets/icon.png', alt: '', class: 'appicon' }),
    h('h1', {}, 'fingames'),
    h('p', { class: 'muted' }, 'Entra con la misma cuenta que usas en la app: compartes racha, resultados y ranking.'),
    error && h('p', { class: 'error', role: 'alert' }, error),
    button('Continuar con Google', start('google'), 'primary wide'),
    button('Continuar con Apple', start('apple'), 'dark wide'),
    h('p', { class: 'small muted' }, 'Al entrar aceptas la ', h('a', { href: '../privacidad' }, 'política de privacidad'), '.'),
    h('p', { class: 'small' }, h('a', { href: '../' }, 'Volver a la web'))));
}

function aliasScreen() {
  const input = h('input', { id: 'alias', maxlength: 20, autocomplete: 'nickname', autocapitalize: 'off', spellcheck: 'false' });
  const error = h('p', { class: 'error', role: 'alert' });
  const save = h('button', { class: 'btn primary wide' }, 'Guardar');
  let color = 0;
  const face = h('div', { class: 'center' }), draw = () => face.replaceChildren(avatar(input.value.trim() || '?', color, 'huge'));
  const swatches = Array.from({ length: COLORS }, (_, i) => h('button', {
    type: 'button', class: `swatch c${i}`, 'aria-label': `Color ${i + 1}`, 'aria-pressed': String(!i),
    onclick: () => { color = i; swatches.forEach((el, k) => el.setAttribute('aria-pressed', String(k === i))); draw(); },
  }));
  input.addEventListener('input', draw); draw();
  show(h('form', {
    class: 'panel narrow center',
    onsubmit: async e => {
      e.preventDefault();
      const alias = input.value.trim();
      if (!/^[\p{L}\p{M}\p{N}_.-]{3,20}$/u.test(alias)) { error.textContent = 'De 3 a 20 letras, números, «_», «.» o «-», sin espacios.'; return; }
      save.disabled = true;
      try { await api.insert('profiles', { id: api.session().user, alias, avatar: color }); await start(); }
      catch (x) {
        save.disabled = false;
        error.textContent = x.status === 409 ? 'Ese alias ya está cogido.' : 'No se ha podido guardar. Inténtalo otra vez.';
      }
    },
  }, face, h('h1', {}, 'Elige tu alias'), h('label', { for: 'alias', class: 'muted' }, 'Es lo que verán tus amigos en los rankings.'), input,
  h('div', { class: 'swatches' }, swatches), error, save,
  button('Cerrar sesión', logOut, 'link')));
  input.focus();
}

function noAccessScreen() {
  show(h('section', { class: 'panel narrow center' },
    h('h1', {}, 'Aún no tienes acceso a la web'),
    h('p', { class: 'muted' }, `Hola, ${me.alias}. De momento la versión web está abierta solo a algunas personas. Puedes jugar en la app, gratis:`),
    h('a', { class: 'btn primary wide', href: '../ios' }, 'Descargar para iPhone'),
    h('a', { class: 'btn dark wide', href: '../android' }, 'Descargar para Android'),
    button('Ya me han dado acceso', start, 'wide'),
    button('Cerrar sesión', logOut, 'link')));
}

function errorScreen(retry) {
  show(h('section', { class: 'panel narrow center' }, h('h1', {}, 'No hay conexión'),
    h('p', { class: 'muted' }, 'No hemos podido cargar tus datos. Comprueba la conexión e inténtalo otra vez.'),
    button('Reintentar', retry, 'primary wide')));
}

async function logOut() {
  if (me && pending().length && !confirm('Tienes resultados sin subir. Se subirán cuando vuelvas a entrar en este navegador. ¿Cerrar sesión?')) return;
  await api.signOut();
  forget();
}
/** Deja la web como recién abierta, sin nadie dentro. */
function forget() {
  leave?.(); leave = null; // antes de quitar la cuenta: la partida abierta aún se guarda con ella
  me = null; results = []; unsaved = [];
  visits++;
  history.replaceState(null, '', location.pathname);
  loginScreen();
}

// Resultados ------------------------------------------------------------------

const pending = () => [...(store.get('pending') || []), ...unsaved];

async function loadResults() {
  const rows = [], limit = 1000; // lo máximo que devuelve Supabase de una vez
  for (let page; !page || page.length === limit;) {
    page = await api.select('results', {
      select: 'game,number,seconds,hints,undos,attempts,solved,mistakes', user_id: `eq.${me.id}`, order: 'number.desc,game.asc', limit, offset: rows.length,
    });
    rows.push(...page);
  }
  const have = new Set(rows.map(r => r.game + r.number));
  results = [...rows, ...pending().filter(r => !have.has(r.game + r.number))];
}

/** Sube lo pendiente. Si ya había un resultado de ese día (jugado en la app), manda el que ya estaba. */
async function upload() {
  const waiting = pending();
  if (!waiting.length) return;
  await api.insert('results', waiting.map(r => ({ ...r, user_id: me.id })), 'ignore');
  const sent = new Set(waiting.map(r => r.game + r.number)), left = r => !sent.has(r.game + r.number);
  store.set('pending', (store.get('pending') || []).filter(left));
  unsaved = unsaved.filter(left);
  api.rpc('sync_my_medals').catch(() => {});
  await loadResults();
}

function record(result) {
  let safe = true;
  if (!resultOf(result.game, result.number)) {
    results.push(result);
    safe = store.set('pending', [...(store.get('pending') || []), result]);
    if (!safe) unsaved.push(result);
  }
  // Sin sitio para el resultado se conserva la partida: al recargar se vuelve a terminar desde ella.
  if (safe) store.set(`progress.${result.game}`, null);
}

// Inicio ----------------------------------------------------------------------

function homeScreen() {
  const number = today(), days = streak(number);
  const date = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
  const left = h('b', {}, untilMidnight());
  show(
    h('header', { class: 'top' },
      h('div', { class: 'grow' }, h('p', { class: 'small muted date' }, date), h('h1', { class: 'logo' }, 'fingames')),
      h('a', { class: 'pill flame', href: '#medallas', 'aria-label': `Medallero. ${days === 1 ? '1 día seguido' : `${days} días seguidos`}` }, glyph('flame'), String(days)),
      h('a', { class: 'round', href: '#info', 'aria-label': 'Cómo funciona fingames' }, '?'),
      h('a', { class: 'round', href: '#ajustes', 'aria-label': 'Ajustes' }, glyph('person'))),
    h('a', { class: 'btn groups', href: '#grupos' }, glyph('people'), 'Tus grupos'),
    h('h2', { class: 'label' }, 'Puzzles de hoy'),
    Object.entries(GAMES).map(([id, g]) => {
      const r = resultOf(id, number), saved = store.get(`progress.${id}`)?.number === number;
      return h('a', { class: 'panel game', href: `#${id}` },
        h('span', { class: 'gameicon' }, icons[id]()),
        h('span', { class: 'grow' }, h('b', { class: 'title' }, g.name, ' ', h('i', {}, `#${number}`)), h('span', { class: 'muted' }, g.detail)),
        h('span', { class: 'state' }, r && !r.solved && g.lost ? [h('span', { class: 'nolives' }, glyph('heartless')), h('span', { class: 'small muted' }, g.lost)] : r
          ? [h('b', {}, id === 'vault' ? attemptsText(r.attempts) : clock(r.seconds)), h('span', { class: 'small muted' }, r.solved ? `Hecho${isClean(r) ? ' ✦' : ''}` : 'Mañana otra')]
          : h('span', { class: 'play' }, saved ? 'Continuar' : 'Jugar')));
    }),
    h('p', { class: 'next' }, h('span', { class: 'muted' }, 'Nuevos puzzles en'), left));
  const t = setInterval(() => { if (today() !== number) homeScreen(); else left.textContent = untilMidnight(); }, 1000);
  leave = () => clearInterval(t);
}

function howTo(id) {
  const d = h('dialog', { class: 'panel', 'aria-labelledby': 'como' }, h('h2', { id: 'como' }, 'Cómo se juega'),
    h('ol', {}, GAMES[id].how.map(t => h('li', {}, t))), button('Entendido', () => d.close(), 'primary wide'));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

// Partida ---------------------------------------------------------------------

let puzzles = {}, dictionary = null;

async function puzzleOfDay(number) {
  if (!puzzles[number]) {
    const [row] = await api.select('daily_calendar', { select: Object.values(GAMES).map(g => g.columns).join(), number: `eq.${number}` });
    puzzles[number] = row || {};
  }
  return puzzles[number];
}
async function loadDictionary() {
  if (!dictionary) {
    const res = await fetch('palabras-es.txt');
    if (!res.ok) throw new Error('diccionario');
    dictionary = new Set((await res.text()).split('\n').map(w => w.trim()).filter(Boolean));
  }
  return dictionary;
}

async function gameScreen(id) {
  const number = today(), route = location.hash;
  if (resultOf(id, number)) return resultScreen(id, number);
  show(h('p', { class: 'center muted' }, 'Preparando el reto de hoy…'));
  let day;
  try {
    // Por si se ha jugado en el móvil mientras esta pestaña estaba abierta.
    [day] = await Promise.all([puzzleOfDay(number), GAMES[id].dictionary ? loadDictionary() : null, loadResults()]);
  } catch (e) {
    if (location.hash === route) e.status === 401 ? loginScreen() : errorScreen(render);
    return;
  }
  if (location.hash !== route) return;
  if (resultOf(id, number)) return resultScreen(id, number);

  const progress = store.get(`progress.${id}`), saved = progress?.number === number ? progress : null;
  const puzzle = GAMES[id].puzzle(day, number);
  if (!puzzle) {
    return show(h('section', { class: 'panel narrow center' }, h('h1', {}, 'Hoy no hay reto en la web'),
      h('p', { class: 'muted' }, `No encontramos el ${GAMES[id].name} de hoy. Puedes jugarlo en la app.`), button('Volver', () => go('#'), 'primary wide')));
  }

  // Cronómetro: cuenta mientras se ve la partida y se para al cambiar de pestaña.
  let ms = (saved?.seconds || 0) * 1000, since = document.hidden ? 0 : performance.now();
  const seconds = () => Math.floor((ms + (since ? performance.now() - since : 0)) / 1000);
  const time = h('span', { class: 'pill', role: 'timer' }, clock(seconds()));
  const ctx = {
    number,
    showConflicts: store.get('showConflicts') !== false,
    save: () => store.set(`progress.${id}`, { number, seconds: seconds(), ...game.snapshot() }),
    /** Guarda el resultado y lo enseña; con `wait`, tras dejar ver un momento cómo ha quedado el tablero. */
    done: (extra, wait = 0) => {
      const s = Math.max(1, seconds());
      leave?.(); leave = null;
      const result = { game: id, number, seconds: s, hints: 0, undos: 0, attempts: null, solved: true, mistakes: 0, ...extra };
      record(result);
      const reveal = () => resultScreen(id, number, true);
      if (wait) { const timer = setTimeout(reveal, wait); leave = () => clearTimeout(timer); } else reveal();
      return result;
    },
  };
  const [game, view] = GAMES[id].play(puzzle, saved, ctx);
  show(
    h('header', { class: 'bar' }, h('a', { href: '#', class: 'round', 'aria-label': 'Volver' }, glyph('back')), time,
      h('button', { type: 'button', class: 'round', 'aria-label': 'Cómo se juega', onclick: () => howTo(id) }, '?')),
    h('h1', { class: 'center' }, GAMES[id].name, ' ', h('i', {}, `#${number}`)), view.node);
  view.ready?.();
  let ticks = 0;
  const t = setInterval(() => { time.textContent = clock(seconds()); if (++ticks % 5 === 0) ctx.save(); }, 1000);
  const visibility = () => {
    if (document.hidden) { if (since) ms += performance.now() - since; since = 0; ctx.save(); } else since ||= performance.now();
  };
  document.addEventListener('visibilitychange', visibility);
  addEventListener('pagehide', ctx.save);
  leave = () => {
    clearInterval(t); document.removeEventListener('visibilitychange', visibility); removeEventListener('pagehide', ctx.save);
    view.leave?.(); ctx.save();
  };
}

function regalView(game, ctx) {
  const n = game.size;
  const region = i => game.puzzle.regions[Math.floor(i / n)][i % n];
  const cells = game.marks.map((_, i) => h('button', { type: 'button', role: 'gridcell', class: `cell c${region(i)}`, tabindex: i ? -1 : 0 }));
  const board = h('div', { class: `board n${n}`, role: 'grid', 'aria-label': 'Tablero de Regal' },
    Array.from({ length: n }, (_, r) => h('div', { role: 'row', class: 'row' }, cells.slice(r * n, r * n + n))));
  const message = tip('Una corona en cada fila, columna y color.', 'Dos coronas nunca se tocan, ni en diagonal.');
  const undo = button('Deshacer', () => { game.undo(); changed(); }), hint = button('Pista', () => { game.hint(); changed(); }, 'primary');
  const shown = [];

  function paint() {
    const { cells: bad, message: why } = ctx.showConflicts ? game.conflicts : { cells: new Set(), message: '' }, e = game.evidence;
    cells.forEach((el, i) => {
      const mark = game.marks[i];
      if (shown[i] !== mark) { shown[i] = mark; el.replaceChildren(...(mark === Regal.CROWN ? [crown()] : mark === Regal.CROSS ? [cross()] : [])); }
      el.classList.toggle('bad', bad.has(i));
      el.classList.toggle('target', !bad.has(i) && !!e?.targets.has(i));
      el.classList.toggle('because', !bad.has(i) && !!e?.because.has(i) && !e.targets.has(i));
      el.setAttribute('aria-label', `Fila ${Math.floor(i / n) + 1}, columna ${i % n + 1}, color ${region(i) + 1}: ${['vacía', 'X', 'corona'][mark]}`);
    });
    if (why) message.set(why, 'bad'); else message.set(e?.message);
    undo.disabled = !game.canUndo; hint.disabled = !!e;
  }
  function changed() {
    paint();
    if (game.solved) ctx.done({ hints: game.hints, undos: game.undos }); else ctx.save();
  }

  // Tocar alterna la marca; arrastrar pone X en las casillas por las que pasa.
  let drag = null;
  const at = (x, y) => {
    const a = cells[0].getBoundingClientRect(), z = cells[n * n - 1].getBoundingClientRect(), pitch = (z.left - a.left) / (n - 1);
    const c = Math.floor((x - a.left) / pitch), r = Math.floor((y - a.top) / pitch);
    return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1;
  };
  const crossAt = i => { if (i >= 0 && !drag.seen.has(i)) { drag.seen.add(i); if (game.dragCross(i, !drag.marked)) { drag.marked = true; return true; } } return false; };
  board.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    board.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, start: at(e.clientX, e.clientY), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moving: false, marked: false, seen: new Set() };
  });
  board.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    let any = false;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10 || at(e.clientX, e.clientY) === drag.start) return;
      drag.moving = true;
      any = crossAt(drag.start);
    }
    const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - drag.x, e.clientY - drag.y) / 8));
    for (let s = 1; s <= steps; s++) any = crossAt(at(drag.x + (e.clientX - drag.x) * s / steps, drag.y + (e.clientY - drag.y) * s / steps)) || any;
    drag.x = e.clientX; drag.y = e.clientY;
    if (any) changed();
  });
  board.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moving && d.start >= 0 && at(e.clientX, e.clientY) === d.start) { focusCell(d.start); game.tap(d.start); changed(); }
  });
  board.addEventListener('pointercancel', () => { drag = null; });
  // Teclado: flechas para moverse, espacio o Intro para marcar.
  const focusCell = i => { cells.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); cells[i].focus({ preventScroll: true }); };
  board.addEventListener('keydown', e => {
    const i = cells.indexOf(document.activeElement);
    if (i < 0) return;
    const r = Math.floor(i / n), c = i % n;
    const to = { ArrowUp: r > 0 && i - n, ArrowDown: r < n - 1 && i + n, ArrowLeft: c > 0 && i - 1, ArrowRight: c < n - 1 && i + 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); if (to !== false) focusCell(to); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) { game.tap(i); changed(); } }
  });
  // Los lectores de pantalla activan con un clic sin puntero.
  board.addEventListener('click', e => { const i = cells.indexOf(e.target.closest('.cell')); if (e.detail === 0 && !e.pointerType && i >= 0) { game.tap(i); changed(); } });

  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el, board, h('div', { class: 'actions' }, undo, hint)),
    ready: () => { if (game.solved) ctx.done({ hints: game.hints, undos: game.undos }); },
  };
}

function vaultView(game, ctx) {
  const STATE = ['absent', 'present', 'correct'], SAY = ['no está', 'en otro sitio', 'en su sitio'];
  const rows = Array.from({ length: Vault.MAX_ATTEMPTS }, (_, r) => h('div', { class: 'letters' }, Array.from({ length: Vault.LENGTH }, (_, c) =>
    h('button', { type: 'button', class: 'letter', tabindex: -1, onclick: () => { if (r === game.guesses.length) { game.select(c); paint(); } } }))));
  const message = tip('Abre la caja: adivina la palabra de 5 letras.', 'Tienes 6 intentos.'), spoken = h('p', { class: 'sr', 'aria-live': 'polite' });
  const keys = {};
  const key = (label, onclick, cls = '', aria) => h('button', { type: 'button', class: `key ${cls}`, onclick, 'aria-label': aria }, label);
  const type = l => { game.type(l); changed(); }, del = () => { game.delete(); changed(); };
  const enter = () => {
    const row = rows[game.guesses.length];
    if (game.submit()) { const r = game.guesses.length - 1; spoken.textContent = game.states[r].map((s, c) => `${game.guesses[r][c]} ${SAY[s]}`).join(', '); }
    else if (row) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); }
    changed();
  };
  const keyboard = h('div', { class: 'keyboard' }, ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'].map((line, i) => h('div', {},
    i === 2 && key('Probar', enter, 'wide'), [...line].map(l => keys[l] = key(l, () => type(l))), i === 2 && key('⌫', del, 'wide', 'Borrar'))));

  function paint() {
    const states = game.states;
    rows.forEach((row, r) => [...row.children].forEach((el, c) => {
      const past = r < game.guesses.length, now = r === game.guesses.length && !game.finished;
      const l = past ? game.guesses[r][c] : now ? game.current[c] : '';
      el.textContent = l;
      el.className = `letter ${past ? STATE[states[r][c]] : now ? `now ${l && 'typed'}` : ''} ${now && c === game.cursor ? 'cursor' : ''}`;
      el.disabled = !now;
      el.setAttribute('aria-label', past ? `${l}, ${SAY[states[r][c]]}` : `Letra ${c + 1}: ${l || 'vacía'}`);
    }));
    const ks = game.keyStates;
    for (const [l, el] of Object.entries(keys)) el.className = `key ${l in ks ? STATE[ks[l]] : ''}`;
    message.set(game.error, 'bad');
  }
  function changed() {
    paint();
    if (!game.finished) return ctx.save();
    const r = ctx.done({ attempts: game.attempts, solved: game.solved });
    store.set('grid', { number: r.number, seconds: r.seconds, attempts: r.attempts, grid: game.grid });
  }
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter') { if (e.target.closest?.('a, .round, .key')) return; e.preventDefault(); if (!e.repeat) enter(); }
    else if (e.key === 'Backspace') { e.preventDefault(); del(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { game.select(Math.min(Vault.LENGTH - 1, Math.max(0, game.cursor + (e.key === 'ArrowLeft' ? -1 : 1)))); paint(); }
    else if ([...e.key].length === 1) type(e.key);
  };
  // Pulsar una tecla de la pantalla no le da el foco: así Intro sigue enviando la palabra.
  keyboard.addEventListener('mousedown', e => e.preventDefault());
  document.addEventListener('keydown', onKey);
  paint();
  return {
    node: h('section', { class: 'play-area' }, message.el,
      h('div', { class: 'guesses' }, rows), spoken, keyboard),
    ready: () => { if (game.finished) changed(); },
    leave: () => document.removeEventListener('keydown', onKey),
  };
}

// Resultado -------------------------------------------------------------------

function resultScreen(id, number, fresh = false) {
  const r = resultOf(id, number), g = GAMES[id];
  const mine = results.filter(x => x.game === id), solved = mine.filter(x => x.solved);
  const sync = h('p', { class: 'center small', role: 'status' });
  const ranking = h('section', { class: 'panel ranking', hidden: true });
  const word = h('p', { class: 'muted' }), face = h('div', {}, h('span', { class: 'gameicon big' }, icons[id]()));
  const left = h('span', {}, untilMidnight());
  const shareButton = button('Compartir', async () => share(shareButton, await shareText(id, r)), 'primary wide');
  const tile = (value, label) => h('div', { class: 'tile' }, h('b', {}, value), h('span', { class: 'small muted' }, label));
  show(
    h('header', { class: 'bar' }, h('a', { href: '#', class: 'round', 'aria-label': 'Volver' }, glyph('back'))),
    h('section', { class: 'result center' },
      face, word,
      h('h1', {}, g.title ? g.title(r) : id === 'vault' ? (r.solved ? `¡Abierta en ${attemptsText(r.attempts)}!` : 'Hoy no se ha abierto') : `Resuelto en ${clock(r.seconds)}`),
      h('p', { class: 'muted' }, `${g.name} #${number}${id === 'vault' ? ` · ${clock(r.seconds)}` : ''}${g.note ? g.note(r) : isClean(r) ? ' · Sin ayudas ✦' : ''}`),
      h('div', { class: 'tiles' }, tile(mine.length, 'Jugadas'), tile(solved.length ? clock(Math.min(...solved.map(x => x.seconds))) : '–', 'Mejor'),
        tile(streak(number), 'Racha'), tile(maxStreak(id), 'Racha máx.')),
      sync, ranking, shareButton, h('p', { class: 'small muted' }, `Siguiente ${g.name} en `, left)));
  let here = true;
  const t = setInterval(() => { if (today() !== number) go('#'); else left.textContent = untilMidnight(); }, 1000);
  leave = () => { here = false; clearInterval(t); };

  if (g.reveal) puzzleOfDay(number).then(d => { const p = g.puzzle(d, number); if (p) { const [art, text] = g.reveal(p); face.replaceChildren(art); word.textContent = text; } }).catch(() => {});
  if (id === 'vault' && !r.solved) puzzleOfDay(number).then(d => { if (d.vault_word) word.textContent = `Era ${d.vault_word.toUpperCase()}`; }).catch(() => {});
  (async () => {
    try { await upload(); }
    catch {
      if (!here) return;
      sync.replaceChildren(unsaved.length ? 'Tu resultado aún no se ha subido. No cierres esta pestaña. ' : 'Tu resultado está guardado en este navegador, pero aún no se ha subido. ',
        h('button', { type: 'button', class: 'textlink', onclick: () => resultScreen(id, number, fresh) }, 'Reintentar'));
      return;
    }
    if (!here) return;
    // Ya se había jugado hoy en la app: se enseña ese, que es el que cuenta.
    const saved = resultOf(id, number);
    if (fresh && saved && (['seconds', 'attempts', 'hints', 'undos', 'mistakes', 'solved'].some(k => saved[k] !== r[k]))) return resultScreen(id, number);
    showRanking(ranking, id, number, () => here);
  })();
}

async function showRanking(box, game_id, puzzle, here) {
  const [everyone, friends] = await Promise.all([
    api.rpc('world_ranking', { game_id, puzzle }).catch(() => []),
    myGroups(me.id).then(gs => Promise.all(gs.map(g => api.rpc('group_leaderboard', { gid: g.id, game_id, puzzle }).catch(() => [])))).then(x => x.flat()).catch(() => []),
  ]);
  if (!here() || (!everyone.length && !friends.length)) return;
  // La misma persona puede estar en varios de tus grupos. Primero quien lo ha resuelto, luego intentos y tiempo.
  const unique = [...new Map(friends.map(e => [e.user_id, e])).values()].sort((a, b) =>
    (b.solved - a.solved) || (a.solved ? (a.attempts || 0) - (b.attempts || 0) : 0) || (a.seconds + (a.penalty || 0)) - (b.seconds + (b.penalty || 0)));
  let all = !unique.length;
  const paint = () => box.replaceChildren(
    h('div', { class: 'ranking-head' }, h('h2', { class: 'label' }, 'Ranking de hoy'), unique.length > 0 && ['Amigos', 'Todos'].map((label, i) =>
      h('button', { type: 'button', class: 'tab', 'aria-pressed': String(all === !!i), onclick: () => { all = !!i; paint(); } }, label))),
    h('ol', {}, (all ? everyone : unique).map((e, i) => h('li', { class: e.user_id === me.id ? 'me' : '' },
      h('span', { class: 'pos' }, i + 1), avatar(e.alias, e.avatar, ''),
      h('span', { class: 'grow name' }, e.user_id === me.id ? `${e.alias} (tú)` : e.alias),
      e.attempts !== null ? h('span', { class: e.attempts ? 'muted' : 'error' }, attemptsText(e.attempts)) : !e.solved && h('span', { class: 'error' }, '✗'),
      h('b', {}, clock(e.seconds)), e.penalty > 0 && h('span', { class: 'small muted' }, `+${e.penalty} s`)))));
  paint();
  box.hidden = false;
}

const SHARE = {
  resultado_ganado: '{juego} #{numero} {emoji} {marca}{limpio}\n{extras}\n\n{rejilla}\n\n¿Me ganas? 😏\nDescarga fingames y demuéstralo:\n📲 iPhone: {ios}\n🤖 Android: {android}',
  invitacion_grupo: 'Únete a mi grupo «{grupo}» en fingames y nos picamos cada día con el ranking 🏆\n1. Descarga la app (gratis):\n   📲 iPhone: {ios}\n   🤖 Android: {android}\n2. Entra con tu cuenta y ve a «Tus grupos» › «Unirme».\n3. Pega este código: {codigo}',
  resultado_perdido: '{juego} #{numero} {emoji} {marca}\n{extras}\n\n{rejilla}\n\nHoy se me ha atragantado. ¿Puedes tú con el #{numero}?\nDescarga fingames y pruébalo:\n📲 iPhone: {ios}\n🤖 Android: {android}',
};
const templates = {};
function fill(key, vars) {
  const all = { ...vars, ios: 'https://fingames.finboard.me/ios', android: 'https://fingames.finboard.me/android' };
  return (templates[key] || SHARE[key]).replaceAll('\\n', '\n').replace(/\{(\w+)\}/g, (m, k) => all[k] ?? m).replace(/\n{3,}/g, '\n\n').trim();
}
/** Mismas plantillas que las apps (tabla share_templates). Nunca letras ni tablero. */
async function shareText(id, r) {
  const key = r.solved ? 'resultado_ganado' : 'resultado_perdido';
  const saved = store.get('grid'), days = streak(r.number);
  const vars = {
    juego: GAMES[id].name, numero: r.number, emoji: GAMES[id].emoji, tiempo: clock(r.seconds), intentos: r.attempts || 0, max: Vault.MAX_ATTEMPTS,
    marca: id === 'vault' ? `${attemptsText(r.attempts)} · ${clock(r.seconds)}` : r.solved ? clock(r.seconds) : '💔 sin resolver',
    limpio: isClean(r) ? ' ✦' : '',
    extras: [id === 'mosaic' && r.solved && '❤️'.repeat(Math.max(0, Mosaic.MAX_MISTAKES - r.mistakes)) + '🤍'.repeat(Math.min(Mosaic.MAX_MISTAKES, r.mistakes)), days > 1 && `🔥 Racha ${days}`, r.hints > 0 && `💡 ${r.hints}`, r.undos > 0 && `↩️ ${r.undos}`].filter(Boolean).join(' · '),
    // Solo la rejilla de esta misma partida: el resultado puede venir de la app.
    rejilla: id === 'vault' && saved?.number === r.number && saved.seconds === r.seconds && saved.attempts === r.attempts ? saved.grid.split('/').map(row => [...row].map(s => ['⚪', '🩷', '🔵'][s]).join('')).join('\n') : '',
  };
  return fill(key, vars);
}

// Accesos (solo administrador) ------------------------------------------------

async function accessScreen() {
  show(h('p', { class: 'center muted' }, 'Cargando usuarios…'));
  let users, open;
  try {
    [users, open] = await Promise.all([api.rpc('admin_users'), api.select('web_access', { select: 'user_id' })]);
  } catch { if (location.hash === '#accesos') errorScreen(render); return; }
  if (location.hash !== '#accesos') return;
  const on = new Set(open.map(o => o.user_id)), error = h('p', { class: 'error', role: 'alert' });
  const items = users.map(u => {
    const check = h('input', {
      type: 'checkbox', checked: on.has(u.user_id),
      onchange: async () => {
        check.disabled = true; error.textContent = '';
        try { await api.rpc('admin_set_web_access', { p_user: u.user_id, p_on: check.checked }); }
        catch { check.checked = !check.checked; error.textContent = `No se ha podido cambiar el acceso de ${u.alias}.`; }
        check.disabled = false;
      },
    });
    return h('li', { 'data-find': `${u.alias} ${u.email || ''}`.toLowerCase() }, h('label', {}, h('span', { class: 'grow name' }, h('b', {}, u.alias), h('span', { class: 'small muted' }, u.email || 'sin correo')), check));
  });
  show(h('header', { class: 'bar' }, h('a', { href: '#ajustes', class: 'round', 'aria-label': 'Volver' }, glyph('back'))),
    h('h1', {}, 'Acceso a la web'), h('p', { class: 'muted' }, 'Marca quién puede jugar en la web. Tú entras siempre por ser administrador.'),
    h('input', { type: 'search', placeholder: 'Buscar por alias o correo', 'aria-label': 'Buscar', oninput: e => items.forEach(li => { li.hidden = !li.dataset.find.includes(e.target.value.trim().toLowerCase()); }) }),
    error, h('ul', { class: 'panel users' }, items));
}

// Arranque --------------------------------------------------------------------

function render() {
  document.querySelector('dialog[open]')?.close();
  if (!me) return;
  visits++;
  const [id, part] = location.hash.slice(1).split('/');
  if (Object.hasOwn(GAMES, id)) gameScreen(id);
  else if (id === 'accesos' && me.admin) accessScreen();
  else if (id === 'grupos') groupsScreen(app);
  else if (id === 'grupo' && part) groupScreen(app, part);
  else if (id === 'chat' && part) chatScreen(app, part);
  else if (id === 'ajustes') settingsScreen(app);
  else if (id === 'medallas') medalsScreen(app);
  else if (id === 'info') aboutScreen(app);
  else homeScreen();
}

async function start() {
  const s = api.session();
  if (!s) return loginScreen();
  try {
    const [[profile], admin] = await Promise.all([api.select('profiles', { select: 'alias,avatar', id: `eq.${s.user}` }), api.rpc('is_admin')]);
    if (!profile) return aliasScreen();
    me = { id: s.user, alias: profile.alias, avatar: profile.avatar, admin };
    if (!admin && !(await api.select('web_access', { select: 'user_id', user_id: `eq.${s.user}` })).length) { noAccessScreen(); me = null; return; }
    await loadResults();
  } catch (e) {
    me = null;
    return e.status === 401 ? loginScreen() : errorScreen(start);
  }
  render();
  upload().then(() => { if (!location.hash.slice(1)) render(); }).catch(() => {});
  api.select('share_templates', { select: 'key,body' }).then(rows => rows.forEach(t => { if (t.body.trim()) templates[t.key] = t.body; })).catch(() => {});
}

addEventListener('hashchange', render);
// Al volver a la pestaña, el inicio recoge lo jugado en el móvil.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && me && !location.hash.slice(1)) loadResults().then(() => { if (!location.hash.slice(1)) render(); }).catch(() => {});
});
const failed = await api.finishSignIn();
if (failed) loginScreen(failed); else start();
