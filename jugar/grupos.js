// Grupos: lista, crear, unirse con código, rankings, avisos, invitación y chat. Igual que en las apps (Groups/*.swift).
import * as api from './api.js';
import { h, button, clock, glyph, avatar, header, toggle, sheet, ask, share, errorText } from './ui.js';

export const NAMES = {
  regal: 'Regal', vault: 'Vault', sextet: 'Sextet', mosaic: 'Mosaic', route: 'Route', atoll: 'Atoll', plots: 'Plots', twine: 'Twine', meld: 'Meld',
  duo: 'Duo', contour: 'Contour', escala: 'Escala', sonar: 'Sonar', banquete: 'Convite', focus: 'Focus', suspect: 'Suspect', nonet: 'Nonet',
  fork: 'Fork', pasture: 'Pasture', glide: 'Glide', capacity: 'Capacity', tally: 'Tally',
};
const UNRELEASED = new Set(['fork', 'pasture', 'glide', 'capacity', 'tally']); // si no se puede leer game_config
const CALM = new Set(['fork', 'pasture', 'glide', 'capacity']); // sin cronómetro: se enseñan puntos
const EMOJIS = ['👏', '🔥', '😂', '😮', '🐢', '👑'];
const POLL = 5000, PAGE = 50; // mensajes por página

const people = n => (n === 1 ? '1 miembro' : `${n} miembros`);
const colorOf = name => [...name].reduce((sum, c) => sum + c.codePointAt(0), 0);
const label = (text, ...more) => h('div', { class: 'label-row' }, h('h2', { class: 'label' }, text), ...more);
const loading = () => h('p', { class: 'center muted' }, 'Cargando…');

// Datos -----------------------------------------------------------------------

const FIELDS = 'id,name,owner_id,group_members(count)';
const parseGroup = g => ({ id: g.id, name: g.name, owner: g.owner_id, members: g.group_members?.[0]?.count ?? 1 });

/** Los grupos de uno. El filtro por miembro hace falta porque un administrador puede leerlos todos. */
export const myGroups = async user => (await api.select('groups', {
  select: `${FIELDS},me:group_members!inner(user_id)`, 'me.user_id': `eq.${user}`, order: 'created_at.asc',
})).map(parseGroup);

/** Acepta el código suelto, un enlace /i/<código> o el mensaje de invitación entero. */
export function parseCode(raw) {
  const s = raw.trim().toLowerCase(), valid = t => /^[a-z0-9]{6,16}$/.test(t);
  const link = s.indexOf('/i/');
  if (link >= 0) { const t = s.slice(link + 3).match(/^[\p{L}\p{N}]*/u)[0]; return valid(t) ? t : null; }
  const tokens = s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (tokens.length === 1) return valid(tokens[0]) ? tokens[0] : null;
  // En un mensaje, el código es la última palabra válida que lleva algún número.
  return tokens.findLast(t => valid(t) && /\d/.test(t)) ?? null;
}

let catalog = null; // { user, released, visible }
/** Juegos publicados, y los que ve este jugador: los de la web y los que ya tiene abiertos en la app. */
async function games(app) {
  if (catalog?.user === app.me.id) return catalog;
  const mine = { user_id: `eq.${app.me.id}` };
  const [config, open, full] = await Promise.all([
    api.select('game_config', { select: 'game_id,released', order: 'position.asc' }).catch(() => []),
    api.select('game_unlocks', { select: 'game_id', ...mine }).catch(() => []),
    api.select('full_access', { select: 'user_id', ...mine }).catch(() => []),
  ]);
  const released = (config.length ? config.filter(g => g.released).map(g => g.game_id) : Object.keys(NAMES).filter(id => !UNRELEASED.has(id)));
  const seen = new Set([...app.webGames(), ...open.map(g => g.game_id), ...app.results.map(r => r.game)]);
  const found = { user: app.me.id, released, visible: released.filter(id => full.length || seen.has(id)) };
  if (config.length) catalog = found;
  return found;
}

// Lista -----------------------------------------------------------------------

const row = g => h('a', { class: 'panel group', href: `#grupo/${g.id}` }, avatar(g.name, colorOf(g.name), 'big'),
  h('span', { class: 'grow' }, h('b', { class: 'name' }, g.name), h('span', { class: 'small muted' }, people(g.members))), glyph('chevron', 'faint'));

export async function groupsScreen(app) {
  const here = app.visit(), list = h('div', { class: 'stack' }, loading()), others = h('div', { class: 'stack' });
  app.show(header('Grupos', '#'), h('p', { class: 'muted small intro' }, 'Compara tus tiempos de cada día con tu gente. Invita con un código.'), list, others,
    h('div', { class: 'dock two' }, button('Unirme', async () => { if (await joinSheet() && here()) groupsScreen(app); }),
      button('Crear grupo', async () => { const g = await createSheet(); if (g && here()) app.go(`#grupo/${g.id}`); }, 'primary')));
  let mine;
  try { mine = await myGroups(app.me.id); }
  catch (e) { if (here()) list.replaceChildren(h('p', { class: 'error', role: 'alert' }, errorText(e)), button('Reintentar', () => groupsScreen(app))); return; }
  if (!here()) return;
  list.replaceChildren(...(mine.length ? mine.map(row) : [h('section', { class: 'panel center empty' }, glyph('people'), h('b', {}, 'Aún no estás en ningún grupo'),
    h('p', { class: 'small muted' }, 'Crea uno para tu familia, tu oficina o tus amigos, o únete con el código que te hayan pasado.'))]));
  if (!app.me.admin) return;
  // Solo administrador: los grupos a los que no pertenece, plegados.
  const all = (await api.select('groups', { select: FIELDS, order: 'created_at.asc' }).catch(() => [])).map(parseGroup);
  const ids = new Set(mine.map(g => g.id)), rest = all.filter(g => !ids.has(g.id));
  if (here() && rest.length) others.append(h('details', {}, h('summary', { class: 'panel' }, `Otros grupos (${rest.length})`), h('div', { class: 'stack' }, rest.map(row))));
}

const createSheet = () => sheet('Nuevo grupo', close => {
  const name = h('input', { maxlength: 40, placeholder: 'Nombre del grupo', 'aria-label': 'Nombre del grupo', autocomplete: 'off' });
  const error = h('p', { class: 'error', role: 'alert' }), save = h('button', { class: 'btn primary wide', disabled: true }, 'Crear');
  name.addEventListener('input', () => { save.disabled = !name.value.trim(); });
  return h('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault(); save.disabled = true; error.textContent = '';
    try { close(await api.rpc('create_group', { group_name: name.value.trim() })); }
    catch (x) { error.textContent = errorText(x); save.disabled = false; }
  } }, name, error, save, button('Cancelar', () => close(), 'link'));
});

const joinSheet = () => sheet('Unirme a un grupo', close => {
  const code = h('input', { placeholder: 'Código', 'aria-label': 'Código', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const found = h('div'), error = h('p', { class: 'error', role: 'alert' }), next = h('button', { class: 'btn primary wide', disabled: true }, 'Buscar grupo');
  let preview = null;
  code.addEventListener('input', () => { preview = null; found.replaceChildren(); error.textContent = ''; next.textContent = 'Buscar grupo'; next.disabled = !parseCode(code.value); });
  return h('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault();
    const invite_code = parseCode(code.value);
    if (!invite_code) return;
    next.disabled = code.disabled = true; error.textContent = '';
    try {
      if (preview) { await api.rpc('accept_invite', { invite_code }); return close(true); }
      [preview = null] = await api.rpc('invite_preview', { invite_code }) || [];
      if (!preview) throw new api.ApiError(404, 'invite_not_found');
      found.replaceChildren(h('div', { class: 'panel group' }, avatar(preview.group_name, colorOf(preview.group_name), 'big'),
        h('span', { class: 'grow' }, h('b', { class: 'name' }, preview.group_name), h('span', { class: 'small muted' }, people(preview.members)))));
      next.textContent = 'Unirme';
    } catch (x) {
      error.textContent = /invite_expired/.test(x.message) ? 'Esta invitación ha caducado. Pide un código nuevo.'
        : /invite_not_found/.test(x.message) ? 'No encontramos ese código. Revísalo e inténtalo otra vez.' : errorText(x);
    }
    next.disabled = code.disabled = false;
  } }, h('p', { class: 'center muted small' }, 'Pega el código o el enlace que te han enviado.'), code, found, error, next, button('Cancelar', () => close(), 'link'));
});

// Un grupo --------------------------------------------------------------------

const loadGroup = async id => {
  const [g] = await api.select('groups', { select: `${FIELDS},notify_completions`, id: `eq.${id}` });
  return g && { ...parseGroup(g), notify: g.notify_completions };
};
const missing = app => app.show(header('Grupo', '#grupos'), h('section', { class: 'panel center empty' }, h('b', {}, 'No encontramos ese grupo'),
  h('p', { class: 'small muted' }, 'Puede que se haya borrado o que ya no estés en él.')));

export async function groupScreen(app, id) {
  const here = app.visit(), today = app.today();
  app.show(header('Grupo', '#grupos'), loading());
  let group, members, muted, list;
  try {
    [group, members, list] = await Promise.all([loadGroup(id), api.select('group_members', { select: 'user_id,role,muted,profiles(alias,avatar)', group_id: `eq.${id}`, order: 'joined_at.asc' }), games(app)]);
  } catch (e) { if (here()) e.status === 400 ? missing(app) : app.error(e, () => groupScreen(app, id)); return; }
  if (!here()) return;
  if (!group) return missing(app);
  const me = app.me.id, mine = group.owner === me, self = members.find(m => m.user_id === me);
  const error = h('p', { class: 'error', role: 'alert' }), fail = e => { error.textContent = errorText(e); };
  const table = h('div', { 'aria-live': 'polite' }, loading()), invite = h('section', { class: 'panel center stack' });
  let game = null, code = null, asked = 0;

  const chips = [null, ...list.visible].map(g => h('button', { type: 'button', class: 'chip', onclick: () => { game = g; pick(); } }, g ? NAMES[g] || g : 'General'));
  function pick() {
    chips.forEach((c, i) => c.setAttribute('aria-pressed', String((i ? list.visible[i - 1] : null) === game)));
    load();
  }
  async function load() {
    const turn = ++asked, now = () => here() && turn === asked;
    try {
      const nodes = game ? await ofGame(game) : await overall();
      if (now()) table.replaceChildren(...nodes.flat(Infinity).filter(Boolean));
    } catch (e) { if (now()) table.replaceChildren(h('p', { class: 'error', role: 'alert' }, errorText(e)), button('Reintentar', load)); }
  }

  const who = e => (e.user_id === me ? `${e.alias} (tú)` : e.alias);
  const board = (rows, empty) => h('ol', { class: 'panel standings' }, rows.length ? rows : h('li', { class: 'center muted small' }, empty));
  const waiting = (title, names) => names.length > 0 && [label(title), h('p', { class: 'small muted' }, names.join(', '))];

  async function overall() {
    const ask = (first_puzzle, last_puzzle) => api.rpc('group_overall', { gid: id, first_puzzle, last_puzzle, game_ids: list.released });
    const [total, day] = await Promise.all([ask(1, today), ask(today, today)]);
    const solved = n => (n === 1 ? '1 resuelto' : `${n} resueltos`);
    const rows = (all, days) => all.filter(e => e.points > 0).map((e, i) => h('li', {}, h('span', { class: 'pos' }, i + 1), avatar(e.alias, e.avatar),
      h('span', { class: 'grow' }, h('b', { class: 'name' }, who(e)), h('span', { class: 'small muted' }, days ? `${e.days === 1 ? '1 día' : `${e.days} días`} · ${solved(e.solved)}` : solved(e.solved))),
      h('b', { class: 'mark' }, e.points), h('span', { class: 'small muted' }, 'pts')));
    const scoring = h('div', { class: 'note', hidden: true }, h('p', {}, 'Cada juego da hasta 100 puntos, comparando con tu grupo en el mismo puzzle:'),
      h('ul', {}, h('li', {}, 'Por tiempo: 50 por resolverlo y hasta 50 más según lo cerca que quedes del más rápido. Cada pista suma segundos a tu tiempo (más en los juegos donde la pista ayuda más).'),
        h('li', {}, 'Vault: 100 a la primera y 10 menos por cada intento más.'), h('li', {}, 'Jugado sin resolver: 10.')),
      h('p', {}, 'Cada día cuentan tus 3 mejores juegos. El total suma todos los días.'));
    const how = h('button', { type: 'button', class: 'link-icon', 'aria-expanded': 'false', onclick: () => { scoring.hidden = !scoring.hidden; how.setAttribute('aria-expanded', String(!scoring.hidden)); } }, glyph('info'), 'Cómo se puntúa');
    return [label('General · Total', how), scoring, board(rows(total, true), 'Nadie ha sumado puntos todavía. ¡Sé el primero!'),
      label('General · Hoy'), board(rows(day, false), 'Nadie ha jugado hoy todavía. ¡Sé el primero!'),
      waiting('Aún no han jugado hoy', day.filter(e => !e.points).map(e => e.alias))];
  }

  async function ofGame(g) {
    const entries = await api.rpc('group_leaderboard', { gid: id, game_id: g, puzzle: today });
    const rows = entries.map((e, i) => h('li', {}, h('button', {
      type: 'button', class: 'entry', 'aria-label': `Comentar el resultado de ${e.alias} en el chat`,
      onclick: () => { about = { group: id, user: e.user_id, alias: e.alias, game: g, number: today }; app.go(`#chat/${id}`); },
    }, h('span', { class: 'pos' }, i + 1), avatar(e.alias, e.avatar), h('b', { class: 'grow name' }, who(e)), e.clean && h('span', { class: 'accent' }, '✦'),
    e.attempts !== null ? h('b', { class: e.attempts ? 'muted' : 'error' }, `${e.attempts || '✗'}/6`) : e.solved === false && h('b', { class: 'error' }, '✗'),
    h('b', { class: 'mark' }, CALM.has(g) ? Math.max(1, 100 - (e.mistakes || 0)) : clock(e.seconds)), e.penalty > 0 && h('span', { class: 'small muted' }, `+${e.penalty} s`))));
    const played = new Set(entries.map(e => e.user_id)), left = members.filter(m => !played.has(m.user_id));
    return [label('Ranking de hoy'), board(rows, 'Nadie ha jugado todavía. ¡Sé el primero!'),
      left.length > 0 && [label('Aún no han jugado'), h('div', { class: 'faces' }, left.map(m => avatar(m.profiles.alias, m.profiles.avatar))),
        h('p', { class: 'small muted' }, left.map(m => m.profiles.alias).join(', ')),
        left.filter(m => m.user_id !== me).map(m => {
          const dare = h('button', { type: 'button', class: 'chip on', onclick: async () => {
            dare.disabled = true; dare.textContent = '…';
            try { await api.rpc('challenge', { target: m.user_id, game_id: g, puzzle: today }); dare.textContent = '¡Retado!'; dare.className = 'chip'; }
            catch { dare.textContent = 'No se pudo'; dare.disabled = false; }
          } }, 'Retar');
          return h('div', { class: 'dare' }, h('b', { class: 'grow name' }, m.profiles.alias), dare);
        })]];
  }

  // Invitación: se reutiliza el último código mientras valga (caduca a los 14 días; aquí se usa 12).
  const cached = app.store.get(`invite.${id}`);
  if (cached && Date.now() - cached.at < 12 * 864e5) code = cached.code;
  const send = b => share(b, app.template('invitacion_grupo', { grupo: group.name, codigo: code.toUpperCase() }));
  const main = button([glyph('share'), 'Invitar al grupo'], async () => { if (!code) await newInvite(fail); if (code && here()) send(main); }, 'primary wide with-icon');
  async function newInvite(onerror = () => {}) {
    main.disabled = true;
    try {
      code = (await api.create('group_invites', { group_id: id, created_by: me }, 'code')).code;
      app.store.set(`invite.${id}`, { code, at: Date.now() });
    } catch (e) { onerror(e); }
    main.disabled = false;
    paintInvite();
  }
  function paintInvite() {
    if (!code) return invite.replaceChildren(h('p', { class: 'small muted' }, 'Crea un código para que tus amigos entren en el grupo.'), button('Crear código de invitación', () => newInvite(fail)));
    const copy = button('Copiar código', async () => { try { await navigator.clipboard.writeText(code.toUpperCase()); copy.textContent = '¡Copiado!'; } catch { copy.textContent = 'No se ha podido copiar'; } });
    const out = button('Compartir', () => send(out), 'primary');
    invite.replaceChildren(h('b', { class: 'code' }, code.toUpperCase()), h('p', { class: 'small muted' }, 'Comparte este código. Tus amigos lo pegan en «Tus grupos» › «Unirme».'), h('div', { class: 'two' }, copy, out));
  }

  const leaveGroup = async () => {
    const ok = await ask(mine ? '¿Borrar el grupo para todos?' : '¿Salir del grupo?', mine ? 'Se borran también su chat y sus rankings. No se puede deshacer.' : '', [[mine ? 'Borrar grupo' : 'Salir', true, 'danger']]);
    if (!ok) return;
    try {
      if (mine) await api.remove('groups', { id: `eq.${id}` }); else await api.remove('group_members', { group_id: `eq.${id}`, user_id: `eq.${me}` });
      app.store.set(`invite.${id}`, null);
      if (here()) app.go('#grupos');
    } catch (e) { fail(e); }
  };
  muted = !!self?.muted;
  app.show(header(group.name, '#grupos'), h('p', { class: 'muted small intro' }, `${people(group.members)} · Puzzles #${today}`),
    h('a', { class: 'panel group', href: `#chat/${id}` }, glyph('chat', 'accent'), h('span', { class: 'grow' }, h('b', {}, 'Chat del grupo'), h('span', { class: 'small muted' }, 'Comenta tiempos y reacciona')), glyph('chevron', 'faint')),
    h('div', { class: 'chips' }, chips), table,
    label('Avisos'), h('section', { class: 'panel stack' },
      mine ? toggle('Avisar al completar', 'Todos reciben un aviso cuando alguien termina una partida.', group.notify, on => api.update('groups', { notify_completions: on }, { id: `eq.${id}` }), fail)
        : h('div', {}, h('b', {}, `Avisos al completar: ${group.notify ? 'activados' : 'desactivados'}`), h('p', { class: 'small muted' }, 'Lo decide quien creó el grupo.')),
      self && toggle('Avisos de este grupo', 'Mensajes del chat y partidas completadas. Puedes silenciarlo solo para ti.', !muted, on => api.update('group_members', { muted: !on }, { group_id: `eq.${id}`, user_id: `eq.${me}` }), fail),
      h('p', { class: 'small muted' }, 'Los avisos llegan a tu móvil, con la app instalada.')),
    label('Invita a tu gente'), invite, error,
    (self || mine) && button(mine ? 'Borrar grupo…' : 'Salir del grupo…', leaveGroup, 'link danger-text wide'),
    h('div', { class: 'dock' }, main));
  pick();
  paintInvite();
  if (!code) newInvite();
}

// Chat ------------------------------------------------------------------------

let about = null; // resultado que se va a comentar, elegido en el ranking
const REASONS = [['Spam o publicidad', 'spam'], ['Insultos o acoso', 'abuse'], ['Contenido sexual', 'sexual'], ['Violencia o amenazas', 'violence'], ['Otro motivo', 'other']];
const isGif = url => /^https:\/\/media[0-9]*\.giphy\.com\//.test(url || '');

/** Lo que había más la página nueva: lo borrado o denunciado dentro de su tramo desaparece. Del más nuevo al más viejo. */
export function mergeMessages(old, fresh, page = PAGE) {
  if (fresh.length < page) return fresh; // ya está todo el chat
  const last = fresh.at(-1).id;
  return [...fresh, ...old.filter(m => m.id < last)];
}
export function react(message, emoji) {
  const r = message.reactions.find(x => x.emoji === emoji);
  const reactions = !r ? [...message.reactions, { emoji, count: 1, mine: true }]
    : message.reactions.map(x => (x !== r ? x : { emoji, count: x.count + (x.mine ? -1 : 1), mine: !x.mine })).filter(x => x.count > 0);
  return { ...message, reactions };
}

export async function chatScreen(app, id) {
  const here = app.visit(), me = app.me.id, back = `#grupo/${id}`;
  let topic = about?.group === id ? about : null;
  about = null;
  app.show(header('Chat', back), loading());
  let group, terms, messages;
  try {
    const profile = api.select('profiles', { select: 'chat_terms_at', id: `eq.${me}` }).catch(() => []);
    [group, [terms], messages] = await Promise.all([loadGroup(id), profile, api.rpc('group_chat', { gid: id, before_id: null })]);
  } catch (e) { if (here()) e.status === 400 ? missing(app) : app.error(e, () => chatScreen(app, id)); return; }
  if (!here()) return;
  if (!group) return missing(app);

  const list = h('div', { class: 'messages', role: 'log', 'aria-label': 'Mensajes', tabindex: 0 }), foot = h('div', { class: 'composer' });
  const status = h('p', { class: 'small', role: 'status' });
  const say = (text = '', bad = false) => { status.textContent = text; status.className = `small ${bad ? 'error' : 'accent'}`; };
  let drawn = '', start = messages.length < PAGE, busy = false, change = 0;

  function paint(stick) {
    const key = JSON.stringify(messages);
    if (key === drawn) return;
    drawn = key;
    const bottom = stick ?? list.scrollHeight - list.scrollTop - list.clientHeight < 80, before = list.scrollHeight - list.scrollTop;
    list.replaceChildren(...(messages.length ? [...messages].reverse().map(bubble) : [h('p', { class: 'center muted small' }, 'Aún no hay mensajes. ¡Comenta los resultados de hoy!')]));
    list.scrollTop = bottom ? list.scrollHeight : list.scrollHeight - before;
  }
  const bubble = m => {
    const own = m.user_id === me;
    const gif = isGif(m.gif_url) && h('img', { src: m.gif_url, alt: 'GIF', loading: 'lazy', referrerpolicy: 'no-referrer' });
    gif && gif.addEventListener('load', () => { if (list.scrollHeight - list.scrollTop - list.clientHeight < gif.height + 80) list.scrollTop = list.scrollHeight; });
    return h('div', { class: `msg ${own ? 'own' : ''}` }, !own && avatar(m.alias, m.avatar, 'mini'), h('div', { class: 'body' },
      !own && h('span', { class: 'from' }, m.alias),
      h('button', { type: 'button', class: 'bubble', 'aria-label': `${own ? 'Tú' : m.alias}: ${m.body || 'GIF'}. Opciones`, onclick: () => menu(m) },
        m.about_game && m.about_number && h('span', { class: 'topic' }, glyph('trophy'), `Sobre el ${NAMES[m.about_game] || m.about_game} #${m.about_number}${m.about_alias ? ` de ${m.about_alias}` : ''}`), gif, m.body && h('span', {}, m.body)),
      m.reactions.length > 0 && h('div', { class: 'reactions' }, m.reactions.map(r => h('button', { type: 'button', 'aria-pressed': String(r.mine), onclick: () => flip(m, r.emoji) }, `${r.emoji} ${r.count}`)),
        h('button', { type: 'button', class: 'plain', 'aria-label': 'Reaccionar', onclick: () => menu(m) }, glyph('smile'))),
      h('time', { datetime: m.created_at }, new Date(m.created_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }))));
  };

  async function refresh(stick) {
    const version = change;
    try {
      const fresh = await api.rpc('group_chat', { gid: id, before_id: null });
      if (!here() || version !== change) return; // mientras llegaba se ha tocado algo: ya vendrá en la siguiente
      messages = mergeMessages(messages, fresh);
      if (status.classList.contains('error')) say();
      paint(stick);
    } catch (e) { if (here()) say(errorText(e), true); }
  }
  async function older() {
    if (start || busy || !messages.length) return;
    busy = true;
    try {
      const page = await api.rpc('group_chat', { gid: id, before_id: messages.at(-1).id });
      if (!here()) return;
      if (!page.length) start = true;
      const have = new Set(messages.map(m => m.id));
      messages = [...messages, ...page.filter(m => !have.has(m.id))];
      paint(false);
    } catch { /* se reintenta al volver a subir */ }
    busy = false;
  }
  /** Cambia la lista al momento, lo envía y vuelve a leer. */
  async function act(next, call, done) {
    messages = next; change++; paint();
    try { await call(); if (done) say(done); } catch (e) { say(errorText(e), true); }
    change++;
    await refresh();
  }
  const flip = (m, emoji) => act(messages.map(x => (x.id === m.id ? react(x, emoji) : x)), () => api.rpc('toggle_message_reaction', { mid: m.id, emo: emoji }));

  async function menu(m) {
    const own = m.user_id === me;
    const what = await sheet('Reaccionar', close => [h('div', { class: 'emojis' }, [...EMOJIS, '❤️', '💪', '🤯'].map(e => h('button', { type: 'button', onclick: () => close({ emoji: e }) }, e))),
      h('div', { class: 'stack' }, !own && [button('Denunciar mensaje', () => close({ report: true })), button(`Bloquear a ${m.alias}`, () => close({ block: true }), 'danger-text')], button('Cancelar', () => close(), 'link'))]);
    if (!what || !here()) return;
    if (what.emoji) return flip(m, what.emoji);
    if (what.report) {
      const why = await ask('¿Por qué denuncias este mensaje?', 'Lo revisaremos en menos de 24 horas. Dejarás de ver este mensaje.', REASONS);
      if (why && here()) act(messages.filter(x => x.id !== m.id), () => api.rpc('report_message', { mid: m.id, why }), 'Gracias. Hemos recibido la denuncia.');
    } else if (await ask(`¿Bloquear a ${m.alias}?`, 'No verás sus mensajes en ningún grupo ni te llegarán sus avisos de chat. Puedes desbloquearlo en Ajustes.', [['Bloquear', true, 'danger']]) && here()) {
      act(messages.filter(x => x.user_id !== m.user_id), () => api.rpc('block_user', { uid: m.user_id }), `Has bloqueado a ${m.alias}.`);
    }
  }

  function rules() {
    const accept = button('Acepto las normas', async () => {
      accept.disabled = true;
      try { await api.rpc('accept_chat_terms'); app.store.set('chat.terms', true); compose(); } catch (e) { accept.disabled = false; say(errorText(e), true); }
    }, 'primary wide');
    foot.replaceChildren(h('section', { class: 'panel stack' }, h('b', {}, 'Normas del chat'),
      h('p', { class: 'small muted' }, 'Aquí no se toleran insultos, acoso, contenido sexual, violencia ni spam. Si ves algo así, pulsa el mensaje para denunciarlo o bloquear a quien lo envió. Revisamos las denuncias en menos de 24 horas y expulsamos a quien no cumpla las normas.'), status, accept));
  }
  function compose() {
    const text = h('textarea', { rows: 1, maxlength: 500, placeholder: 'Escribe un mensaje…', 'aria-label': 'Mensaje' });
    const ready = () => { go.disabled = sending || !text.value.trim(); text.style.setProperty('height', 'auto'); text.style.setProperty('height', `${Math.min(text.scrollHeight, 112)}px`); };
    const go = h('button', { type: 'button', class: 'send', 'aria-label': 'Enviar', disabled: true, onclick: () => send(text.value, true) }, glyph('send'));
    const topicLine = h('div');
    const paintTopic = () => topicLine.replaceChildren(...(topic ? [h('p', { class: 'topic' }, glyph('trophy'), h('span', { class: 'grow' }, `Comentando el resultado de ${topic.alias}`), h('button', { type: 'button', class: 'plain', 'aria-label': 'Quitar', onclick: () => { topic = null; paintTopic(); } }, glyph('close')))] : []));
    let sending = false;
    async function send(raw, typed) {
      const msg = raw.trim();
      if (!msg || sending) return;
      sending = true; ready();
      try {
        await api.rpc('post_group_message', { gid: id, msg, gif: null, about_uid: topic?.user ?? null, about_g: topic?.game ?? null, about_n: topic?.number ?? null });
        if (typed) text.value = '';
        topic = null; paintTopic(); say(); change++;
        await refresh(true);
      } catch (e) { say(errorText(e), true); }
      sending = false; ready();
    }
    text.addEventListener('input', ready);
    // Intro envía en el ordenador; con Mayúsculas, salto de línea. En el móvil Intro es salto de línea.
    text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); send(text.value, true); } });
    foot.replaceChildren(status, topicLine, h('div', { class: 'emojis small' }, EMOJIS.map(e => h('button', { type: 'button', 'aria-label': `Enviar ${e}`, onclick: () => send(e, false) }, e))), h('div', { class: 'write' }, text, go));
    paintTopic();
    list.scrollTop = list.scrollHeight;
  }

  app.show(h('section', { class: 'chat' }, header(group.name, back), list, foot));
  if (terms?.chat_terms_at || app.store.get('chat.terms')) compose(); else rules();
  paint(true);
  list.addEventListener('scroll', () => { if (list.scrollTop < 60) older(); });
  const poll = setInterval(() => { if (!document.hidden) refresh(); }, POLL);
  app.onLeave(() => clearInterval(poll));
}
