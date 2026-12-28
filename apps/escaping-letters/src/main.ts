import './styles.css';
import { formatDeployTime } from '@avraverse/platform/build-info';
import {
  browserLanguages,
  draftFromBrowser,
  isProfileAvatar,
  isProfileLanguage,
  loadProfile,
  matchProfileLanguage,
  saveProfile,
  type AvraverseProfile,
  type ProfileDraft,
} from '@avraverse/platform/profile';
import { createPackLevel, packFor, currentWord, completedWord, tap, hint, score, DIRS, spokenLetter, spelledWord, letterName, validNextPieces, blockedWordsFor, WORDS, LEVEL_SNAPSHOT_VERSION, parseLevelSnapshot, type LevelState, type Piece, type Dir, type WordEntry } from './core';
import { pictureMarkup, setPicture } from './pictures';
import { applyKaraokeCue, clearKaraoke, listenSpeechPlan, type KaraokeCue } from './karaoke';
import { closeProfileModal, copyFromDict, hideWelcome, openProfileModal, renderProfilePill, showWelcome } from './profile-ui';
import es from './i18n/es.json';
import en from './i18n/en.json';
import it from './i18n/it.json';
import fr from './i18n/fr.json';
import de from './i18n/de.json';
import pt from './i18n/pt.json';

interface Dict { speech: string; ui: Record<string, string>; words: { word: string; emoji: string }[] }
const DICTS: Record<string, Dict> = { es, en, it, fr, de, pt } as Record<string, Dict>;

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const APP_VERSION = 'v28';
const HISTORY_KEY = 'el-word-history';
const SNAPSHOT_KEY = 'el-level-state';
const versionStamp = (): string =>
  `Avraverse Escaping Letters ${APP_VERSION} · ${formatDeployTime(__BUILD_INFO__.deployedAt, lang)} · ${__BUILD_INFO__.version}`;
const ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' };
// Maximally separated hues so young kids can tell words apart. No teal/blue
// or red/orange pairs.
const COLORS = [['#e11d48','#9f1239'],['#1d4ed8','#1e3a8a'],['#047857','#064e3b'],['#d97706','#92400e'],['#6d28d9','#4c1d95'],['#c026d3','#86198f'],['#334155','#0f172a']];
let n = +(localStorage.getItem('el-level') ?? 0) || 0;
let stars = +(localStorage.getItem('el-stars') ?? 0) || 0;
const preferredLanguages = browserLanguages(navigator.languages, navigator.language);
let profile: AvraverseProfile | null = loadProfile();
let lang = profile?.language || matchProfileLanguage(preferredLanguages);
let dict: Dict | null = null;
let gameStarted = false;
let state: LevelState;
let wordHintCount = 0;
let revealedWord = false;
let hintPiece: string | null = null;
let busy = false;
let streak = 0;
const PRAISE: Record<string, string[]> = {
  es: ['¡Bien! 🎉','¡Eso es! ⭐','¡Genial! 🚀','¡Sigue así! 🌈','¡Bravo! 👏'],
  en: ['Well done! 🎉','That is it! ⭐','Great! 🚀','Keep going! 🌈','Bravo! 👏'],
  it: ['Bene! 🎉','Esatto! ⭐','Fantastico! 🚀','Continua così! 🌈','Bravo! 👏'],
  fr: ['Bien ! 🎉',"C'est ça ! ⭐",'Génial ! 🚀','Continue comme ça ! 🌈','Bravo ! 👏'],
  de: ['Gut gemacht! 🎉','Genau! ⭐','Toll! 🚀','Weiter so! 🌈','Bravo! 👏'],
  pt: ['Muito bem! 🎉','É isso! ⭐','Genial! 🚀','Continua assim! 🌈','Bravo! 👏'],
};
const NEXT_Q: Record<string, string> = {
  es: '¿Cuál sigue?', en: 'Which one is next?', it: 'Quale viene dopo?',
  fr: 'Laquelle vient ensuite ?', de: 'Welcher kommt als Nächstes?', pt: 'Qual vem a seguir?',
};
const praise = (): string => ((PRAISE[lang] ?? PRAISE.es) as string[])[(streak - 1) % 5] as string;

const migrateLegacyProfile = (): AvraverseProfile | null => {
  const legacyNick = localStorage.getItem('el-nick');
  const legacyAnimal = localStorage.getItem('el-animal');
  const legacyLang = localStorage.getItem('el-lang');
  if (!legacyNick && !legacyAnimal && !legacyLang) return null;
  const draft = draftFromBrowser(preferredLanguages);
  return saveProfile({
    nickname: legacyNick || draft.nickname,
    avatar: isProfileAvatar(legacyAnimal) ? legacyAnimal : draft.avatar,
    language: isProfileLanguage(legacyLang) ? legacyLang : draft.language,
  });
};
if (!profile) profile = migrateLegacyProfile();
if (profile) lang = profile.language;


// Diagnostic + PIN labels in every app language (were Spanish-only).
const DIAG: Record<string, Record<string, string>> = {
  es: { mode:'Modo', installed:'app instalada', browser:'navegador', voice:'Voz (speechSynthesis)', yes:'sí', voices:'Voces totales', inLang:'en este idioma', audio:'AudioContext', notCreated:'sin crear (toca un botón)', sw:'Service worker', active:'activo', noControl:'sin control (recarga)', started:'voz empezó', ended:'voz terminó', error:'voz ERROR', noStart:'voz NO arrancó', recorded:'audio grabado', test:'prueba: pitidos + letra grabada', noVoice:'sin voz en este navegador, uso audio grabado' },
  en: { mode:'Mode', installed:'installed app', browser:'browser', voice:'Voice (speechSynthesis)', yes:'yes', voices:'Total voices', inLang:'in this language', audio:'AudioContext', notCreated:'not created (tap a button)', sw:'Service worker', active:'active', noControl:'not controlling (reload)', started:'voice started', ended:'voice ended', error:'voice ERROR', noStart:'voice did NOT start', recorded:'recorded audio', test:'test: beeps + recorded letter', noVoice:'no voice in this browser, using recorded audio' },
  it: { mode:'Modalità', installed:'app installata', browser:'browser', voice:'Voce (speechSynthesis)', yes:'sì', voices:'Voci totali', inLang:'in questa lingua', audio:'AudioContext', notCreated:'non creato (tocca un pulsante)', sw:'Service worker', active:'attivo', noControl:'senza controllo (ricarica)', started:'voce iniziata', ended:'voce finita', error:'voce ERRORE', noStart:'voce NON iniziata', recorded:'audio registrato', test:'prova: bip + lettera registrata', noVoice:'nessuna voce in questo browser, uso audio registrato' },
  fr: { mode:'Mode', installed:'app installée', browser:'navigateur', voice:'Voix (speechSynthesis)', yes:'oui', voices:'Voix totales', inLang:'dans cette langue', audio:'AudioContext', notCreated:'non créé (touche un bouton)', sw:'Service worker', active:'actif', noControl:'sans contrôle (recharge)', started:'voix commencée', ended:'voix terminée', error:'voix ERREUR', noStart:'voix NON commencée', recorded:'audio enregistré', test:'test : bips + lettre enregistrée', noVoice:'aucune voix dans ce navigateur, audio enregistré' },
  de: { mode:'Modus', installed:'installierte App', browser:'Browser', voice:'Stimme (speechSynthesis)', yes:'ja', voices:'Stimmen gesamt', inLang:'in dieser Sprache', audio:'AudioContext', notCreated:'nicht erstellt (Button tippen)', sw:'Service worker', active:'aktiv', noControl:'ohne Kontrolle (neu laden)', started:'Stimme gestartet', ended:'Stimme beendet', error:'Stimme FEHLER', noStart:'Stimme NICHT gestartet', recorded:'aufgenommenes Audio', test:'Test: Pieptöne + aufgenommener Buchstabe', noVoice:'keine Stimme in diesem Browser, aufgenommenes Audio' },
  pt: { mode:'Modo', installed:'app instalada', browser:'navegador', voice:'Voz (speechSynthesis)', yes:'sim', voices:'Vozes totais', inLang:'neste idioma', audio:'AudioContext', notCreated:'não criado (toque num botão)', sw:'Service worker', active:'ativo', noControl:'sem controle (recarregue)', started:'voz começou', ended:'voz terminou', error:'voz ERRO', noStart:'voz NÃO começou', recorded:'áudio gravado', test:'teste: bips + letra gravada', noVoice:'sem voz neste navegador, usando áudio gravado' },
};
const dlabel = (k: string): string => (DIAG[lang] ?? DIAG.en)?.[k] ?? k;
const PIN_T: Record<string, Record<string, string>> = {
  es: { title:'Zona de padres', explain:'Sin cuenta y sin nube: el PIN vive solo en este dispositivo (guardado con hash, nunca se envía). Sirve para que los peques no entren a los ajustes. Si lo olvidas, borra los datos del sitio en el navegador y crea uno nuevo.', create:'Crea un PIN de 4 dígitos', enter:'Escribe tu PIN', confirm:'Repite el PIN', save:'Guardar PIN', unlock:'Entrar', cancel:'Cancelar', change:'Cambiar PIN', reset:'Borrar PIN', close:'Cerrar', wrong:'PIN no válido', mismatch:'Los PIN no coinciden', digits:'4 dígitos', unlocked:'Zona de padres abierta', newPin:'PIN nuevo de 4 dígitos' },
  en: { title:'Parents area', explain:'No account and no cloud: the PIN lives only on this device (stored hashed, never sent anywhere). It keeps little hands out of the settings. If you forget it, clear this site\u2019s data in the browser and create a new one.', create:'Create a 4-digit PIN', enter:'Enter your PIN', confirm:'Repeat the PIN', save:'Save PIN', unlock:'Unlock', cancel:'Cancel', change:'Change PIN', reset:'Remove PIN', close:'Close', wrong:'Wrong PIN', mismatch:'PINs do not match', digits:'4 digits', unlocked:'Parents area unlocked', newPin:'New 4-digit PIN' },
  it: { title:'Area genitori', explain:'Nessun account e nessun cloud: il PIN vive solo su questo dispositivo (salvato con hash, mai inviato). Tiene i piccoli fuori dalle impostazioni. Se lo dimentichi, cancella i dati del sito nel browser e creane uno nuovo.', create:'Crea un PIN di 4 cifre', enter:'Scrivi il PIN', confirm:'Ripeti il PIN', save:'Salva PIN', unlock:'Entra', cancel:'Annulla', change:'Cambia PIN', reset:'Elimina PIN', close:'Chiudi', wrong:'PIN non valido', mismatch:'I PIN non coincidono', digits:'4 cifre', unlocked:'Area genitori aperta', newPin:'Nuovo PIN di 4 cifre' },
  fr: { title:'Espace parents', explain:'Pas de compte et pas de cloud : le PIN vit uniquement sur cet appareil (stocké haché, jamais envoyé). Il garde les petites mains hors des réglages. Si tu l\u2019oublies, efface les données du site dans le navigateur et crées-en un nouveau.', create:'Crée un PIN de 4 chiffres', enter:'Écris ton PIN', confirm:'Répète le PIN', save:'Enregistrer le PIN', unlock:'Entrer', cancel:'Annuler', change:'Changer le PIN', reset:'Supprimer le PIN', close:'Fermer', wrong:'PIN invalide', mismatch:'Les PIN ne correspondent pas', digits:'4 chiffres', unlocked:'Espace parents ouvert', newPin:'Nouveau PIN de 4 chiffres' },
  de: { title:'Elternbereich', explain:'Kein Konto und keine Cloud: Die PIN lebt nur auf diesem Gerät (gehasht gespeichert, wird nie gesendet). Sie hält kleine Hände von den Einstellungen fern. Wenn du sie vergisst, lösche die Websitedaten im Browser und erstelle eine neue.', create:'Erstelle eine 4-stellige PIN', enter:'PIN eingeben', confirm:'PIN wiederholen', save:'PIN speichern', unlock:'Öffnen', cancel:'Abbrechen', change:'PIN ändern', reset:'PIN löschen', close:'Schließen', wrong:'Falsche PIN', mismatch:'PINs stimmen nicht überein', digits:'4 Ziffern', unlocked:'Elternbereich offen', newPin:'Neue 4-stellige PIN' },
  pt: { title:'Área dos pais', explain:'Sem conta e sem nuvem: o PIN vive só neste dispositivo (guardado com hash, nunca é enviado). Mantém as mãozinhas fora das definições. Se o esquecer, apague os dados do site no navegador e crie um novo.', create:'Crie um PIN de 4 dígitos', enter:'Escreva o PIN', confirm:'Repita o PIN', save:'Guardar PIN', unlock:'Entrar', cancel:'Cancelar', change:'Mudar PIN', reset:'Apagar PIN', close:'Fechar', wrong:'PIN inválido', mismatch:'Os PIN não coincidem', digits:'4 dígitos', unlocked:'Área dos pais aberta', newPin:'Novo PIN de 4 dígitos' },
};
const pinT = (k: string): string => (PIN_T[lang] ?? PIN_T.en)?.[k] ?? k;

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
  const base = (dict?.speech || 'es-ES').split('-')[0]?.toLowerCase();
  const inLang = voices.filter(v => v.lang?.toLowerCase().startsWith(base as string));
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  return [
    versionStamp(),
    `${dlabel('mode')}: ${standalone ? dlabel('installed') : dlabel('browser')}`,
    `${dlabel('voice')}: ${'speechSynthesis' in window ? dlabel('yes') : 'NO'}`,
    `${dlabel('voices')}: ${voices.length} · ${dlabel('inLang')}: ${inLang.length}` +
      (inLang.length ? ` (${inLang.map(v => `${v.name} ${v.lang}`).join(', ')})` : ''),
    `${dlabel('audio')}: ${audioCtx ? audioCtx.state : dlabel('notCreated')}`,
    `${dlabel('sw')}: ${navigator.serviceWorker?.controller ? dlabel('active') : dlabel('noControl')}`,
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
let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
// Voices often arrive late (voiceschanged) or never (0 voices on Fabio's
// phone). Wait for them with a timeout, retry getVoices, then fall back to
// recorded letter clips instead of silence.
function ensureVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const now = speechSynthesis.getVoices() || [];
  if (now.length) return Promise.resolve(now);
  voicesReady ??= new Promise(resolve => {
    const done = (): void => resolve(speechSynthesis.getVoices() || []);
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, timeoutMs);
  });
  return voicesReady.then(v => { if (!v.length) voicesReady = null; return v; });
}
if ('speechSynthesis' in window) {
  speechSynthesis.addEventListener('voiceschanged', () => {
    diag(`${dlabel('voices')}: ${(speechSynthesis.getVoices() || []).length}`);
  });
  void ensureVoices(3000);
}
const clipCache = new Map<string, AudioBuffer>();
const wordClipCache = new Map<string, AudioBuffer>();
let listenGen = 0;
const activeClipStops = new Set<() => void>();
function stopActiveClips(): void {
  for (const stop of [...activeClipStops]) stop();
  activeClipStops.clear();
}
async function decodeLetterClip(letter: string, useLang = lang): Promise<AudioBuffer | null> {
  unlockAudio();
  if (!audioCtx) return null;
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  const { loadLetterAudio } = await import('./letter-audio');
  const b64 = (await loadLetterAudio(useLang))[letter.toUpperCase()];
  if (!b64) return null;
  const key = `${useLang}:${letter.toUpperCase()}`;
  let buf = clipCache.get(key);
  if (!buf) {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    buf = await audioCtx.decodeAudioData(bytes.buffer as ArrayBuffer);
    clipCache.set(key, buf);
  }
  return buf;
}
async function decodeWordClip(word: string): Promise<AudioBuffer | null> {
  unlockAudio();
  if (!audioCtx) return null;
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  const key = `${lang}:${word.toUpperCase()}`;
  const cached = wordClipCache.get(key);
  if (cached) return cached;
  const mod = lang === 'en' ? await import('./audio/words-en') : lang === 'it' ? await import('./audio/words-it') : lang === 'fr' ? await import('./audio/words-fr') : lang === 'de' ? await import('./audio/words-de') : lang === 'pt' ? await import('./audio/words-pt') : await import('./audio/words-es');
  const b64 = mod?.WORD_AUDIO[word.toUpperCase()];
  if (!b64) return null;
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const buf = await audioCtx.decodeAudioData(bytes.buffer as ArrayBuffer);
  wordClipCache.set(key, buf);
  return buf;
}
function playDecodedClip(buf: AudioBuffer, gen: number, hooks: { onStart?: () => void; onEnd?: () => void } = {}): Promise<void> {
  return new Promise(resolve => {
    if (!audioCtx || gen !== listenGen) { resolve(); return; }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      activeClipStops.delete(stop);
      hooks.onEnd?.();
      resolve();
    };
    const stop = (): void => {
      try { src.stop(); } catch { /* already stopped */ }
      finish();
    };
    activeClipStops.add(stop);
    src.onended = finish;
    hooks.onStart?.();
    src.start();
    // Safety net if the engine never fires ended: match the decoded duration.
    setTimeout(finish, Math.max(0, buf.duration * 1000));
  });
}
async function playLetterClip(letter: string, useLang = lang): Promise<number> {
  try {
    const buf = await decodeLetterClip(letter, useLang);
    if (!buf || !audioCtx) return 0;
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    src.connect(audioCtx.destination); src.start();
    diag(`${dlabel('recorded')} [${useLang}]: ${letter}`);
    return buf.duration;
  } catch { return 0; }
}
const preloadPending = new Set<string>();
// v21: first letter was out of sync: lazy chunk + decode happened AFTER tap.
// Preload/decode current word clips on render so tap audio starts instantly.
function preloadLetterClips(letters: string[]): void {
  if (!hasRecorded()) return;
  for (const letter of letters) {
    const key = `${lang}:${letter.toUpperCase()}`;
    if (clipCache.has(key) || preloadPending.has(key)) continue;
    preloadPending.add(key);
    void (async () => {
      try {
        unlockAudio(); if (!audioCtx) return;
        const { loadLetterAudio } = await import('./letter-audio');
        const b64 = (await loadLetterAudio(lang))[letter.toUpperCase()];
        if (!b64) return;
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        clipCache.set(key, await audioCtx.decodeAudioData(bytes.buffer as ArrayBuffer));
      } catch {} finally { preloadPending.delete(key); }
    })();
  }
}
async function playWordClip(word: string, recordedOnly = false): Promise<number> {
  try {
    const buf = await decodeWordClip(word);
    if (!buf || !audioCtx) {
      if (!recordedOnly) speak(word.toLowerCase(), { rate: 0.72 });
      return 0;
    }
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    src.connect(audioCtx.destination); src.start();
    diag(`${dlabel('recorded')} [${lang}]: ${word}`);
    return buf.duration;
  } catch { return 0; }
}
function cueIfCurrent(gen: number, cue: KaraokeCue, phase: 'start' | 'end'): void {
  if (gen !== listenGen) return;
  applyKaraokeCue(cue, phase);
}
async function playListenClips(word: string, gen: number): Promise<void> {
  const letters = [...word];
  const opening = await decodeWordClip(word);
  if (gen !== listenGen) return;
  if (opening) {
    diag(`${dlabel('recorded')} [${lang}]: ${word}`);
    await playDecodedClip(opening, gen, {
      onStart: () => cueIfCurrent(gen, { kind: 'word' }, 'start'),
      onEnd: () => cueIfCurrent(gen, { kind: 'word' }, 'end'),
    });
  }
  for (const [index, letter] of letters.entries()) {
    if (gen !== listenGen) return;
    const buf = await decodeLetterClip(letter);
    if (gen !== listenGen) return;
    if (!buf) continue;
    diag(`${dlabel('recorded')} [${lang}]: ${letter}`);
    await playDecodedClip(buf, gen, {
      onStart: () => cueIfCurrent(gen, { kind: 'letter', index }, 'start'),
      onEnd: () => cueIfCurrent(gen, { kind: 'letter', index }, 'end'),
    });
  }
  if (gen !== listenGen) return;
  const closing = await decodeWordClip(word);
  if (gen !== listenGen) return;
  if (closing) {
    diag(`${dlabel('recorded')} [${lang}]: ${word}`);
    await playDecodedClip(closing, gen, {
      onStart: () => cueIfCurrent(gen, { kind: 'word' }, 'start'),
      onEnd: () => cueIfCurrent(gen, { kind: 'word' }, 'end'),
    });
  } else {
    cueIfCurrent(gen, { kind: 'word' }, 'end');
  }
}
async function playCompletedWord(word: string, letterDur: number): Promise<void> {
  document.documentElement.dataset.completedWord = word;
  document.documentElement.dataset.wordClip = 'waiting-letter';
  await new Promise(r => setTimeout(r, letterDur ? letterDur * 1000 + 180 : 280));
  document.documentElement.dataset.wordClip = 'playing';
  const wordDur = await playWordClip(word, true);
  await new Promise(r => setTimeout(r, wordDur ? wordDur * 1000 + 80 : 0));
  document.documentElement.dataset.wordClip = 'done';
}
const hasRecorded = (): boolean => ['es','en','it','fr','de','pt'].includes(lang);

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
type SpeakItem = string | { text: string; onStart?: () => void; onEnd?: () => void };
function speakItemText(item: SpeakItem): string {
  return typeof item === 'string' ? item : item.text;
}
function speakQueue(texts: SpeakItem[], { visual = '', rate = 0.72, pauseMs = 260 }: { visual?: string; rate?: number; pauseMs?: number } = {}): boolean {
  const btn = $('speak');
  if (visual) $('msg').textContent = visual;
  if (!('speechSynthesis' in window)) {
    if (visual) $('msg').textContent = `${visual} (${dlabel('noVoice')})`;
    return false;
  }
  const gen = ++speakGen;
  const sayAt = (i: number): void => {
    if (gen !== speakGen || i >= texts.length) { btn?.classList.remove('speaking'); return; }
    const item = texts[i] as SpeakItem;
    const text = speakItemText(item);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = dict?.speech || 'es-ES';
    const v = pickVoice(u.lang);
    if (v) {
      try { u.voice = v; } catch { /* Engine rejected a non-native voice object. */ }
    }
    u.rate = rate; u.pitch = 1.05; u.volume = 1;
    let started = false;
    u.onstart = () => {
      started = true; btn?.classList.add('speaking'); diag(`${dlabel('started')}: ${text}`);
      if (typeof item !== 'string') item.onStart?.();
    };
    u.onend = () => {
      diag(`${dlabel('ended')}: ${text}`);
      if (typeof item !== 'string') item.onEnd?.();
      setTimeout(() => sayAt(i + 1), pauseMs);
    };
    u.onerror = e => {
      diag(`${dlabel('error')} ${e.error || ''}: ${text}`);
      if (typeof item !== 'string') item.onEnd?.();
      if (!started) fallbackBeeps();
      setTimeout(() => sayAt(i + 1), pauseMs);
    };
    speechSynthesis.resume();
    speechSynthesis.speak(u);
    // Watchdog: if the engine never starts (no Spanish voice downloaded,
    // TTS disabled...), say so on screen and beep instead of silence.
    setTimeout(() => {
      if (gen === speakGen && !started && !speechSynthesis.speaking) {
        diag(`${dlabel('noStart')}: ${text}`);
        if (i === 0) fallbackBeeps();
      }
    }, 1800);
  };
  // Speak synchronously inside the tap gesture. The old 120+120ms
  // setTimeout chain could lose Android Chrome's user activation and the
  // utterance was dropped silently. Only after cancel() do we wait a beat
  // (cancel+speak same tick is swallowed), still inside the activation.
  void ensureVoices().then(() => {
    if (gen !== speakGen) return;
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel();
      setTimeout(() => sayAt(0), 80);
    } else sayAt(0);
  });
  return true;
}

let lastFallback = 0;
function fallbackBeeps(): void {
  if (Date.now() - lastFallback < 3000) return;
  lastFallback = Date.now();
  [660, 880, 660].forEach((f, i) => { beep(f, .14, 'triangle', .16, i * .16); });
}
function cancelListen(): void {
  listenGen++;
  speakGen++;
  stopActiveClips();
  clearKaraoke();
  $('speak')?.classList.remove('speaking');
  if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) {
    speechSynthesis.cancel();
  }
}
function speakLetter(letter: string, keepMsg = false): Promise<number> {
  cancelListen();
  const name = letterName(letter, lang);
  if (!keepMsg) $('msg').textContent = `🔊 ${letter} — ${name}`;
  // Recorded clips for every language: heard even with 0 device voices,
  // no lang/voice mismatch (Italian was silent before v17).
  if (hasRecorded()) return playLetterClip(letter);
  speak(spokenLetter(letter, lang), { visual: keepMsg ? '' : `🔊 ${letter} — ${name}`, rate: 0.68 });
  return Promise.resolve(0);
}

function speakWord(): void {
  // ONLY the current word (the highlighted group), captured once so a tap
  // during the async voice check cannot change what is read. Never the
  // whole pack: Listen must read the active word, not every word on the board.
  cancelListen();
  const gen = listenGen;
  const word = currentWord(state).word;
  const spelled = spelledWord(word, lang);
  $('msg').textContent = `🔊 ${word} — ${spelled.join(', ')}`;
  const speakPlan = (closeWithWord: boolean): void => {
    speakQueue(listenSpeechPlan(word, spelled, closeWithWord).map(item => ({
      text: item.text,
      onStart: () => cueIfCurrent(gen, item.cue, 'start'),
      onEnd: () => cueIfCurrent(gen, item.cue, 'end'),
    })), { rate: 0.7, pauseMs: 320 });
  };
  void ensureVoices().then(voices => {
    if (gen !== listenGen) return;
    const base = (dict?.speech || 'es-ES').split('-')[0]?.toLowerCase();
    const matching = voices.some(v => v.lang?.toLowerCase().startsWith(base as string));
    if (matching) speakPlan(true);
    else if (hasRecorded()) {
      diag(dlabel('noVoice'));
      void playListenClips(word, gen);
    } else speakPlan(false);
  });
}

function loadLang(): void {
  cancelListen();
  dict = DICTS[lang] ?? DICTS.es ?? null;
  if (dict?.ui) {
    const ui = dict.ui;
    $('how').textContent = ui.how || '';
    $('speak').textContent = `🔊 ${ui.speak || 'Escuchar'}`;
    $('hint').textContent = `💡 ${ui.hint || 'Pista'}`;
    $('parent').textContent = ui.parents || 'Padres';
    if (profile) renderProfilePill(profile, ui.settings || 'Profile and settings');
    $('restart').textContent = `↺ ${ui.retry || 'Reintentar'}`;
    $('restart').setAttribute('aria-label', ui.retry || 'Reintentar');
    $('restart').title = ui.retry || 'Reintentar';
    renderRestartModal();
    if (ui.privacy) $('privacy').textContent = ui.privacy;
    $('testSound').textContent = `🔊 ${ui.testSound || 'Probar sonido'}`;
    $('next').textContent = ui.next || 'Siguiente';
    document.documentElement.lang = lang;
    $('version').textContent = versionStamp();
    renderPin();
  }
  if (gameStarted) {
    try {
      const saved = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || 'null') as { lang?: string } | null;
      if (saved?.lang && saved.lang !== lang) clearLevelProgress();
    } catch { clearLevelProgress(); }
    start();
  }
}

function loadHistory(): Record<string, string[]> {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}') as Record<string, string[]>; }
  catch { return {}; }
}
function saveHistory(history: Record<string, string[]>): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}
function wordBank(): WordEntry[] {
  return dict?.words?.length ? dict.words : WORDS;
}
function pictureForWord(word: string): string {
  const hit = wordBank().find(entry => (Array.isArray(entry) ? entry[0] : entry.word).toUpperCase() === word.toUpperCase());
  if (!hit) return '⭐';
  return Array.isArray(hit) ? hit[1] : hit.emoji;
}
function packForCurrentLevel(): { word: string; picture: string }[] {
  const history = loadHistory();
  const saved = history[String(n)] ?? [];
  const bank = wordBank();
  const known = new Set(bank.map(entry => (Array.isArray(entry) ? entry[0] : entry.word).toUpperCase()));
  if (saved.length && saved.every(word => known.has(word.toUpperCase()))) {
    return saved.map(word => ({ word: word.toUpperCase(), picture: pictureForWord(word) }));
  }
  const pack = packFor(n, bank, blockedWordsFor(n, history));
  history[String(n)] = pack.map(item => item.word);
  saveHistory(history);
  return pack;
}

function clearLevelProgress(): void {
  localStorage.removeItem(SNAPSHOT_KEY);
}
function saveLevelProgress(): void {
  if (!state || state.done) {
    clearLevelProgress();
    return;
  }
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({
    v: LEVEL_SNAPSHOT_VERSION, n, lang, state,
    wordHintCount, revealedWord, hintPiece, streak,
  }));
}
function restoreLevelProgress(): boolean {
  try {
    const snap = parseLevelSnapshot(JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || 'null'), n, lang);
    if (!snap) return false;
    state = snap.state;
    wordHintCount = snap.wordHintCount;
    revealedWord = snap.revealedWord;
    hintPiece = snap.hintPiece;
    streak = snap.streak;
    return true;
  } catch {
    clearLevelProgress();
    return false;
  }
}

function start(fresh = false): void {
  cancelListen();
  if (fresh) clearLevelProgress();
  if (!restoreLevelProgress()) {
    state = createPackLevel(packForCurrentLevel(), n + 1);
    wordHintCount = 0; revealedWord = false; hintPiece = null;
  }
  delete document.documentElement.dataset.completedWord;
  delete document.documentElement.dataset.wordClip;
  closeRestartModal();
  saveLevelProgress();
  render('');
}

function render(msg = ''): void {
  if (profile) renderProfilePill(profile, dict?.ui?.settings || 'Profile and settings');
  $('level').textContent = `${dict?.ui?.level || 'Nivel'} ${n + 1}`;
  $('stars').textContent = `⭐ ${stars}`;
  const active = currentWord(state);
  setPicture($('picture'), active.picture);
  const currentIndex = Math.max(0, state.words.findIndex(w => w.start === active.start));
  const doneCount = state.words.filter(w => state.next >= w.start + w.word.length).length;
  const shown = state.done ? state.words.length : currentIndex + 1;
  $('wordMeter').innerHTML = `<span class="word-count">${shown} / ${state.words.length}</span><span class="word-chips">${state.words.map((w, i) =>
    `<span class="word-chip${i < doneCount ? ' done' : i === currentIndex && !state.done ? ' current' : ''}" title="${w.word}">${pictureMarkup(w.picture)}</span>`
  ).join('')}</span>`;
  $('slots').innerHTML = `<span class="word-group active-word">${[...active.word].map((c, i) => {
    const g = active.start + i;
    const filled = g < state.next;
    const preview = revealedWord && !filled;
    return `<span class="slot${filled ? ' filled' : preview ? ' revealed' : g === state.next ? ' current' : ''}">${filled || preview ? c : '?'}</span>`;
  }).join('')}</span>`;
  setPicture($('boardPic'), currentWord(state).picture);
  (document.querySelector('.board-wrap') as HTMLElement).style.setProperty('--reveal', String(state.next/state.total));
  $('msg').textContent = msg;
  $('progressBar').style.width = `${state.next / state.total * 100}%`;
  const board = $('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${state.rows}, 1fr)`;
  const nextIds = new Set(validNextPieces(state).map(p => p.id));
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const piece = state.pieces.find(p => p.path.some(([cx, cy]) => cx === x && cy === y));
      const cell = document.createElement(piece ? 'button' : 'div');
      cell.className = `cell${piece ? ' tile' : ' empty'}`;
      if (piece) {
        const [c1,c2]=COLORS[piece.wordIndex % COLORS.length] as [string, string];cell.style.setProperty('--c1',c1);cell.style.setProperty('--c2',c2);
        cell.classList.add('head');
        cell.dataset.piece = piece.id;
        cell.dataset.letter = piece.letter;
        cell.dataset.word = String(piece.wordIndex);
        cell.classList.toggle('hint', hintPiece === piece.id);
        cell.classList.toggle('next-piece', nextIds.has(piece.id));
        cell.setAttribute('aria-label', `${piece.letter}, ${piece.dir}`);
        cell.dataset.dir = piece.dir;
        cell.innerHTML = `<span class="shape" aria-hidden="true"></span><span class="letter">${piece.letter}</span><span class="legs" aria-hidden="true"><span class="leg leg-a"></span><span class="leg leg-b"></span></span>`;
        cell.onclick = () => onTap(piece);
      }
      board.append(cell);
    }
  }
  preloadLetterClips([...currentWord(state).word]);
}

// One inline SVG = arrow tile + letter + cartoon legs/shoes (v23).
// viewBox is taller than the tile (100x158): the arrow lives in the top
// 100x100 square, legs hang below it inside the same image.
const ARROW_POINTS: Record<Dir, string> = {
  right: '0,14 52,14 52,0 100,50 52,100 52,86 0,86',
  left: '100,14 48,14 48,0 0,50 48,100 48,86 100,86',
  up: '14,100 14,48 0,48 50,0 100,48 86,48 86,100',
  down: '14,0 14,52 0,52 50,100 100,52 86,52 86,0',
};
function runnerSvg(letter: string, dir: Dir): string {
  const tx = dir === 'right' ? 32 : dir === 'left' ? 68 : 50;
  const ty = dir === 'up' ? 70 : dir === 'down' ? 34 : 52;
  // v27: HTML legs sit outside the SVG so mobile browsers cannot hide them
  // behind transform-origin variables or a scaleY(0) pop-in.
  return `<svg class="runner-svg" viewBox="0 0 100 100" aria-hidden="true">`
    + `<defs><linearGradient id="runnerGrad" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)"/></linearGradient></defs>`
    + `<polygon points="${ARROW_POINTS[dir]}" fill="url(#runnerGrad)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`
    + `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="54" font-weight="950" fill="#fff">${letter}</text></svg>`
    + `<div class="runner-legs" aria-hidden="true"><span class="runner-leg leg-a"><span class="runner-shoe"></span></span><span class="runner-leg leg-b"><span class="runner-shoe"></span></span></div>`;
}

function onTap(piece: Piece): void {
  if (busy) return;
  const letterAudio = speakLetter(piece.letter);
  const r = tap(state, piece.id);
  if (!r.ok) {
    streak = 0; thudSound();
    state = r.state;
    saveLevelProgress();
    render(r.reason === 'blocked' || r.reason === 'stuck'
      ? (r.reason === 'stuck' ? (dict?.ui?.stuck || dict?.ui?.blocked || 'Ese camino está bloqueado. Piensa el orden.') : (dict?.ui?.blocked || 'Ese camino está bloqueado. Piensa el orden.'))
      : (dict?.ui?.wrong || 'Esa letra va después. Sin prisa.'));
    document.querySelectorAll(`[data-piece="${piece.id}"]`)
      .forEach(el => { el.classList.add('shake'); });
    return;
  }
  // Slide the whole letter-path out along its escape direction, then remove.
  busy = true; streak++;
  if (navigator.vibrate) navigator.vibrate(25);
  const [dx, dy] = DIRS[piece.dir];
  // Run THROUGH its own lane, cell by cell, then off the board edge.
  // (v18 flew 760% in one glide and the legs were inside the arrow.)
  const [hx, hy] = piece.head;
  const steps = dx > 0 ? state.cols - hx : dx < 0 ? hx + 1 : dy > 0 ? state.rows - hy : hy + 1;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const windupMs = 120;
  const travelMs = Math.min(1100, Math.max(750, 520 + steps * 160));
  const runMs = reduceMotion ? 480 : windupMs + travelMs;
  document.querySelectorAll<HTMLElement>(`[data-piece="${piece.id}"]`).forEach(el => {
    const board = $('board');
    const cells = [...board.children] as HTMLElement[];
    for (let i = 1; i < steps; i++) {
      const laneCell = cells[(hy + dy * i) * state.cols + (hx + dx * i)];
      if (laneCell) setTimeout(() => laneCell.classList.add('lane-step'), windupMs + i * (travelMs / Math.max(steps, 1)));
    }
    el.classList.add('escaping');
    const wrap = el.closest('.board-wrap') as HTMLElement;
    const runner = document.createElement('div');
    runner.className = 'runner';
    runner.dataset.dir = piece.dir;
    runner.setAttribute('aria-hidden', 'true');
    const [rc1, rc2] = COLORS[piece.wordIndex % COLORS.length] as [string, string];
    runner.style.setProperty('--c1', rc1); runner.style.setProperty('--c2', rc2);
    runner.innerHTML = runnerSvg(piece.letter, piece.dir)
      + ['speed-lines','dust dust-a','dust dust-b','dust dust-c','dust dust-d','dust dust-e'].map(c=>`<span class="${c}" aria-hidden="true"></span>`).join('');
    const er = el.getBoundingClientRect(); const wr = wrap.getBoundingClientRect();
    runner.style.left = `${er.left - wr.left}px`; runner.style.top = `${er.top - wr.top}px`;
    runner.style.width = `${er.width}px`; runner.style.height = `${er.height}px`;
    wrap.append(runner);
    const cellW = el.offsetWidth + 5;
    const cellH = el.offsetHeight + 5;
    const lean = dx !== 0 ? dx * 10 : dy * 6;
    const exit = steps + 1.15;
    const frames: Keyframe[] = [
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
    ];
    for (let i = 1; i <= steps; i++) {
      frames.push({
        transform: `translate(${dx * cellW * (i - 0.5)}px, ${dy * cellH * (i - 0.5) - 12}px) rotate(${lean}deg) scale(1)`,
        opacity: 1, offset: (i - 0.5) / exit,
      });
      frames.push({
        transform: `translate(${dx * cellW * i}px, ${dy * cellH * i - 2}px) rotate(${lean * 0.45}deg) scale(1)`,
        opacity: 1, offset: i / exit,
      });
    }
    frames.push({
      transform: `translate(${dx * cellW * (exit - 0.2)}px, ${dy * cellH * (exit - 0.2)}px) rotate(${lean * 0.3}deg) scale(1)`,
      opacity: 1, offset: 0.92,
    });
    frames.push({
      transform: `translate(${dx * cellW * exit}px, ${dy * cellH * exit}px) rotate(${lean * 0.3}deg) scale(1)`,
      opacity: 0, offset: 1,
    });
    runner.classList.add('winding');
    if (reduceMotion) {
      setTimeout(() => runner.remove(), runMs);
    } else {
      setTimeout(() => {
        popSound();
        runner.classList.remove('winding');
        runner.classList.add('sprinting');
        runner.animate(frames, { duration: travelMs, easing: 'linear', fill: 'forwards' });
        setTimeout(() => runner.remove(), travelMs + 80);
      }, windupMs);
    }
  });
  const prevWordStart = currentWord(state).start;
  const finished = completedWord(state, r.state);
  state = r.state;
  hintPiece = null;
  if (state.done || currentWord(state).start !== prevWordStart) {
    wordHintCount = 0;
    revealedWord = false;
  }
  saveLevelProgress();
  const wordAudio = finished
    ? letterAudio.then(dur => playCompletedWord(finished.word, dur)).then(() => { if (state.done) winSound(); })
    : Promise.resolve();
  const runDone = new Promise<void>(resolve => { setTimeout(resolve, runMs + 40); });
  void Promise.all([runDone, wordAudio]).then(() => {
    if (state.done) {
      clearLevelProgress();
      const s = score(state);
      stars += s;
      localStorage.setItem('el-stars', String(stars));
      setPicture($('ovPic'), state.picture);
      $('ovText').textContent = `${dict?.ui?.win || '¡Muy bien! Escribiste'} ${state.words.map(w=>w.word).join(' + ')} ${'⭐'.repeat(s)}`;
      $('overlay').hidden = false; confetti();
    }
    render(state.done ? '' : `🔊 ${piece.letter} — ${letterName(piece.letter, lang)} · ${praise()} ${NEXT_Q[lang] ?? NEXT_Q.en}`);
    if (!state.done) $('picture').classList.add('bounce');
    busy = false;
  });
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
  wordHintCount++;
  const h = hint(state, wordHintCount - 1);
  state.hints++;
  hintPiece = h.pieceId ?? null;
  if (h.revealWord) revealedWord = true;
  const HINT_T: Record<string, {dirs: Record<string,string>; text: (l:string,n:string,d:string,a:string)=>string}> = {
    es:{dirs:{up:'arriba',down:'abajo',left:'izquierda',right:'derecha'},text:(l,n,d,a)=>`💡 Pista: toca la letra ${l} (${n}). Está brillando y sale hacia ${d} ${a}`},
    en:{dirs:{up:'up',down:'down',left:'left',right:'right'},text:(l,n,d,a)=>`💡 Hint: tap the letter ${l} (${n}). It is glowing and leaves ${d} ${a}`},
    it:{dirs:{up:'su',down:'giù',left:'sinistra',right:'destra'},text:(l,n,d,a)=>`💡 Aiuto: tocca la lettera ${l} (${n}). Sta brillando ed esce verso ${d} ${a}`},
    fr:{dirs:{up:'en haut',down:'en bas',left:'à gauche',right:'à droite'},text:(l,n,d,a)=>`💡 Indice : touche la lettre ${l} (${n}). Elle brille et sort ${d} ${a}`},
    de:{dirs:{up:'nach oben',down:'nach unten',left:'nach links',right:'nach rechts'},text:(l,n,d,a)=>`💡 Tipp: Tippe auf den Buchstaben ${l} (${n}). Er leuchtet und läuft ${d} ${a}`},
    pt:{dirs:{up:'para cima',down:'para baixo',left:'para a esquerda',right:'para a direita'},text:(l,n,d,a)=>`💡 Dica: toca na letra ${l} (${n}). Está a brilhar e sai ${d} ${a}`},
  };
  const ht = (HINT_T[lang] ?? HINT_T.en) as NonNullable<typeof HINT_T.en>;
  const dirName = (h.dir && ht.dirs[h.dir]) || h.dir || '';
  const revealT: Record<string, (w: string) => string> = {
    es: w => `💡 La palabra es ${w}`,
    en: w => `💡 The word is ${w}`,
    it: w => `💡 La parola è ${w}`,
    fr: w => `💡 Le mot est ${w}`,
    de: w => `💡 Das Wort ist ${w}`,
    pt: w => `💡 A palavra é ${w}`,
  };
  const word = currentWord(state).word;
  saveLevelProgress();
  render(revealedWord ? (revealT[lang] ?? revealT.en)?.(word) ?? word : ht.text(h.letter, letterName(h.letter, lang), dirName, h.dir ? ARROW[h.dir] : ''));
  speakLetter(h.letter, true);
};
function restartCopy(k: string): string {
  return dict?.ui?.[k] || ({
    restartTitle: 'Start again?',
    restartAsk: 'This clears the letters on this board.',
    restartYes: 'Yes, start again',
    restartNo: 'Keep playing',
  } as Record<string, string>)[k] || k;
}
function renderRestartModal(): void {
  const modal = $('restartModal');
  if (!modal) return;
  $('restartTitle').textContent = restartCopy('restartTitle');
  $('restartAsk').textContent = restartCopy('restartAsk');
  $('restartYes').textContent = restartCopy('restartYes');
  $('restartNo').textContent = restartCopy('restartNo');
}
function openRestartModal(): void {
  renderRestartModal();
  $('restartModal').hidden = false;
  $('restartNo').focus();
}
function closeRestartModal(): void {
  const modal = $('restartModal');
  if (modal) modal.hidden = true;
}
$('restart').onclick = openRestartModal;
$('restartNo').onclick = closeRestartModal;
$('restartYes').onclick = () => { closeRestartModal(); start(true); };
$('next').onclick = () => {
  $('overlay').hidden = true;
  n++; localStorage.setItem('el-level', String(n));
  start();
};
const applyProfile = (draft: ProfileDraft): void => {
  profile = saveProfile(draft);
  lang = profile.language;
  renderProfilePill(profile, dict?.ui?.settings || 'Profile and settings');
};
const startGame = (): void => {
  hideWelcome();
  gameStarted = true;
  loadLang();
};
const presentWelcome = (draft: ProfileDraft): void => {
  lang = draft.language;
  dict = DICTS[lang] ?? DICTS.en ?? null;
  document.documentElement.lang = lang;
  showWelcome(draft, copyFromDict(dict?.ui), (next) => {
    applyProfile(next);
    startGame();
  }, (_language, next) => presentWelcome(next));
};
const boot = (): void => {
  if (profile) {
    startGame();
    return;
  }
  presentWelcome(draftFromBrowser(preferredLanguages));
};
$('profilePill').onclick = () => {
  if (!profile) return;
  openProfileModal(profile, copyFromDict(dict?.ui), (draft) => {
    applyProfile(draft);
    closeProfileModal();
    loadLang();
  });
};
// --- Parents PIN: in-app modal, local only, hashed, no account/cloud ---
type PinMode = 'create' | 'enter' | 'unlocked' | 'change';
let pinMode: PinMode = 'enter';
const pinStored = (): { salt: string; hash: string } | null => {
  try { return JSON.parse(localStorage.getItem('el-pin-v2') || 'null') as { salt: string; hash: string } | null; }
  catch { return null; }
};
const hasPin = (): boolean => !!pinStored() || !!localStorage.getItem('el-pin');
async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function savePin(pin: string): Promise<void> {
  const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem('el-pin-v2', JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
  localStorage.removeItem('el-pin'); // migrate away from the old plain PIN
}
async function checkPin(pin: string): Promise<boolean> {
  const stored = pinStored();
  if (stored) return (await hashPin(pin, stored.salt)) === stored.hash;
  const legacy = localStorage.getItem('el-pin');
  if (legacy && pin === legacy) { await savePin(pin); return true; }
  return false;
}
function renderPin(): void {
  const modal = $('pinModal');
  if (!modal || modal.hidden) return;
  $('pinTitle').textContent = `🔒 ${pinT('title')}`;
  $('pinExplain').textContent = pinT('explain');
  const input = $<HTMLInputElement>('pinInput');
  const confirm = $<HTMLInputElement>('pinConfirm');
  input.placeholder = pinT(pinMode === 'create' ? 'create' : pinMode === 'change' ? 'newPin' : 'enter');
  input.setAttribute('aria-label', input.placeholder);
  confirm.placeholder = pinT('confirm');
  confirm.setAttribute('aria-label', pinT('confirm'));
  confirm.hidden = !(pinMode === 'create' || pinMode === 'change');
  input.hidden = pinMode === 'unlocked';
  $('pinSubmit').textContent = pinT(pinMode === 'create' || pinMode === 'change' ? 'save' : 'unlock');
  $('pinSubmit').hidden = pinMode === 'unlocked';
  $('pinChange').textContent = pinT('change');
  $('pinChange').hidden = pinMode !== 'unlocked';
  $('pinReset').textContent = pinT('reset');
  $('pinReset').hidden = pinMode !== 'unlocked';
  $('pinCancel').textContent = pinT(pinMode === 'unlocked' ? 'close' : 'cancel');
  $('testSound').hidden = pinMode !== 'unlocked';
  if (pinMode !== 'unlocked') $('diag').hidden = true;
  if (pinMode === 'unlocked') $('pinError').textContent = `✅ ${pinT('unlocked')}`;
}
function openPin(): void {
  pinMode = hasPin() ? 'enter' : 'create';
  $('pinError').textContent = '';
  $<HTMLInputElement>('pinInput').value = '';
  $<HTMLInputElement>('pinConfirm').value = '';
  $('pinModal').hidden = false;
  renderPin();
  // Focus immediately. A delayed focus() can steal the caret from the
  // confirm field while a parent is typing the PIN a second time.
  $<HTMLInputElement>('pinInput').focus();
}
function closePin(): void { $('pinModal').hidden = true; }
$('parent').onclick = openPin;
$('pinCancel').onclick = closePin;
$('pinChange').onclick = () => { pinMode = 'change'; $('pinError').textContent = ''; renderPin(); };
$('pinReset').onclick = () => {
  localStorage.removeItem('el-pin-v2');
  localStorage.removeItem('el-pin');
  pinMode = 'create';
  $('pinError').textContent = '';
  renderPin();
};
$('pinSubmit').onclick = async () => {
  const pin = $<HTMLInputElement>('pinInput').value.trim();
  const confirm = $<HTMLInputElement>('pinConfirm').value.trim();
  if (!/^\d{4}$/.test(pin)) { $('pinError').textContent = pinT('digits'); return; }
  if (pinMode === 'create' || pinMode === 'change') {
    if (pin !== confirm) { $('pinError').textContent = pinT('mismatch'); return; }
    await savePin(pin);
    pinMode = 'unlocked'; renderPin(); showDiag();
    return;
  }
  if (await checkPin(pin)) { pinMode = 'unlocked'; renderPin(); showDiag(); }
  else $('pinError').textContent = pinT('wrong');
};
function showDiag(): void {
  const el = $('diag'); el.hidden = false; el.textContent = diagLines();
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('testSound').onclick = () => {
  unlockAudio();
  showDiag();
  diag(dlabel('test'));
  [523, 659, 784].forEach((f, i) => { beep(f, .16, 'triangle', .16, i * .18); });
  setTimeout(() => {
    if (hasRecorded()) void playLetterClip('L');
    else speak(spokenLetter('L', lang), { rate: 0.8 });
  }, 650);
  setTimeout(showDiag, 900);
};
$('version').textContent = versionStamp();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
boot();
