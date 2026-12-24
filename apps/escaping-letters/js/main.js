import { generateLevel, tap, isPathClear, DIRS } from './game.js';

const CRITTERS = ['🐸', '🐥', '🐢', '🐞', '🐰', '🐹', '🐧', '🦔'];
const ARROW_ROT = { U: -90, R: 0, D: 90, L: 180 };
const $ = s => document.querySelector(s);

const store = {
  get(k, d) { try { const v = localStorage.getItem('lqe.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lqe.' + k, JSON.stringify(v)); } catch { /* no storage: carry on */ } },
};

let index, pack, lang, levelNo, state, hearts, busy = false;

async function loadPack(code) {
  const res = await fetch(`i18n/${code}.json`);
  if (!res.ok) throw new Error('Could not load the language ' + code);
  return res.json();
}

function pickLang() {
  const saved = store.get('lang', null);
  if (saved && index.available.includes(saved)) return saved;
  const nav = (navigator.language || '').slice(0, 2).toLowerCase();
  return index.available.includes(nav) ? nav : index.default;
}

function t(key) { return pack.ui[key] ?? key; }

function renderStatic() {
  document.documentElement.lang = lang;
  document.title = t('title');
  $('#title').textContent = t('title');
  $('#how').textContent = t('how');
  $('#privacy').textContent = t('privacy');
  $('#langLabel').textContent = t('lang');
  $('#speak').textContent = '🔊'; $('#speak').setAttribute('aria-label', t('speak')); $('#speak').title = t('speak');
}

function startLevel() {
  const entry = pack.words[levelNo % pack.words.length];
  const lvl = generateLevel(entry.word, 1000 + levelNo * 7 + entry.word.length);
  state = { word: entry.word, size: lvl.size, pieces: lvl.pieces, pos: 0, emoji: entry.emoji };
  hearts = 3; busy = false;
  $('#emoji').textContent = entry.emoji;
  $('#levelNo').textContent = `${t('level')} ${levelNo + 1}`;
  $('#msg').textContent = ''; $('#msg').className = 'msg';
  $('#overlay').hidden = true;
  renderSlots(); renderHearts(); renderBoard();
}

function renderSlots() {
  const box = $('#slots'); box.innerHTML = '';
  [...state.word].forEach((ch, i) => {
    const s = document.createElement('span');
    s.className = 'slot' + (i < state.pos ? ' filled' : '') + (i === state.pos ? ' next' : '');
    s.textContent = i < state.pos ? ch.toUpperCase() : '';
    box.appendChild(s);
  });
}

function renderHearts() { $('#hearts').textContent = '❤️'.repeat(hearts) + '🤍'.repeat(3 - hearts); }

function renderBoard() {
  const board = $('#board');
  board.style.setProperty('--n', state.size);
  board.innerHTML = '';
  for (let i = 0; i < state.size * state.size; i++) {
    const cell = document.createElement('div'); cell.className = 'cell';
    cell.style.gridRow = Math.floor(i / state.size) + 1; cell.style.gridColumn = (i % state.size) + 1;
    board.appendChild(cell);
  }
  for (const p of state.pieces) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'piece';
    el.style.gridRow = p.r + 1; el.style.gridColumn = p.c + 1;
    el.setAttribute('aria-label', p.letter.toUpperCase());
    el.innerHTML = `<span class="critter">${CRITTERS[p.idx % CRITTERS.length]}</span>
      <span class="letter">${p.letter.toUpperCase()}</span>
      <span class="nose" style="transform:rotate(${ARROW_ROT[p.dir]}deg)"><i></i></span>`;
    el.addEventListener('click', () => onTap(p, el));
    p.el = el;
    board.appendChild(el);
  }
}

function say(text, cls) { const m = $('#msg'); m.textContent = text; m.className = 'msg ' + (cls || ''); }

let ac = null;
function beep(freq, dur = 0.12, type = 'sine') {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    const n = ac.currentTime; g.gain.setValueAtTime(0.15, n); g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    o.start(n); o.stop(n + dur + 0.02);
  } catch { /* no audio */ }
}

function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text); u.lang = pack.speech; u.rate = 0.85;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* no speech */ }
}

function onTap(p, el) {
  if (busy) return;
  const res = tap(state, p);
  if (res === 'escape') {
    busy = true; beep(660 + state.pos * 60);
    const [dr, dc] = DIRS[p.dir];
    el.style.setProperty('--dx', dc * 120 + 'vw'); el.style.setProperty('--dy', dr * 120 + 'vh');
    el.classList.add('escape');
    renderSlots(); say('');
    setTimeout(() => { el.remove(); busy = false; if (state.pos === state.word.length) win(); else hint(); }, 380);
  } else if (res === 'blocked') {
    beep(220, 0.1, 'square'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    say(t('blocked'));
  } else if (res === 'trap') {
    beep(330, 0.1, 'triangle'); say(`${t('trap')} ${p.letter.toUpperCase()}`);
  } else {
    hearts -= 1; renderHearts(); beep(160, 0.2, 'sawtooth');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    say(t('wrong'), 'bad');
    if (hearts <= 0) setTimeout(() => showOverlay(false), 500);
  }
}

// Gentle hint: if the next letter is free, make it pulse a little
function hint() {
  for (const q of state.pieces) q.el && q.el.classList.remove('pulse');
  const need = state.word[state.pos];
  const free = state.pieces.find(q => q.letter === need && isPathClear(state.size, state.pieces, q));
  if (free && free.el) setTimeout(() => free.el.classList.add('pulse'), 2500);
}

function win() {
  beep(880, 0.15); setTimeout(() => beep(1175, 0.3), 160);
  speak(state.word);
  levelNo += 1; store.set('level', levelNo);
  showOverlay(true);
}

function showOverlay(ok) {
  $('#overlay').hidden = false;
  $('#ovEmoji').textContent = ok ? state.emoji : '💫';
  $('#ovText').textContent = ok ? `${t('win')}: ${state.word.toUpperCase()}` : t('lost');
  $('#ovBtn').textContent = ok ? t('next') : t('retry');
  $('#ovBtn').onclick = () => { if (!ok) {/* same level */} startLevel(); };
}

async function setLang(code) {
  lang = code; store.set('lang', code);
  pack = await loadPack(code);
  levelNo = store.get('level', 0);
  renderStatic(); startLevel();
}

async function boot() {
  index = await (await fetch('i18n/index.json')).json();
  const sel = $('#lang');
  for (const code of index.available) {
    const p = await loadPack(code);
    const o = document.createElement('option'); o.value = code; o.textContent = p.name; sel.appendChild(o);
  }
  lang = pickLang(); sel.value = lang;
  sel.addEventListener('change', () => setLang(sel.value));
  $('#speak').addEventListener('click', () => speak(state.word));
  $('#restart').addEventListener('click', () => startLevel());
  await setLang(lang);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot().catch(err => { document.body.insertAdjacentHTML('beforeend', `<p class="err">${err.message}</p>`); });
