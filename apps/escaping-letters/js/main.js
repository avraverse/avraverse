import { createLevel, canEscape, tap, hint, score, levelFor, SOUNDS, DIRS } from './core.js';

const $ = id => document.getElementById(id);
const ARROW = { up: '↑', down: '↓', left: '←', right: '→' };
const COLORS = ['#ffd166', '#8ecae6', '#ffb4a2', '#b7e4c7', '#ffc8dd', '#cdb4db', '#a2d2ff', '#f1c0e8'];
let n = +localStorage.getItem('el-level') || 0;
let stars = +localStorage.getItem('el-stars') || 0;
let lang = localStorage.getItem('el-lang') || 'es';
let dict = null, state, hintStep = 0, hintPiece = null, busy = false;

$('nick').value = localStorage.getItem('el-nick') || '';
$('animal').value = localStorage.getItem('el-animal') || '🦊';
$('lang').value = lang;

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = dict?.speech || 'es-ES';
  speechSynthesis.speak(u);
}

async function loadLang() {
  try {
    dict = await (await fetch(`i18n/${lang}.json`)).json();
  } catch { dict = null; }
  if (dict?.ui) {
    $('how').textContent = dict.ui.how || '';
    $('speak').textContent = '🔊 ' + (dict.ui.speak || 'Escuchar');
    $('next').textContent = dict.ui.next || 'Siguiente';
    document.documentElement.lang = lang;
  }
  start();
}

function start() {
  const words = dict?.words?.length ? dict.words : undefined;
  const [word, pic] = levelFor(n, words);
  state = createLevel(word, n + 1, pic);
  hintStep = 0; hintPiece = null;
  render(dict?.ui?.how || 'Tocá una letra: su camino sale hacia donde apunta la cabeza.');
}

function tileFor(piece, x, y) {
  const idx = piece.path.findIndex(([cx, cy]) => cx === x && cy === y);
  if (idx < 0) return null;
  const isHead = idx === piece.path.length - 1;
  const links = [];
  if (idx > 0) links.push(piece.path[idx - 1]);
  if (idx < piece.path.length - 1) links.push(piece.path[idx + 1]);
  const sides = links.map(([lx, ly]) =>
    lx < x ? 'l' : lx > x ? 'r' : ly < y ? 't' : 'b').join('');
  return { isHead, sides };
}

function render(msg = '') {
  $('avatar').textContent = $('animal').value;
  $('level').textContent = (dict?.ui?.level || 'Nivel') + ' ' + (n + 1);
  $('stars').textContent = '⭐ ' + stars;
  $('picture').textContent = state.picture;
  $('slots').textContent = [...state.word].map((c, i) => i < state.next ? c : '_').join(' ');
  $('msg').textContent = msg;
  $('progressBar').style.width = (state.next / state.word.length * 100) + '%';
  const board = $('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const piece = state.pieces.find(p => p.path.some(([cx, cy]) => cx === x && cy === y));
      const cell = document.createElement(piece ? 'button' : 'div');
      cell.className = 'cell' + (piece ? ' tile' : ' empty');
      if (piece) {
        const t = tileFor(piece, x, y);
        cell.dataset.piece = piece.id;
        cell.style.background = COLORS[piece.order % COLORS.length];
        cell.classList.toggle('head', t.isHead);
        cell.classList.toggle('hint', hintPiece === piece.id);
        cell.classList.toggle('next-piece', piece.order === state.next);
        cell.dataset.sides = t.sides;
        cell.setAttribute('aria-label', `Letra ${piece.letter}${t.isHead ? ', cabeza, sale hacia ' + piece.dir : ''}`);
        cell.innerHTML = `<span class="letter">${piece.letter}</span>` +
          (t.isHead ? `<span class="arrow">${ARROW[piece.dir]}</span><span class="critter">${piece.animal}</span>` : '');
        cell.onclick = () => onTap(piece);
      }
      board.append(cell);
    }
  }
}

function onTap(piece) {
  if (busy) return;
  speak(SOUNDS[piece.letter] || piece.letter);
  const r = tap(state, piece.id);
  if (!r.ok) {
    state = r.state;
    render(r.reason === 'blocked'
      ? (dict?.ui?.blocked || 'Ese camino está bloqueado. Piensa el orden.')
      : (dict?.ui?.wrong || 'Esa letra va después. Sin prisa.'));
    document.querySelectorAll(`[data-piece="${piece.id}"]`)
      .forEach(el => el.classList.add('shake'));
    return;
  }
  // Slide the whole letter-path out along its escape direction, then remove.
  busy = true;
  if (navigator.vibrate) navigator.vibrate(25);
  const [dx, dy] = DIRS[piece.dir];
  document.querySelectorAll(`[data-piece="${piece.id}"]`).forEach(el => {
    el.classList.add('escaping');
    el.style.transform = `translate(${dx * 650}%, ${dy * 650}%) scale(.85)`;
    el.style.opacity = '0';
  });
  state = r.state;
  hintPiece = null;
  setTimeout(() => {
    if (state.done) {
      const s = score(state);
      stars += s;
      localStorage.setItem('el-stars', stars);
      $('ovPic').textContent = state.picture;
      $('ovText').textContent = `${dict?.ui?.win || '¡Muy bien! Escribiste'} ${state.word} ${'⭐'.repeat(s)}`;
      $('overlay').hidden = false;
      speak(state.word.toLowerCase());
    }
    render(state.done ? '' : '¡Bien! ¿Cuál sigue?');
    busy = false;
  }, 400);
}

$('speak').onclick = () => speak(state.word.toLowerCase());
$('hint').onclick = () => {
  const h = hint(state, hintStep++);
  state.hints++;
  hintPiece = h.pieceId;
  render(`${h.message}: ${h.letter} (${h.sound}) ${ARROW[h.dir] || ''}`);
  speak(h.sound);
};
$('restart').onclick = start;
$('next').onclick = () => {
  $('overlay').hidden = true;
  n++; localStorage.setItem('el-level', n);
  start();
};
$('lang').onchange = e => {
  lang = e.target.value;
  localStorage.setItem('el-lang', lang);
  loadLang();
};
$('nick').onchange = e => localStorage.setItem('el-nick', e.target.value);
$('animal').onchange = e => { localStorage.setItem('el-animal', e.target.value); render(); };
$('parent').onclick = () => {
  const pin = localStorage.getItem('el-pin');
  if (!pin) {
    const p = prompt('Crea PIN de padres (4 dígitos)');
    if (/^\d{4}$/.test(p || '')) localStorage.setItem('el-pin', p);
  } else if (prompt('PIN de padres') === pin) {
    alert(`Nivel ${n + 1}\nEstrellas privadas ${stars}\nSin anuncios ni ranking público.`);
  } else alert('PIN no válido');
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
loadLang();
