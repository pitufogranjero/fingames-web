// Ajustes, medallero y «Cómo funciona». Igual que en las apps (SettingsView, PlayCalendar, Medals y OnboardingView).
import * as api from './api.js';
import { h, button, glyph, avatar, sheetHeader, toggle, ask, errorText } from './ui.js';

// Ajustes ---------------------------------------------------------------------

export function settingsScreen(app) {
  const here = app.visit(), me = app.me, error = h('p', { class: 'error', role: 'alert' }), fail = e => { error.textContent = errorText(e); };
  const notices = h('section', { class: 'panel stack' }), blocked = h('section', { class: 'panel stack', hidden: true });
  const link = (href, icon, text) => h('a', { class: 'panel group', href }, glyph(icon), h('b', { class: 'grow' }, text), glyph('chevron', 'faint'));
  const erase = async () => {
    const ok = await ask('¿Eliminar tu cuenta?', 'Se borran tu alias, tus grupos y todos tus resultados, también los de la app. No se puede deshacer.', [['Eliminar cuenta', true, 'danger']]);
    if (!ok) return;
    try { await api.rpc('delete_my_account'); } catch (e) { return fail(e); }
    for (const k of Object.keys(localStorage)) if (k.startsWith(app.store.key(''))) localStorage.removeItem(k);
    await api.signOut();
    app.forget();
  };
  app.show(sheetHeader('Ajustes'), h('div', { class: 'stack' },
    h('section', { class: 'panel' }, toggle('Marcar conflictos al momento', 'Avisa en cuanto algo no cuadra: coronas que se pisan o cifras repetidas.', app.store.get('showConflicts') !== false, on => { app.store.set('showConflicts', on); })),
    h('section', { class: 'panel stack' }, h('div', { class: 'label-row flat' }, h('b', {}, 'Tus días jugados'), h('span', { class: 'small muted' }, `Racha máx. ${app.maxStreak()}`)), calendar(app)),
    link('#medallas', 'medal', 'Medallero'), notices, blocked,
    h('section', { class: 'panel stack' }, h('div', { class: 'who' }, avatar(me.alias, me.avatar, 'big'), h('span', { class: 'grow' }, h('b', { class: 'name' }, me.alias), h('span', { class: 'small muted' }, 'La misma cuenta que en la app'))),
      error, button('Cerrar sesión', app.logOut, 'wide'), button('Eliminar cuenta…', erase, 'link danger-text wide')),
    me.admin && link('#accesos', 'people', 'Acceso a la web'),
    h('p', { class: 'center small' }, h('a', { href: '../privacidad' }, 'Privacidad'))));

  // Avisos: son de la cuenta, valen para la app.
  notices.append(h('p', { class: 'small muted' }, 'Cargando avisos…'));
  const mine = { id: `eq.${me.id}` };
  api.select('profiles', { select: 'daily_reminder,notify_challenges', ...mine }).then(([p]) => {
    if (!here() || !p) return;
    const set = key => on => api.update('profiles', { [key]: on }, mine);
    notices.replaceChildren(toggle('Recordatorio a las 20:00', 'Si aún te quedan juegos de hoy por jugar.', p.daily_reminder, set('daily_reminder'), fail),
      toggle('Retos', 'Cuando alguien de tus grupos te reta.', p.notify_challenges, set('notify_challenges'), fail),
      h('p', { class: 'small muted' }, 'Los avisos llegan a tu móvil, con la app instalada.'));
  }).catch(() => { if (here()) notices.replaceChildren(h('p', { class: 'small muted' }, 'No hemos podido cargar tus avisos.')); });

  api.rpc('my_blocks').then(users => {
    if (!here() || !users?.length) return;
    blocked.hidden = false;
    blocked.append(h('b', {}, 'Personas bloqueadas'), ...users.map(u => {
      const line = h('div', { class: 'who' }, avatar(u.alias, u.avatar), h('b', { class: 'grow name' }, u.alias), h('button', { type: 'button', class: 'link-icon', onclick: async e => {
        e.target.disabled = true;
        try { await api.rpc('unblock_user', { uid: u.user_id }); line.remove(); if (!blocked.querySelector('.who')) blocked.hidden = true; } catch (x) { e.target.disabled = false; fail(x); }
      } }, 'Desbloquear'));
      return line;
    }));
  }).catch(() => {});
}

/** Días jugados: { número: { plays, solved } }. */
export function playedDays(results) {
  const days = {};
  for (const r of results) { const d = days[r.number] ||= { plays: 0, solved: 0 }; d.plays++; if (r.solved) d.solved++; }
  return days;
}
/** Una columna por semana, con el lunes arriba (el #1 fue martes). null = hueco antes del primer día. */
export function weeks(today) {
  const first = Math.max(1, today - 139), cells = [...Array(first % 7).fill(null), ...Array.from({ length: today - first + 1 }, (_, i) => first + i)];
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

function calendar(app) {
  const days = playedDays(app.results), today = app.today(), most = Math.max(1, ...Object.values(days).map(d => d.solved));
  const line = h('p', { class: 'small muted', role: 'status' }, 'Toca un cuadro para ver el día');
  const square = (n, opacity) => { const el = h(n ? 'button' : 'span', n ? { type: 'button', class: 'day' } : { class: 'day' }); el.style.setProperty('--much', opacity); return el; };
  let selected = null;
  const cell = n => {
    if (n === null) return h('span', { class: 'day blank' });
    const d = days[n], text = (() => {
      const date = new Date(2026, 11, n).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      return `${date[0].toUpperCase()}${date.slice(1)} · reto #${n} · ${d ? `${d.solved} de ${d.plays} resueltos` : 'sin jugar'}`;
    })();
    const el = square(n, d?.solved ? 0.25 + 0.75 * d.solved / most : d ? 0.12 : 0);
    el.setAttribute('aria-label', text);
    el.addEventListener('click', () => {
      selected?.classList.remove('on');
      selected = selected === el ? null : el;
      selected?.classList.add('on');
      line.textContent = selected ? text : 'Toca un cuadro para ver el día';
    });
    return el;
  };
  const grid = h('div', { class: 'calendar' }, weeks(today).map(w => h('div', {}, w.map(cell))));
  requestAnimationFrame(() => { grid.scrollLeft = grid.scrollWidth; });
  return h('div', { class: 'stack tight' }, grid, line, h('p', { class: 'legend muted' }, 'Menos', [0, 0.25, 0.5, 0.75, 1].map(o => square(null, o)), 'Más juegos resueltos'));
}

// Medallero -------------------------------------------------------------------

const STREAKS = [7, 14, 30, 60, 100, 200, 365], DAYS = [10, 50, 100, 365];
const MEDALS = [
  { id: 'weekly_winner', title: 'Ganador de la semana', detail: 'Más puntos de tu grupo de lunes a domingo', icon: 'trophy', color: 'gold' },
  ...STREAKS.map(n => ({ id: `streak_${n}`, title: `Racha de ${n}`, detail: `${n} días seguidos resolviendo algún juego`, icon: 'flame', color: 'pink' })),
  ...DAYS.map(n => ({ id: `days_${n}`, title: `${n} días`, detail: `${n} días jugados en total`, icon: 'calendar', color: 'lilac' })),
];
export const nextGoal = streak => STREAKS.find(n => n > streak) ?? (Math.floor(streak / 100) + 1) * 100;
/** Veces ganada cada medalla: las del servidor y las que ya salen de los resultados. */
export function medalCounts(rows, best, total) {
  const count = {};
  for (const r of rows) count[r.kind] = (count[r.kind] || 0) + 1;
  for (const n of STREAKS) if (best >= n) count[`streak_${n}`] ||= 1;
  for (const n of DAYS) if (total >= n) count[`days_${n}`] ||= 1;
  return count;
}

export function medalsScreen(app) {
  const here = app.visit(), streak = app.streak(app.today()), goal = nextGoal(streak);
  const grid = h('ul', { class: 'medals' }), detail = h('p', { class: 'center small muted', role: 'status' }, 'Toca una medalla para ver cómo se gana');
  const paint = rows => {
    const count = medalCounts(rows, app.maxStreak(), new Set(app.results.filter(r => r.solved).map(r => r.number)).size);
    grid.replaceChildren(...MEDALS.map(m => {
      const n = count[m.id] || 0;
      return h('li', {}, h('button', { type: 'button', class: `medal ${n ? m.color : ''}`, 'aria-label': `${m.title}. ${m.detail}. ${n ? 'Conseguida' : 'Aún no'}`, onclick: () => { detail.textContent = `${m.title}: ${m.detail[0].toLowerCase()}${m.detail.slice(1)}.`; } },
        h('span', { class: 'disc' }, glyph(m.icon), m.id === 'weekly_winner' && n > 1 && h('span', { class: 'times' }, `×${n}`)), h('span', {}, m.title)));
    }));
  };
  app.show(sheetHeader('Medallero'), h('div', { class: 'stack' },
    h('section', { class: 'panel center streak' }, h('p', { class: 'fire' }, glyph('flame'), String(streak)), h('b', {}, streak === 1 ? '1 día seguido' : `${streak} días seguidos`),
      h('progress', { max: goal, value: streak, 'aria-label': 'Camino al próximo hito' }), h('p', { class: 'small muted' }, `Próximo hito: ${goal} días · te faltan ${goal - streak}`)),
    detail, grid));
  paint([]);
  (async () => {
    await api.rpc('sync_my_medals').catch(() => {});
    const rows = await api.select('medals', { select: 'kind,ref', user_id: `eq.${app.me.id}` });
    if (here()) paint(rows);
  })().catch(() => {});
}

// Cómo funciona ---------------------------------------------------------------

export function aboutScreen(app) {
  const feature = (icon, title, detail) => h('li', { class: 'panel group top' }, h('span', { class: 'accent' }, glyph(icon)), h('span', { class: 'grow' }, h('b', {}, title), h('span', { class: 'small muted' }, detail)));
  app.show(h('section', { class: 'about center' }, h('img', { src: '../assets/icon.png', alt: '', class: 'appicon' }), h('h1', {}, 'Cómo funciona fingames'),
    h('p', { class: 'muted' }, 'Juegos de lógica diarios, rápidos y para todo el mundo.')),
  h('ul', { class: 'stack plain-list' },
    feature('calendar', 'Un puzzle nuevo cada día', 'El mismo para todo el mundo. Se renueva a medianoche y se resuelve en pocos minutos.'),
    feature('games', 'Cada vez más juegos', 'Los juegos de la app van llegando a la web poco a poco.'),
    feature('phone', 'La misma cuenta que en la app', 'Tu racha, tus tiempos y tus grupos son los mismos en el móvil y aquí.'),
    feature('people', 'Amigos, retos y ranking', 'Crea un grupo, comparte tus resultados y compara tiempos.')),
  h('div', { class: 'dock' }, button('Entendido', () => app.go('#'), 'primary wide')));
}
