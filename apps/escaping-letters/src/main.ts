import './styles.css';
import { createLevel, tap, hint, score, levelFor, DIRS, spokenLetter, spelledWord, letterName, type LevelState, type Piece, type Dir } from './core';
import es from './i18n/es.json';
import en from './i18n/en.json';
import it from './i18n/it.json';
import fr from './i18n/fr.json';
import de from './i18n/de.json';
import pt from './i18n/pt.json';

interface Dict { speech: string; ui: Record<string, string>; words: { word: string; emoji: string }[] }
const DICTS: Record<string, Dict> = { es, en, it, fr, de, pt } as Record<string, Dict>;

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const APP_VERSION = 'v13 · 2026-12-28';
const ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' };
const COLORS = [['#ffd166','#ff9e00'],['#8ecae6','#4361ee'],['#ffb4a2','#ef476f'],['#b7e4c7','#06d6a0'],['#ffc8dd','#ff5d8f'],['#cdb4db','#7c3aed'],['#a2d2ff','#00b4d8'],['#f1c0e8','#b5179e']];
let n = +(localStorage.getItem('el-level') ?? 0) || 0;
let stars = +(localStorage.getItem('el-stars') ?? 0) || 0;
let lang = localStorage.getItem('el-lang') || 'es';
let dict: Dict | null = null;
let state: LevelState;
let hintStep = 0;
let hintPiece: string | null = null;
let busy = false;
let streak = 0;
const PRAISE: Record<string, string[]> = {
  es: ['¡Bien! 🎉','¡Eso es! ⭐','¡Genial! 🚀','¡Sigue así! 🌈','¡Bravo! 👏'],
  en: ['Well done! 🎉','That is it! ⭐','Great! 🚀','Keep going! 🌈','Bravo! 👏'],
};
const praise = (): string => ((PRAISE[lang] ?? PRAISE.es) as string[])[(streak - 1) % 5] as string;

$<HTMLInputElement>('nick').value = localStorage.getItem('el-nick') || '';
$<HTMLSelectElement>('animal').value = localStorage.getItem('el-animal') || '🦊';
$<HTMLSelectElement>('lang').value = lang;

// --- Sound: speech + tiny WebAudio pops (no assets) ---
let audioCtx: AudioContext | null = null;
const diagLog: string[] = [];
function diag(line: string): void {
  diagLog.push(`${new Date().toLocaleTimeString()} ${line}`);
  const el = $('diag');
  if (el && !el.hidden) el.textContent = diagLines();
}
function diagLines(): string {
  const voices = ('speechSynthesis' in window) ? (speechSynthesis.getVoices() || []) : [];
  const es = voices.filter(v => v.lang?.toLowerCase().startsWith('es'));
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  return [
    `Avraverse Escaping Letters ${APP_VERSION}`,
    `Modo: ${standalone ? 'app instalada' : 'navegador'}`,
    `Voz (speechSynthesis): ${'speechSynthesis' in window ? 'sí' : 'NO'}`,
    'Voces totales: ' + voices.length + ' · en español: ' + es.length +
      (es.length ? ` (${es.map(v => `${v.name} ${v.lang}`).join(', ')})` : ''),
    `AudioContext: ${audioCtx ? audioCtx.state : 'sin crear (toca un botón)'}`,
    `Service worker: ${navigator.serviceWorker?.controller ? 'activo' : 'sin control (recarga)'}`,
    ...diagLog.slice(-8),
  ].join('\n');
}
function unlockAudio(): void {
  try {
    audioCtx = audioCtx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const b = audioCtx.createBuffer(1, 1, 22050);
    const src = audioCtx.createBufferSource(); src.buffer = b;
    src.connect(audioCtx.destination); src.start(0);
  } catch {}
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
}
// First tap anywhere unlocks WebAudio + warms the voice list, inside the
// user gesture Android Chrome requires.
addEventListener('pointerdown', unlockAudio, { capture: true });
function beep(freq = 660, dur = 0.09, type: OscillatorType = 'sine', gain = 0.12, delay = 0): void {
  try {
    unlockAudio();
    if (!audioCtx) return;
    const t = audioCtx.currentTime + delay;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
const popSound = () => { beep(520, .08, 'triangle', .14); beep(880, .12, 'triangle', .14, .07); };
const winSound = () => [523, 659, 784, 1046].forEach((f, i) => { beep(f, .16, 'triangle', .15, i * .11); });
const thudSound = () => beep(160, .14, 'sine', .16);

function pickVoice(langTag: string): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices() || [];
  const base = (langTag.split('-')[0] as string).toLowerCase();
  const match = voices.filter(v => v.lang?.toLowerCase().startsWith(base));
  return match.find(v => v.lang?.toLowerCase() === langTag.toLowerCase() && v.localService)
    || match.find(v => v.localService) || match[0] || null;
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();

// Android Chrome bug: cancel() immediately before speak() can swallow the
// utterance silently. Only cancel when actually speaking, then wait a beat,
// resume() (Chrome pauses synthesis), pick a matching voice, and always
// show the spoken text visually as fallback.
let speakGen = 0;
function speak(text: string, { visual = '', rate = 0.72 }: { visual?: string; rate?: number } = {}): boolean {
  return speakQueue([text], { visual, rate });
}
// Speak a queue of short utterances one at a time, with a real pause between
// them. One long utterance ("libro. ele, i, be...") lets Android TTS clip the
// first letter name after the period; separate utterances cannot be clipped
// that way, and each letter gets its own slow, clear delivery.
function speakQueue(texts: string[], { visual = '', rate = 0.72, pauseMs = 260 }: { visual?: string; rate?: number; pauseMs?: number } = {}): boolean {
  const btn = $('speak');
  if (visual) $('msg').textContent = visual;
  if (!('speechSynthesis' in window)) {
    if (visual) $('msg').textContent = `${visual} (sin voz en este navegador)`;
    return false;
  }
  const gen = ++speakGen;
  const sayAt = (i: number): void => {
    if (gen !== speakGen || i >= texts.length) { btn?.classList.remove('speaking'); return; }
    const u = new SpeechSynthesisUtterance(texts[i] as string);
    u.lang = dict?.speech || 'es-ES';
    const v = pickVoice(u.lang); if (v) u.voice = v;
    u.rate = rate; u.pitch = 1.05; u.volume = 1;
    let started = false;
    u.onstart = () => { started = true; btn?.classList.add('speaking'); diag(`voz empezó: ${texts[i]}`); };
    u.onend = () => { diag(`voz terminó: ${texts[i]}`); setTimeout(() => sayAt(i + 1), pauseMs); };
    u.onerror = e => {
      diag(`voz ERROR ${e.error || ''}: ${texts[i]}`);
      if (!started) fallbackBeeps();
      setTimeout(() => sayAt(i + 1), pauseMs);
    };
    speechSynthesis.resume();
    speechSynthesis.speak(u);
    // Watchdog: if the engine never starts (no Spanish voice downloaded,
    // TTS disabled...), say so on screen and beep instead of silence.
    setTimeout(() => {
      if (gen === speakGen && !started && !speechSynthesis.speaking) {
        diag(`voz NO arrancó: ${texts[i]} — revisa Ajustes > Texto a voz, voz en español`);
        if (i === 0) fallbackBeeps();
      }
    }, 1800);
  };
  // Speak synchronously inside the tap gesture. The old 120+120ms
  // setTimeout chain could lose Android Chrome's user activation and the
  // utterance was dropped silently. Only after cancel() do we wait a beat
  // (cancel+speak same tick is swallowed), still inside the activation.
  if (speechSynthesis.speaking || speechSynthesis.pending) {
    speechSynthesis.cancel();
    setTimeout(() => sayAt(0), 80);
  } else sayAt(0);
  return true;
}

let lastFallback = 0;
function fallbackBeeps(): void {
  if (Date.now() - lastFallback < 3000) return;
  lastFallback = Date.now();
  [660, 880, 660].forEach((f, i) => { beep(f, .14, 'triangle', .16, i * .16); });
}
function speakLetter(letter: string): void {
  const name = letterName(letter, lang);
  speak(spokenLetter(letter, lang), { visual: `🔊 ${letter} — ${name}`, rate: 0.68 });
}

function speakWord(): void {
  const spelled = spelledWord(state.word, lang);
  // No beep here: it masked the first letter name. Word, then each letter
  // name as its own utterance, then the word again.
  speakQueue([`${state.word.toLowerCase()}.`, ...spelled.map(n => `${n}.`), `${state.word.toLowerCase()}.`],
    { visual: `🔊 ${state.word} — ${spelled.join(', ')}`, rate: 0.7, pauseMs: 320 });
  // Karaoke: light each slot in turn, works even if TTS is silent.
  [...document.querySelectorAll('.slot')].forEach((el, i) => {
    setTimeout(() => { el.classList.add('karaoke'); setTimeout(() => el.classList.remove('karaoke'), 520); }, 900 + i * 760);
  });
}

function loadLang(): void {
  dict = DICTS[lang] ?? DICTS.es ?? null;
  if (dict?.ui) {
    const ui = dict.ui;
    $('how').textContent = ui.how || '';
    $('speak').textContent = `🔊 ${ui.speak || 'Escuchar'}`;
    $('hint').textContent = `💡 ${ui.hint || 'Pista'}`;
    $('parent').textContent = ui.parents || 'Padres';
    $<HTMLInputElement>('nick').placeholder = ui.nick || 'Apodo';
    $('nick').setAttribute('aria-label', ui.nick || 'Apodo');
    $('animal').setAttribute('aria-label', ui.animal || 'Animal');
    $('lang').setAttribute('aria-label', ui.lang || 'Idioma');
    $('restart').setAttribute('aria-label', ui.retry || 'Reintentar');
    $('restart').title = ui.retry || 'Reintentar';
    if (ui.privacy) $('privacy').textContent = ui.privacy;
    $('testSound').textContent = `🔊 ${ui.testSound || 'Probar sonido'}`;
    $('next').textContent = ui.next || 'Siguiente';
    document.documentElement.lang = lang;
  }
  start();
}

function start(): void {
  const words = dict?.words?.length ? dict.words : undefined;
  const [word, pic] = levelFor(n, words);
  state = createLevel(word, n + 1, pic);
  hintStep = 0; hintPiece = null;
  render(dict?.ui?.how || 'Cada color es UNA letra. Tocá la cabeza grande con flecha: sale si el camino está libre.');
}

function tileFor(piece: Piece, x: number, y: number): { isHead: boolean; sides: string } | null {
  const idx = piece.path.findIndex(([cx, cy]) => cx === x && cy === y);
  if (idx < 0) return null;
  const isHead = idx === piece.path.length - 1;
  const links: [number, number][] = [];
  if (idx > 0) links.push(piece.path[idx - 1] as [number, number]);
  if (idx < piece.path.length - 1) links.push(piece.path[idx + 1] as [number, number]);
  const sides = links.map(([lx, ly]) =>
    lx < x ? 'l' : lx > x ? 'r' : ly < y ? 't' : 'b').join('');
  return { isHead, sides };
}

function render(msg = ''): void {
  $('avatar').textContent = $<HTMLSelectElement>('animal').value;
  $('level').textContent = `${dict?.ui?.level || 'Nivel'} ${n + 1}`;
  $('stars').textContent = `⭐ ${stars}`;
  $('picture').textContent = state.picture;
  $('slots').innerHTML = [...state.word].map((c,i)=>`<span class="slot${i<state.next?' filled':i===state.next?' current':''}">${i<state.next?c:'?'}</span>`).join('');
  $('boardPic').textContent = state.picture;
  (document.querySelector('.board-wrap') as HTMLElement).style.setProperty('--reveal', String(state.next/state.word.length));
  $('msg').textContent = msg;
  $('progressBar').style.width = `${state.next / state.word.length * 100}%`;
  const board = $('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${state.rows}, 1fr)`;
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const piece = state.pieces.find(p => p.path.some(([cx, cy]) => cx === x && cy === y));
      const cell = document.createElement(piece ? 'button' : 'div');
      cell.className = `cell${piece ? ' tile' : ' empty'}`;
      if (piece) {
        const t = tileFor(piece, x, y) as { isHead: boolean; sides: string };
        cell.dataset.piece = piece.id;
        const [c1,c2]=COLORS[piece.order % COLORS.length] as [string, string];cell.style.setProperty('--c1',c1);cell.style.setProperty('--c2',c2);
        cell.classList.toggle('head', t.isHead);
        cell.classList.toggle('hint', hintPiece === piece.id);
        cell.classList.toggle('next-piece', piece.order === state.next);
        cell.dataset.sides = t.sides;
        cell.setAttribute('aria-label', `Letra ${piece.letter}${t.isHead ? `, cabeza, sale hacia ${piece.dir}` : ''}`);
        const tail = piece.path[0] as [number, number];
        const isTail = tail[0] === x && tail[1] === y;
        cell.classList.toggle('body-tile', !t.isHead);
        cell.innerHTML = t.isHead
          ? `<span class="letter">${piece.letter}</span><span class="arrow">${ARROW[piece.dir]}</span><span class="critter">${piece.animal}</span><span class="order">${piece.order + 1}</span>`
          : isTail ? `<span class="tail-letter">${piece.letter}</span>`
          : `<span class="dot">•</span>`;
        cell.onclick = () => onTap(piece);
      }
      board.append(cell);
    }
  }
}

function onTap(piece: Piece): void {
  if (busy) return;
  speakLetter(piece.letter);
  const r = tap(state, piece.id);
  if (!r.ok) {
    streak = 0; thudSound();
    state = r.state;
    render(r.reason === 'blocked'
      ? (dict?.ui?.blocked || 'Ese camino está bloqueado. Piensa el orden.')
      : (dict?.ui?.wrong || 'Esa letra va después. Sin prisa.'));
    document.querySelectorAll(`[data-piece="${piece.id}"]`)
      .forEach(el => { el.classList.add('shake'); });
    return;
  }
  // Slide the whole letter-path out along its escape direction, then remove.
  busy = true; streak++; setTimeout(popSound, 650);
  if (navigator.vibrate) navigator.vibrate(25);
  const [dx, dy] = DIRS[piece.dir];
  document.querySelectorAll<HTMLElement>(`[data-piece="${piece.id}"]`).forEach(el => {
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
      localStorage.setItem('el-stars', String(stars));
      $('ovPic').textContent = state.picture;
      $('ovText').textContent = `${dict?.ui?.win || '¡Muy bien! Escribiste'} ${state.word} ${'⭐'.repeat(s)}`;
      $('overlay').hidden = false; confetti(); winSound();
      speak(state.word.toLowerCase());
    }
    render(state.done ? '' : `🔊 ${piece.letter} — ${letterName(piece.letter, lang)} · ${praise()}${lang === 'en' ? ' Which one is next?' : ' ¿Cuál sigue?'}`);
    if (!state.done) $('picture').classList.add('bounce');
    busy = false;
  }, 400);
}

function confetti(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box=$('confetti'); box.innerHTML='';
  const bits: string[] = ['⭐','🎉','✨','🟡','🔵','🟣','🟢'];
  for(let i=0;i<60;i++){const s=document.createElement('span');s.textContent=bits[i%bits.length] as string;
    s.style.left=`${Math.random()*100}vw`;s.style.animationDelay=`${Math.random()*.5}s`;
    s.style.fontSize=`${14+Math.random()*22}px`;box.append(s);}
  setTimeout(()=>box.innerHTML='',3200);
}
$('speak').onclick = speakWord;
$('hint').onclick = () => {
  const h = hint(state, hintStep++);
  state.hints++;
  hintPiece = h.pieceId ?? null;
  const dirNames: Record<string, Record<string, string>> = {es:{up:'arriba',down:'abajo',left:'izquierda',right:'derecha'},en:{up:'up',down:'down',left:'left',right:'right'}};
  const dirName = (h.dir && dirNames[lang]?.[h.dir]) || h.dir || '';
  render(lang === 'en'
    ? `💡 Hint: tap the letter ${h.letter} (${letterName(h.letter, lang)}), number ${state.next + 1}. It is glowing and leaves ${dirName} ${h.dir ? ARROW[h.dir] : ''}`
    : `💡 Pista: toca la letra ${h.letter} (${letterName(h.letter, lang)}), número ${state.next + 1}. Está brillando y sale hacia ${dirName} ${h.dir ? ARROW[h.dir] : ''}`);
  speak(spokenLetter(h.letter, lang), { rate: 0.68 });
};
$('restart').onclick = start;
$('next').onclick = () => {
  $('overlay').hidden = true;
  n++; localStorage.setItem('el-level', String(n));
  start();
};
$<HTMLSelectElement>('lang').onchange = e => {
  lang = (e.target as HTMLSelectElement).value;
  localStorage.setItem('el-lang', lang);
  loadLang();
};
$<HTMLInputElement>('nick').onchange = e => localStorage.setItem('el-nick', (e.target as HTMLInputElement).value);
$<HTMLSelectElement>('animal').onchange = e => { localStorage.setItem('el-animal', (e.target as HTMLSelectElement).value); render(); };
$('parent').onclick = () => {
  const pin = localStorage.getItem('el-pin');
  if (!pin) {
    const p = prompt('Crea PIN de padres (4 dígitos)');
    if (/^\d{4}$/.test(p || '')) localStorage.setItem('el-pin', p as string);
  } else if (prompt('PIN de padres') === pin) {
    showDiag();
  } else alert('PIN no válido');
};
function showDiag(): void {
  const el = $('diag'); el.hidden = false; el.textContent = diagLines();
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('testSound').onclick = () => {
  unlockAudio();
  showDiag();
  diag('prueba: pitidos + voz');
  [523, 659, 784].forEach((f, i) => { beep(f, .16, 'triangle', .16, i * .18); });
  setTimeout(() => speak(lang === 'en' ? 'Hello. I am the letter el.' : 'Hola. Soy la letra ele.', { rate: 0.8 }), 650);
  setTimeout(showDiag, 900);
};
$('version').textContent = `Avraverse Escaping Letters ${APP_VERSION}`;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
loadLang();
