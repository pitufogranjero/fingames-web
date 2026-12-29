// Cuadrículas que se pintan con el dedo, el ratón o el teclado (Mosaic y Atoll).

/**
 * Tocar aplica la herramienta; arrastrar la aplica a todas las casillas por las que pasa.
 * `game` tiene begin(i), drag(i), end() y over. `changed` se llama tras cada cambio, `released` al soltar y `swap` al pulsar X.
 */
export function strokes(grid, cells, n, game, { changed, released, swap }) {
  let stroke = null;
  const at = (x, y) => {
    const a = cells[0].getBoundingClientRect(), z = cells.at(-1).getBoundingClientRect();
    if (x < a.left || y < a.top || x > z.right || y > z.bottom) return -1;
    let r = 0, c = 0;
    for (let i = 1; i < n; i++) { if (cells[i].getBoundingClientRect().left <= x) c = i; if (cells[i * n].getBoundingClientRect().top <= y) r = i; }
    return r * n + c;
  };
  const focusCell = i => { cells.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; }); cells[i].focus({ preventScroll: true }); };
  grid.addEventListener('pointerdown', e => {
    const i = at(e.clientX, e.clientY);
    if (stroke || e.button !== 0 || i < 0 || game.over) return;
    grid.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, x: e.clientX, y: e.clientY, last: i };
    grid.classList.add('touch'); // el marco del foco solo se enseña con teclado
    focusCell(i);
    game.begin(i); changed();
  });
  grid.addEventListener('pointermove', e => {
    if (!stroke || e.pointerId !== stroke.id || game.over) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) / 6));
    let moved = false;
    for (let s = 1; s <= steps && !game.over; s++) {
      const i = at(stroke.x + (e.clientX - stroke.x) * s / steps, stroke.y + (e.clientY - stroke.y) * s / steps);
      if (i >= 0 && i !== stroke.last) { stroke.last = i; game.drag(i); moved = true; }
    }
    stroke.x = e.clientX; stroke.y = e.clientY;
    if (moved) changed();
  });
  for (const type of ['pointerup', 'pointercancel']) grid.addEventListener(type, e => {
    if (!stroke || e.pointerId !== stroke.id) return;
    stroke = null;
    game.end();
    if (!game.over) released();
  });
  // Teclado: flechas para moverse, espacio o Intro para marcar y X para cambiar de herramienta.
  const tap = i => { if (game.over) return; game.begin(i); game.end(); changed(); };
  grid.addEventListener('keydown', e => {
    grid.classList.remove('touch');
    const i = cells.indexOf(document.activeElement);
    if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    const r = Math.floor(i / n), c = i % n;
    const to = { ArrowUp: r > 0 && i - n, ArrowDown: r < n - 1 && i + n, ArrowLeft: c > 0 && i - 1, ArrowRight: c < n - 1 && i + 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); if (to !== false) focusCell(to); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tap(i); }
    else if (e.key.toLowerCase() === 'x' && !e.repeat) swap();
  });
  grid.addEventListener('focusout', e => { if (!grid.contains(e.relatedTarget)) grid.classList.remove('touch'); });
  // Los lectores de pantalla activan con un clic sin puntero.
  grid.addEventListener('click', e => { const i = cells.indexOf(e.target.closest('[role=gridcell]')); if (e.detail === 0 && !e.pointerType && i >= 0) tap(i); });
}
