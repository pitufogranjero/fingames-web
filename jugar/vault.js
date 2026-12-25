// Vault: mismas reglas que en iOS (VaultPuzzle.swift) y Android (Vault.kt).

export const LENGTH = 5, MAX_ATTEMPTS = 6;
export const ABSENT = 0, PRESENT = 1, CORRECT = 2;
const ALPHABET = 'abcdefghijklmnñopqrstuvwxyz';

/** Minúsculas sin tildes ni diéresis, conservando la ñ. */
export const normalize = raw => [...raw.normalize('NFC').toLowerCase()]
  .map(ch => ch === 'ñ' ? ch : ch.normalize('NFD').replace(/\p{M}/gu, '')).join('');

export const isWellFormed = w => typeof w === 'string' && /^[a-zñ]{5}$/.test(w);

/** Repetidas: primero las encajadas; cada letra restante da como mucho una «suelta». */
export function evaluate(guess, solution) {
  const out = Array(LENGTH).fill(ABSENT), left = {};
  for (let i = 0; i < LENGTH; i++) {
    if (guess[i] === solution[i]) out[i] = CORRECT;
    else left[solution[i]] = (left[solution[i]] || 0) + 1;
  }
  for (let i = 0; i < LENGTH; i++) if (out[i] !== CORRECT && left[guess[i]] > 0) { out[i] = PRESENT; left[guess[i]]--; }
  return out;
}

export class VaultGame {
  /** `dictionary`: Set de palabras válidas; la solución se acepta siempre. */
  constructor(solution, dictionary, saved) {
    this.solution = solution; this.dictionary = dictionary;
    this.guesses = []; this.current = Array(LENGTH).fill(''); this.cursor = 0; this.error = '';
    if (saved && Array.isArray(saved.guesses) && saved.guesses.length <= MAX_ATTEMPTS && saved.guesses.every(isWellFormed)) {
      this.guesses = saved.guesses;
      if (Array.isArray(saved.current) && saved.current.length === LENGTH) this.current = saved.current.map(c => ALPHABET.includes(c) ? c : '');
      const e = this.current.indexOf('');
      this.cursor = e < 0 ? LENGTH : e;
    }
  }
  snapshot() { return { guesses: this.guesses, current: this.current }; }
  get states() { return this.guesses.map(g => evaluate(g, this.solution)); }
  get solved() { return this.guesses.at(-1) === this.solution; }
  get finished() { return this.solved || this.guesses.length >= MAX_ATTEMPTS; }
  /** 1…6 si se abrió, 0 si no. */
  get attempts() { return this.solved ? this.guesses.length : 0; }
  /** Rejilla para compartir: solo estados, nunca letras. */
  get grid() { return this.states.map(s => s.join('')).join('/'); }

  type(letter) {
    const l = normalize(letter);
    if (this.finished || l.length !== 1 || !ALPHABET.includes(l) || this.cursor >= LENGTH) return;
    this.current[this.cursor] = l;
    const empty = this.current.flatMap((c, i) => c ? [] : [i]);
    this.cursor = empty.find(i => i > this.cursor) ?? empty[0] ?? LENGTH;
    this.error = '';
  }
  /** Borra la casilla seleccionada; si está vacía, la de su izquierda. */
  delete() {
    if (this.finished) return;
    if (this.cursor >= LENGTH || (!this.current[this.cursor] && this.cursor > 0)) this.cursor--;
    this.current[this.cursor] = '';
    this.error = '';
  }
  select(col) { if (!this.finished) this.cursor = col; }
  /** true si la palabra se ha aceptado como intento. */
  submit() {
    if (this.finished) return false;
    const word = this.current.join('');
    this.error = word.length < LENGTH ? 'Faltan letras: son 5'
      : this.guesses.includes(word) ? 'Esa palabra ya la has probado'
      : word !== this.solution && !this.dictionary.has(word) ? 'Esa palabra no está en el diccionario' : '';
    if (this.error) return false;
    this.guesses = [...this.guesses, word];
    this.current = Array(LENGTH).fill(''); this.cursor = 0;
    return true;
  }
  /** Mejor estado conocido de cada letra, para el teclado. */
  get keyStates() {
    const out = {};
    this.states.forEach((s, r) => s.forEach((st, c) => { const l = this.guesses[r][c]; out[l] = Math.max(out[l] ?? 0, st); }));
    return out;
  }
}
