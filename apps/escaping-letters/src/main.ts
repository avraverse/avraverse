import './styles.css';
import './v49.css';
import './v50.css';
import '@avraverse/platform/ui/theme.css';
import '@avraverse/platform/ui/parts.css';
import './v51.css';
import './v52.css';
import './v53.css';
import './v54.css';
import './v55.css';
import './v56.css';
import { installUpdateBanner } from '@avraverse/platform/ui';
import { versionStamp as buildVersionStamp } from '@avraverse/platform/build-info';
import {
  browserLanguages,
  draftFromBrowser,
  isProfileAvatar,
  isProfileLanguage,
  loadProfile,
  saveProfile,
  type AvraverseProfile,
  type ProfileDraft,
} from '@avraverse/platform/profile';
import { createPackLevel, packForCategory, WORD_CATEGORIES, wordsInCategory, isWordCategory, type WordCategory, currentWord, completedWord, completedWordCount, tap, hint, score, spokenLetter, spelledWord, letterName, validNextPieces, blockedWordsFor, WORDS, LEVEL_SNAPSHOT_VERSION, parseLevelSnapshot, type LevelState, type Piece, type Dir, type WordEntry } from './core';
import { pictureMarkup, setPicture } from './pictures';
import { applyKaraokeCue, clearKaraoke, listenSpeechPlan, setListening, type KaraokeCue } from './karaoke';
import { bufferAudibleRange } from './audio-trim';
import { listenPauseAfter, listenClipPauseMs, createSpeechStartGate, speechHighlightDelayMs } from './speech-sync';
import {
  loadVoicePreference,
  pickSpeechVoice,
  saveVoicePreference,
  speechEngineFor,
  type VoiceGender,
} from './voice';
import {
  cancelAllEscapeAnimations,
  playEscapeFlight,
  playLandingCelebration,
  prefersReducedMotion,
} from './escape-animation';
import {
  displayLetter,
  displayWord,
  loadLetterMode,
  saveLetterMode,
  toggleLetterMode,
  type LetterMode,
} from './letter-mode';
import {
  freshHintLadder,
  hintRevealsLetters,
  hintUnlocked,
  hintWaitSeconds,
  missesToUnlock,
  nextHintStage,
  registerMiss,
  type HintLadder,
} from './hint-ladder';
import { closeProfileModal, copyFromDict, hideWelcome, openProfileModal, renderProfilePill, showWelcome, type SettingsDraft } from './profile-ui';
import es from './i18n/es.json';
import enUS from './i18n/en-US.json';
import enGB from './i18n/en-GB.json';
import it from './i18n/it.json';
import fr from './i18n/fr.json';
import de from './i18n/de.json';
import pt from './i18n/pt.json';
import ko from './i18n/ko.json';
import ja from './i18n/ja.json';

interface Dict { speech: string; ui: Record<string, string> & { categories?: Record<string, string> }; words: { word: string; emoji: string; category?: string; display?: string }[] }
const DICTS: Record<string, Dict> = { es, 'en-US': enUS, 'en-GB': enGB, en: enUS, it, fr, de, pt, ko, ja } as unknown as Record<string, Dict>;
// 9 shared locales; legacy stored 'en' migrates to en-US.
const normalizeLang = (value: string | null | undefined): string => (value === 'en' ? 'en-US' : value || 'en-US');
const matchLocale = (preferred: readonly string[]): string => {
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    if (lower.startsWith('en-gb')) return 'en-GB'; // en-GB browser matches en-GB
    const base = lower.split('-')[0] as string;
    if (base === 'en') return 'en-US';
    if (['es','it','fr','de','pt','ko','ja'].includes(base)) return base;
  }
  return 'en-US';
};
const aliasEn = <T,>(map: Record<string, T>): Record<string, T> => { map['en-US'] = map.en as T; map['en-GB'] = map.en as T; return map; };

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const APP_VERSION = 'v0.59.0';
const HISTORY_KEY = 'el-word-history';
const SNAPSHOT_KEY = 'el-level-state';
const CATEGORY_KEY = 'el-word-category';
let wordCategory: WordCategory = isWordCategory(localStorage.getItem(CATEGORY_KEY)) ? (localStorage.getItem(CATEGORY_KEY) as WordCategory) : 'all';
const versionStamp = (): string =>
  buildVersionStamp('Avraverse Escaping Letters', __BUILD_INFO__, lang, APP_VERSION);
const ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' };
// Maximally separated hues so young kids can tell words apart. No teal/blue
// or red/orange pairs.
// v45 (Fabio): no per-word letter colours -- every tile one calm slate.
const TILE_COLOR: [string, string] = ['#64748b', '#334155'];
let n = +(localStorage.getItem('el-level') ?? 0) || 0;
let stars = +(localStorage.getItem('el-stars') ?? 0) || 0;
const preferredLanguages = browserLanguages(navigator.languages, navigator.language);
let profile: AvraverseProfile | null = loadProfile();
let lang: string = profile ? normalizeLang(profile.language) : matchLocale(preferredLanguages);
let voiceGender: VoiceGender = loadVoicePreference();
let dict: Dict | null = null;
let gameStarted = false;
let state: LevelState;
let wordHintCount = 0;
let revealedWord = false;
let letterMode: LetterMode = loadLetterMode();
let hintLadder: HintLadder = freshHintLadder();
let hintPiece: string | null = null;
let streak = 0;
const pendingSlots = new Map<number, string>();
let lockedWordStart: number | null = null;
let landChain: Promise<void> = Promise.resolve();
let escapeGeneration = 0;
const PRAISE: Record<string, string[]> = aliasEn({
  es: ['¡Bien! 🎉','¡Eso es! ⭐','¡Genial! 🚀','¡Sigue así! 🌈','¡Bravo! 👏'],
  en: ['Well done! 🎉','That is it! ⭐','Great! 🚀','Keep going! 🌈','Bravo! 👏'],
  it: ['Bene! 🎉','Esatto! ⭐','Fantastico! 🚀','Continua così! 🌈','Bravo! 👏'],
  fr: ['Bien ! 🎉',"C'est ça ! ⭐",'Génial ! 🚀','Continue comme ça ! 🌈','Bravo ! 👏'],
  de: ['Gut gemacht! 🎉','Genau! ⭐','Toll! 🚀','Weiter so! 🌈','Bravo! 👏'],
  pt: ['Muito bem! 🎉','É isso! ⭐','Genial! 🚀','Continua assim! 🌈','Bravo! 👏'],
  ko: ['잘했어요! 🎉','맞아요! ⭐','멋져요! 🚀','계속해요! 🌈','브라보! 👏'],
  ja: ['よくできたね！🎉','そのとおり！⭐','すごい！🚀','その調子！🌈','ブラボー！👏'],
});
const NEXT_Q: Record<string, string> = aliasEn({
  es: '¿Cuál sigue?', en: 'Which one is next?', it: 'Quale viene dopo?',
  fr: 'Laquelle vient ensuite ?', de: 'Welcher kommt als Nächstes?', pt: 'Qual vem a seguir?',
  ko: '다음은 어느 글자일까요?', ja: 'つぎは どの もじかな？',
});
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
    language: (legacyLang && ['es','en','en-US','en-GB','it','fr','de','pt','ko','ja'].includes(legacyLang) ? normalizeLang(legacyLang) : draft.language) as typeof draft.language,
  });
};
if (!profile) profile = migrateLegacyProfile();
if (profile) lang = normalizeLang(profile.language);


// Diagnostic + PIN labels in every app language (were Spanish-only).
const DIAG: Record<string, Record<string, string>> = aliasEn({
  es: { mode:'Modo', installed:'app instalada', browser:'navegador', voice:'Voz (speechSynthesis)', yes:'sí', voices:'Voces totales', inLang:'en este idioma', audio:'AudioContext', notCreated:'sin crear (toca un botón)', sw:'Service worker', active:'activo', noControl:'sin control (recarga)', started:'voz empezó', ended:'voz terminó', error:'voz ERROR', noStart:'voz NO arrancó', recorded:'audio grabado', test:'prueba: pitidos + letra grabada', noVoice:'sin voz en este navegador, uso audio grabado' },
  en: { mode:'Mode', installed:'installed app', browser:'browser', voice:'Voice (speechSynthesis)', yes:'yes', voices:'Total voices', inLang:'in this language', audio:'AudioContext', notCreated:'not created (tap a button)', sw:'Service worker', active:'active', noControl:'not controlling (reload)', started:'voice started', ended:'voice ended', error:'voice ERROR', noStart:'voice did NOT start', recorded:'recorded audio', test:'test: beeps + recorded letter', noVoice:'no voice in this browser, using recorded audio' },
  it: { mode:'Modalità', installed:'app installata', browser:'browser', voice:'Voce (speechSynthesis)', yes:'sì', voices:'Voci totali', inLang:'in questa lingua', audio:'AudioContext', notCreated:'non creato (tocca un pulsante)', sw:'Service worker', active:'attivo', noControl:'senza controllo (ricarica)', started:'voce iniziata', ended:'voce finita', error:'voce ERRORE', noStart:'voce NON iniziata', recorded:'audio registrato', test:'prova: bip + lettera registrata', noVoice:'nessuna voce in questo browser, uso audio registrato' },
  fr: { mode:'Mode', installed:'app installée', browser:'navigateur', voice:'Voix (speechSynthesis)', yes:'oui', voices:'Voix totales', inLang:'dans cette langue', audio:'AudioContext', notCreated:'non créé (touche un bouton)', sw:'Service worker', active:'actif', noControl:'sans contrôle (recharge)', started:'voix commencée', ended:'voix terminée', error:'voix ERREUR', noStart:'voix NON commencée', recorded:'audio enregistré', test:'test : bips + lettre enregistrée', noVoice:'aucune voix dans ce navigateur, audio enregistré' },
  de: { mode:'Modus', installed:'installierte App', browser:'Browser', voice:'Stimme (speechSynthesis)', yes:'ja', voices:'Stimmen gesamt', inLang:'in dieser Sprache', audio:'AudioContext', notCreated:'nicht erstellt (Button tippen)', sw:'Service worker', active:'aktiv', noControl:'ohne Kontrolle (neu laden)', started:'Stimme gestartet', ended:'Stimme beendet', error:'Stimme FEHLER', noStart:'Stimme NICHT gestartet', recorded:'aufgenommenes Audio', test:'Test: Pieptöne + aufgenommener Buchstabe', noVoice:'keine Stimme in diesem Browser, aufgenommenes Audio' },
  ko: { mode:'모드', installed:'설치된 앱', browser:'브라우저', voice:'음성 (speechSynthesis)', yes:'예', voices:'전체 음성', inLang:'이 언어의 음성', audio:'AudioContext', notCreated:'아직 없음 (버튼을 눌러 주세요)', sw:'서비스 워커', active:'활성', noControl:'제어 없음 (새로고침)', started:'음성 시작', ended:'음성 종료', error:'음성 오류', noStart:'음성이 시작되지 않음', recorded:'녹음된 소리', test:'테스트: 신호음 + 글자', noVoice:'이 브라우저에 음성이 없어요' },
  ja: { mode:'モード', installed:'インストール済みアプリ', browser:'ブラウザ', voice:'声 (speechSynthesis)', yes:'はい', voices:'声の合計', inLang:'このことばの声', audio:'AudioContext', notCreated:'未作成（ボタンを押してね）', sw:'Service worker', active:'有効', noControl:'制御なし（再読み込み）', started:'声が開始', ended:'声が終了', error:'声エラー', noStart:'声が開始しなかった', recorded:'録音した音', test:'テスト：ビープ＋もじ', noVoice:'このブラウザに声がありません' },
  pt: { mode:'Modo', installed:'app instalada', browser:'navegador', voice:'Voz (speechSynthesis)', yes:'sim', voices:'Vozes totais', inLang:'neste idioma', audio:'AudioContext', notCreated:'não criado (toque num botão)', sw:'Service worker', active:'ativo', noControl:'sem controle (recarregue)', started:'voz começou', ended:'voz terminou', error:'voz ERRO', noStart:'voz NÃO começou', recorded:'áudio gravado', test:'teste: bips + letra gravada', noVoice:'sem voz neste navegador, usando áudio gravado' },});
const dlabel = (k: string): string => (DIAG[lang] ?? DIAG.en)?.[k] ?? k;
const PIN_T: Record<string, Record<string, string>> = aliasEn({
  es: { title:'Zona de padres', explain:'Sin cuenta y sin nube: el PIN vive solo en este dispositivo (guardado con hash, nunca se envía). Sirve para que los peques no entren a los ajustes. Si lo olvidas, borra los datos del sitio en el navegador y crea uno nuevo.', create:'Crea un PIN de 4 dígitos', enter:'Escribe tu PIN', confirm:'Repite el PIN', save:'Guardar PIN', unlock:'Entrar', cancel:'Cancelar', change:'Cambiar PIN', reset:'Borrar PIN', close:'Cerrar', wrong:'PIN no válido', mismatch:'Los PIN no coinciden', digits:'4 dígitos', unlocked:'Zona de padres abierta', newPin:'PIN nuevo de 4 dígitos' },
  en: { title:'Parents area', explain:'No account and no cloud: the PIN lives only on this device (stored hashed, never sent anywhere). It keeps little hands out of the settings. If you forget it, clear this site\u2019s data in the browser and create a new one.', create:'Create a 4-digit PIN', enter:'Enter your PIN', confirm:'Repeat the PIN', save:'Save PIN', unlock:'Unlock', cancel:'Cancel', change:'Change PIN', reset:'Remove PIN', close:'Close', wrong:'Wrong PIN', mismatch:'PINs do not match', digits:'4 digits', unlocked:'Parents area unlocked', newPin:'New 4-digit PIN' },
  it: { title:'Area genitori', explain:'Nessun account e nessun cloud: il PIN vive solo su questo dispositivo (salvato con hash, mai inviato). Tiene i piccoli fuori dalle impostazioni. Se lo dimentichi, cancella i dati del sito nel browser e creane uno nuovo.', create:'Crea un PIN di 4 cifre', enter:'Scrivi il PIN', confirm:'Ripeti il PIN', save:'Salva PIN', unlock:'Entra', cancel:'Annulla', change:'Cambia PIN', reset:'Elimina PIN', close:'Chiudi', wrong:'PIN non valido', mismatch:'I PIN non coincidono', digits:'4 cifre', unlocked:'Area genitori aperta', newPin:'Nuovo PIN di 4 cifre' },
  fr: { title:'Espace parents', explain:'Pas de compte et pas de cloud : le PIN vit uniquement sur cet appareil (stocké haché, jamais envoyé). Il garde les petites mains hors des réglages. Si tu l\u2019oublies, efface les données du site dans le navigateur et crées-en un nouveau.', create:'Crée un PIN de 4 chiffres', enter:'Écris ton PIN', confirm:'Répète le PIN', save:'Enregistrer le PIN', unlock:'Entrer', cancel:'Annuler', change:'Changer le PIN', reset:'Supprimer le PIN', close:'Fermer', wrong:'PIN invalide', mismatch:'Les PIN ne correspondent pas', digits:'4 chiffres', unlocked:'Espace parents ouvert', newPin:'Nouveau PIN de 4 chiffres' },
  de: { title:'Elternbereich', explain:'Kein Konto und keine Cloud: Die PIN lebt nur auf diesem Gerät (gehasht gespeichert, wird nie gesendet). Sie hält kleine Hände von den Einstellungen fern. Wenn du sie vergisst, lösche die Websitedaten im Browser und erstelle eine neue.', create:'Erstelle eine 4-stellige PIN', enter:'PIN eingeben', confirm:'PIN wiederholen', save:'PIN speichern', unlock:'Öffnen', cancel:'Abbrechen', change:'PIN ändern', reset:'PIN löschen', close:'Schließen', wrong:'Falsche PIN', mismatch:'PINs stimmen nicht überein', digits:'4 Ziffern', unlocked:'Elternbereich offen', newPin:'Neue 4-stellige PIN' },
  ko: { title:'부모님 공간', explain:'계정도 클라우드도 없어요. PIN은 이 기기에만 있고(해시로 저장, 어디에도 보내지 않아요) 아이들이 설정에 들어가지 못하게 해요. 잊으면 브라우저에서 이 사이트의 데이터를 지우고 새로 만드세요.', create:'4자리 PIN 만들기', enter:'PIN 입력', confirm:'PIN 다시 입력', save:'PIN 저장', unlock:'열기', cancel:'취소', change:'PIN 바꾸기', reset:'PIN 지우기', close:'닫기', wrong:'PIN이 틀려요', mismatch:'PIN이 서로 달라요', digits:'숫자 4자리', unlocked:'부모님 공간이 열렸어요', newPin:'새 4자리 PIN' },
  ja: { title:'保護者エリア', explain:'アカウントもクラウドもありません。PINはこの端末にだけあり（ハッシュで保存、どこにも送りません）、小さな手が設定に入らないようにします。忘れたらブラウザでこのサイトのデータを消して新しく作ってください。', create:'4桁のPINを作る', enter:'PINを入力', confirm:'PINをもう一度', save:'PINを保存', unlock:'開く', cancel:'キャンセル', change:'PINを変える', reset:'PINを消す', close:'閉じる', wrong:'PINが違います', mismatch:'PINが一致しません', digits:'数字4桁', unlocked:'保護者エリアが開きました', newPin:'新しい4桁のPIN' },
  pt: { title:'Área dos pais', explain:'Sem conta e sem nuvem: o PIN vive só neste dispositivo (guardado com hash, nunca é enviado). Mantém as mãozinhas fora das definições. Se o esquecer, apague os dados do site no navegador e crie um novo.', create:'Crie um PIN de 4 dígitos', enter:'Escreva o PIN', confirm:'Repita o PIN', save:'Guardar PIN', unlock:'Entrar', cancel:'Cancelar', change:'Mudar PIN', reset:'Apagar PIN', close:'Fechar', wrong:'PIN inválido', mismatch:'Os PIN não coincidem', digits:'4 dígitos', unlocked:'Área dos pais aberta', newPin:'Novo PIN de 4 dígitos' },});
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
  return pickSpeechVoice(voices, langTag, voiceGender) as SpeechSynthesisVoice | null;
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
  const b64 = (await loadLetterAudio(useLang, voiceGender))[letter.toUpperCase()];
  if (!b64) return null;
  const key = `${useLang}:${voiceGender}:${letter.toUpperCase()}`;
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
  const key = `${lang}:${voiceGender}:${word.toUpperCase()}`;
  const cached = wordClipCache.get(key);
  if (cached) return cached;
  const { loadWordAudio } = await import('./letter-audio');
  const b64 = (await loadWordAudio(lang, voiceGender))[word.toUpperCase()];
  if (!b64) return null;
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const buf = await audioCtx.decodeAudioData(bytes.buffer as ArrayBuffer);
  wordClipCache.set(key, buf);
  return buf;
}
async function playDecodedClip(buf: AudioBuffer, gen: number, hooks: { onStart?: () => void; onEnd?: () => void } = {}): Promise<number> {
  unlockAudio();
  if (!audioCtx || gen !== listenGen) return 0;
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  if (!audioCtx || gen !== listenGen) return 0;
  const range = bufferAudibleRange(buf);
  const startAt = range.durationSec > 0.02 ? range.startSec : 0;
  const playDur = range.durationSec > 0.02 ? range.durationSec : buf.duration;
  await new Promise<void>(resolve => {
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
    // Highlight at the exact AudioContext playback start of the trimmed clip.
    const startedAt = audioCtx.currentTime;
    hooks.onStart?.();
    src.start(startedAt, startAt, playDur);
    setTimeout(finish, Math.max(0, playDur * 1000));
  });
  return playDur * 1000;
}
async function playLetterClip(letter: string, useLang = lang): Promise<number> {
  try {
    const buf = await decodeLetterClip(letter, useLang);
    if (!buf || !audioCtx) return 0;
    const range = bufferAudibleRange(buf);
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start(0, range.durationSec > 0.02 ? range.startSec : 0, range.durationSec > 0.02 ? range.durationSec : buf.duration);
    diag(`${dlabel('recorded')} [${useLang}]: ${letter}`);
    return range.durationSec > 0.02 ? range.durationSec : buf.duration;
  } catch { return 0; }
}
const preloadPending = new Set<string>();
// v21: first letter was out of sync: lazy chunk + decode happened AFTER tap.
// Preload/decode current word clips on render so tap audio starts instantly.
function preloadLetterClips(letters: string[], word?: string): void {
  if (!hasRecorded()) return;
  if (word) void decodeWordClip(word).catch(() => null);
  for (const letter of letters) {
    const key = `${lang}:${voiceGender}:${letter.toUpperCase()}`;
    if (clipCache.has(key) || preloadPending.has(key)) continue;
    preloadPending.add(key);
    void (async () => {
      try {
        unlockAudio(); if (!audioCtx) return;
        const { loadLetterAudio } = await import('./letter-audio');
        const b64 = (await loadLetterAudio(lang, voiceGender))[letter.toUpperCase()];
        if (!b64) return;
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        clipCache.set(key, await audioCtx.decodeAudioData(bytes.buffer as ArrayBuffer));
      } catch {} finally { preloadPending.delete(key); }
    })();
  }
}
// v40 latency fix: decide the engine synchronously. ensureVoices() waits up
// to 1.2s when the device reports 0 voices (Fabio's phone), which delayed
// every letter sound after the tap/flight. If no voice is known right now
// and recorded clips exist, play the pinned clip immediately.
function engineNow(): 'tts' | 'clips' | 'tts-fallback' {
  const voices = ('speechSynthesis' in window) ? (speechSynthesis.getVoices() || []) : [];
  if (voices.length) return currentSpeechEngine(voices);
  return hasRecorded() ? 'clips' : 'tts-fallback';
}
function currentSpeechEngine(voices: SpeechSynthesisVoice[]): 'tts' | 'clips' | 'tts-fallback' {
  return speechEngineFor({
    voices,
    langTag: dict?.speech || 'es-ES',
    gender: voiceGender,
    hasRecorded: hasRecorded(),
  });
}
async function playWordClip(word: string, recordedOnly = false): Promise<number> {
  try {
    if (engineNow() !== 'clips') {
      speak(word.toLowerCase(), { rate: 0.72 });
      return 0;
    }
    const buf = await decodeWordClip(word);
    if (!buf || !audioCtx) {
      if (!recordedOnly) speak(word.toLowerCase(), { rate: 0.72 });
      return 0;
    }
    const range = bufferAudibleRange(buf);
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start(0, range.durationSec > 0.02 ? range.startSec : 0, range.durationSec > 0.02 ? range.durationSec : buf.duration);
    diag(`${dlabel('recorded')} [${lang}]: ${word}`);
    return range.durationSec > 0.02 ? range.durationSec : buf.duration;
  } catch { return 0; }
}
function cueIfCurrent(gen: number, cue: KaraokeCue, phase: 'start' | 'end'): void {
  if (gen !== listenGen) return;
  applyKaraokeCue(cue, phase);
}
function waitListen(ms: number, gen: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(() => resolve(undefined), ms);
  }).then(() => {
    if (gen !== listenGen) return;
  });
}
async function playListenClips(word: string, gen: number): Promise<void> {
  const letters = [...word];
  setListening(true);
  const opening = await decodeWordClip(word);
  if (gen !== listenGen) return;
  if (opening) {
    diag(`${dlabel('recorded')} [${lang}]: ${word}`);
    const openingMs = await playDecodedClip(opening, gen, {
      onStart: () => cueIfCurrent(gen, { kind: 'word' }, 'start'),
      onEnd: () => cueIfCurrent(gen, { kind: 'word' }, 'end'),
    });
    if (gen !== listenGen) return;
    await waitListen(listenClipPauseMs('word', openingMs), gen);
  }
  for (const [index, letter] of letters.entries()) {
    if (gen !== listenGen) return;
    const buf = await decodeLetterClip(letter);
    if (gen !== listenGen) return;
    if (!buf) continue;
    diag(`${dlabel('recorded')} [${lang}]: ${letter}`);
    // Highlight/pop starts exactly with the clip and dwells through the
    // breath pause; the next letter (or closing word) moves it. Clearing
    // on clip end made v40 blink robotically between letters.
    const letterMs = await playDecodedClip(buf, gen, {
      onStart: () => cueIfCurrent(gen, { kind: 'letter', index }, 'start'),
    });
    if (gen !== listenGen) return;
    await waitListen(listenClipPauseMs('letter', letterMs), gen);
  }
  if (gen !== listenGen) return;
  // End on the whole word spoken completely, same recorded voice.
  const closing = await decodeWordClip(word);
  if (gen !== listenGen) return;
  if (closing) {
    diag(`${dlabel('recorded')} [${lang}]: ${word}`);
    await playDecodedClip(closing, gen, {
      onStart: () => cueIfCurrent(gen, { kind: 'word' }, 'start'),
      onEnd: () => cueIfCurrent(gen, { kind: 'word' }, 'end'),
    });
  }
  if (gen !== listenGen) return;
  cueIfCurrent(gen, { kind: 'word' }, 'end');
  clearKaraoke();
}
function speakAndWait(text: string, rate = 0.72): Promise<void> {
  return new Promise(resolve => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    speakQueue([{ text, onEnd: finish }], { rate, onDone: finish });
    setTimeout(finish, 4000);
  });
}
async function playCompletedWord(word: string, letterDur: number): Promise<void> {
  document.documentElement.dataset.completedWord = word;
  document.documentElement.dataset.wordClip = 'waiting-letter';
  await new Promise(r => setTimeout(r, letterDur ? letterDur * 1000 + 180 : 280));
  document.documentElement.dataset.wordClip = 'playing';
  if (engineNow() !== 'clips') {
    await speakAndWait(word.toLowerCase(), 0.72);
  } else {
    const wordDur = await playWordClip(word, true);
    await new Promise(r => setTimeout(r, wordDur ? wordDur * 1000 + 80 : 0));
  }
  document.documentElement.dataset.wordClip = 'done';
}
const hasRecorded = (): boolean => ['es','en','en-US','en-GB','it','fr','de','pt'].includes(lang); // ko/ja: no clips yet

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
type SpeakItem = string | { text: string; pauseAfterMs?: number; onStart?: () => void; onEnd?: () => void };
function speakItemText(item: SpeakItem): string {
  return typeof item === 'string' ? item : item.text;
}
function speakQueue(texts: SpeakItem[], { visual = '', rate = 0.72, pauseMs = 260, onDone }: { visual?: string; rate?: number; pauseMs?: number; onDone?: () => void } = {}): boolean {
  const btn = $('speak');
  if (visual) $('msg').textContent = visual;
  if (!('speechSynthesis' in window)) {
    if (visual) $('msg').textContent = `${visual} (${dlabel('noVoice')})`;
    return false;
  }
  const gen = ++speakGen;
  const langTag = dict?.speech || 'es-ES';
  let pinnedVoice: SpeechSynthesisVoice | null = null;
  const pauseAfter = (i: number): number => {
    const item = texts[i];
    if (item && typeof item !== 'string' && item.pauseAfterMs != null) return item.pauseAfterMs;
    return pauseMs;
  };
  const sayAt = (i: number): void => {
    if (gen !== speakGen || i >= texts.length) { btn?.classList.remove('speaking'); onDone?.(); return; }
    const item = texts[i] as SpeakItem;
    const text = speakItemText(item);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = langTag;
    const v = pinnedVoice ?? pickVoice(u.lang);
    if (v) {
      pinnedVoice = v;
      try { u.voice = v; } catch { /* Engine rejected a non-native voice object. */ }
    }
    u.rate = rate; u.pitch = 1; u.volume = 1;
    let started = false;
    const gate = typeof item === 'string' ? null : createSpeechStartGate({
      delayMs: speechHighlightDelayMs(),
      onAudibleStart: () => item.onStart?.(),
    });
    u.onstart = () => {
      started = true; btn?.classList.add('speaking'); diag(`${dlabel('started')}: ${text}`);
      gate?.onStart();
    };
    u.onboundary = () => { gate?.onBoundary(); };
    u.onend = () => {
      diag(`${dlabel('ended')}: ${text}`);
      gate?.onEnd();
      if (typeof item !== 'string') item.onEnd?.();
      setTimeout(() => sayAt(i + 1), pauseAfter(i));
    };
    u.onerror = e => {
      diag(`${dlabel('error')} ${e.error || ''}: ${text}`);
      gate?.cancel();
      if (typeof item !== 'string') item.onEnd?.();
      if (!started) fallbackBeeps();
      setTimeout(() => sayAt(i + 1), pauseAfter(i));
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
    pinnedVoice = pickVoice(langTag);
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
  if (engineNow() !== 'clips') {
    speak(spokenLetter(letter, lang), { visual: keepMsg ? '' : `🔊 ${letter} — ${name}`, rate: 0.68 });
    return Promise.resolve(0);
  }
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
  const speakPlan = (): void => {
    setListening(true);
    speakQueue(listenSpeechPlan(word, spelled).map(item => ({
      text: item.text,
      pauseAfterMs: listenPauseAfter(item.cue.kind),
      onStart: () => cueIfCurrent(gen, item.cue, 'start'),
      onEnd: () => cueIfCurrent(gen, item.cue, 'end'),
    })), {
      rate: 0.7,
      onDone: () => {
        if (gen !== listenGen) return;
        clearKaraoke();
      },
    });
  };
  {
    if (gen !== listenGen) return;
    const engine = engineNow();
    if (engine === 'clips') {
      diag(dlabel('noVoice'));
      void playListenClips(word, gen);
    } else speakPlan();
  }
}

function renderCategoryPicker(): void {
  const box = document.getElementById('categoryPicker');
  const button = document.getElementById('categoryButton') as HTMLButtonElement | null;
  const sheet = document.getElementById('categorySheet');
  if (!box || !button || !sheet) return;
  const ui = dict?.ui ?? ({} as Record<string, string>);
  const labels = dict?.ui.categories ?? {};
  const selected = WORD_CATEGORIES.find(c => c.id === wordCategory) ?? WORD_CATEGORIES[0];
  const selectedCount = wordsInCategory(wordBank(), wordCategory).length;
  // v44: one always-visible button opens a sheet with every category.
  // No horizontal scroll, nothing cut off (Fabio v43 video).
  button.innerHTML = `<span class="category-icon" aria-hidden="true">${selected?.icon}</span><span class="category-label">${labels[wordCategory] || wordCategory}</span><span class="category-count">${selectedCount}</span><span class="category-chevron" aria-hidden="true">▾</span>`;
  button.setAttribute('aria-label', `${ui.categoryLabel || 'Words'}: ${labels[wordCategory] || wordCategory}`);
  const title = document.getElementById('categorySheetTitle');
  if (title) title.textContent = ui.categoryLabel || 'Words';
  box.setAttribute('aria-label', ui.categoryLabel || 'Words');
  box.innerHTML = '';
  for (const category of WORD_CATEGORIES) {
    const count = wordsInCategory(wordBank(), category.id).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'category-chip';
    btn.dataset.category = category.id;
    btn.setAttribute('aria-pressed', String(wordCategory === category.id));
    btn.innerHTML = `<span class="category-icon" aria-hidden="true">${category.icon}</span><span>${labels[category.id] || category.id}</span><span class="category-count">${count}</span>`;
    btn.addEventListener('click', () => {
      closeCategorySheet();
      if (wordCategory === category.id) return;
      wordCategory = category.id;
      localStorage.setItem(CATEGORY_KEY, wordCategory);
      const history = loadHistory();
      delete history[String(n)];
      saveHistory(history);
      clearLevelProgress();
      renderCategoryPicker();
      if (gameStarted) start(true);
    });
    box.appendChild(btn);
  }
  button.onclick = () => {
    sheet.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    (document.getElementById('categoryClose') as HTMLButtonElement | null)?.focus();
  };
  const close = document.getElementById('categoryClose') as HTMLButtonElement | null;
  if (close) close.onclick = closeCategorySheet;
  sheet.onclick = (e) => { if (e.target === sheet) closeCategorySheet(); };
}
function closeCategorySheet(): void {
  const sheet = document.getElementById('categorySheet');
  const button = document.getElementById('categoryButton');
  if (sheet) sheet.hidden = true;
  button?.setAttribute('aria-expanded', 'false');
}

function loadLang(): void {
  cancelListen();
  // ko/ja prototype: only 6 words, so a saved category can be near-empty.
  if ((lang === 'ko' || lang === 'ja') && wordCategory !== 'all') {
    wordCategory = 'all';
    try { localStorage.setItem(CATEGORY_KEY, wordCategory); } catch { /* private mode */ }
  }
  dict = DICTS[lang] ?? DICTS.es ?? null;
  if (dict?.ui) {
    const ui = dict.ui as Record<string, string>;
    $('how').textContent = ui.how || '';
    $('speak').textContent = `🔊 ${ui.speak || 'Escuchar'}`;
    renderHintButton();
    renderLetterModeButton();
    $('parent').textContent = ui.parents || 'Padres';
    if (profile) renderProfilePill(profile, ui.settings || 'Profile and settings');
    $('restart').textContent = `↺ ${ui.retry || 'Reintentar'}`;
    $('restart').setAttribute('aria-label', ui.retry || 'Reintentar');
    $('restart').title = ui.retry || 'Reintentar';
    renderRestartModal();
    if (ui.privacy) $('privacy').textContent = ui.privacy;
    if (ui.aboutGame) { const about = $('aboutGame'); about.textContent = ui.aboutGame; about.lang = lang; }
    $('testSound').textContent = `🔊 ${ui.testSound || 'Probar sonido'}`;
    $('next').textContent = ui.next || 'Siguiente';
    if (ui.footerInvite) $('footerInvite').textContent = ui.footerInvite;
    if (ui.allLinks) $('allLinks').textContent = ui.allLinks;
    if (ui.social) $('footSocial')?.setAttribute('aria-label', ui.social);
    if (ui.home) {
      $('home').setAttribute('aria-label', ui.home);
      $('home').setAttribute('title', ui.home);
    }
    document.documentElement.lang = lang;
    $('version').textContent = versionStamp();
    renderCategoryPicker();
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
  const pool = wordsInCategory(bank, wordCategory);
  const known = new Set(pool.map(entry => (Array.isArray(entry) ? entry[0] : entry.word).toUpperCase()));
  if (saved.length && saved.every(word => known.has(word.toUpperCase()))) {
    return saved.map(word => ({ word: word.toUpperCase(), picture: pictureForWord(word) }));
  }
  const pack = packForCategory(n, bank, wordCategory, blockedWordsFor(n, history));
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
    hintMisses: hintLadder.misses, hintStage: hintLadder.stage, hintLadder,
  }));
}
function restoreLevelProgress(): boolean {
  try {
    const snap = parseLevelSnapshot(JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || 'null'), n, lang);
    if (!snap) return false;
    state = snap.state;
    wordHintCount = snap.wordHintCount;
    revealedWord = snap.revealedWord;
    try {
      const raw = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || 'null') as
        { hintMisses?: number; hintStage?: number; hintLadder?: HintLadder } | null;
      hintLadder = raw?.hintLadder && typeof raw.hintLadder.startedAt === 'number'
        ? { ...freshHintLadder(), ...raw.hintLadder }
        : { ...freshHintLadder(), misses: Math.max(0, raw?.hintMisses ?? 0), stage: Math.min(3, Math.max(0, raw?.hintStage ?? 0)) };
      revealedWord = hintRevealsLetters(hintLadder);
    } catch { hintLadder = freshHintLadder(); }
    hintPiece = snap.hintPiece;
    streak = snap.streak;
    return true;
  } catch {
    clearLevelProgress();
    return false;
  }
}

function displayedWord(): ReturnType<typeof currentWord> {
  if (lockedWordStart !== null) {
    return state.words.find(word => word.start === lockedWordStart) ?? currentWord(state);
  }
  return currentWord(state);
}

function slotIsFilled(globalIndex: number): boolean {
  return globalIndex < state.next && !pendingSlots.has(globalIndex);
}

function resetEscapeFlights(): void {
  escapeGeneration++;
  cancelAllEscapeAnimations();
  pendingSlots.clear();
  lockedWordStart = null;
  landChain = Promise.resolve();
}

function start(fresh = false): void {
  cancelListen();
  resetEscapeFlights();
  if (fresh) clearLevelProgress();
  if (!restoreLevelProgress()) {
    state = createPackLevel(packForCurrentLevel(), n + 1);
    wordHintCount = 0; revealedWord = false; hintPiece = null;
    hintLadder = freshHintLadder();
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
  const active = displayedWord();
  setPicture($('picture'), active.picture);
  const currentIndex = Math.max(0, state.words.findIndex(w => w.start === active.start));
  const doneCount = completedWordCount(state, pendingSlots.keys());
  const shown = doneCount; // v45: completed only, increments on completion
  $('wordMeter').innerHTML = `<span class="word-count" aria-label="completed words">✓ ${shown} / ${state.words.length}</span><span class="word-chips">${state.words.map((w, i) =>
    `<span class="word-chip${i < doneCount ? ' done' : i === currentIndex && !state.done ? ' current' : ''}" title="${w.word}">${pictureMarkup(w.picture)}</span>`
  ).join('')}</span>`;
  const lives = Math.max(0, 3 - Math.min(3, hintLadder.misses));
  $('hearts').textContent = '❤️'.repeat(lives) + '🤍'.repeat(3 - lives);
  $('hearts').setAttribute('aria-label', `${lives} lives`);
  document.documentElement.dataset.letterMode = letterMode;
  const lines = displayOf(active.word).split(' ');
  const longest = Math.max(...lines.map(line => line.length));
  let offset = 0;
  const linesHtml = lines.map(line => {
    const lineStart = offset; offset += line.length;
    return `<span class="slot-line">${[...line].map((c, k) => {
      const i = lineStart + k;
      const g = active.start + i;
      const filled = slotIsFilled(g);
      const preview = revealedWord && !filled && lockedWordStart === null;
      const current = !filled && !pendingSlots.has(g) && g === state.next && lockedWordStart === null;
      return `<span class="slot${filled ? ' filled' : preview ? ' revealed' : current ? ' current' : ''}" data-slot="${g}">${filled || preview ? displayLetter(displayWordChar(active.word, i, c), letterMode, k === 0) : '<span class="qmark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M8.2 8.6a3.9 3.9 0 1 1 5.5 3.6c-.9.4-1.7 1.1-1.7 2.3"/><circle cx="12" cy="19" r="1.8" fill="currentColor" stroke="none"/></svg><span class="qmark-text">?</span></span>'}</span>`;
    }).join('')}</span>`;
  }).join('');
  $('slots').innerHTML = `<span class="word-group active-word" style="--slot-count:${longest}" role="button" tabindex="0" aria-label="${letterModeLabel()}">${linesHtml}</span>`;
  const group = document.querySelector<HTMLElement>('.word-group.active-word');
  if (group) {
    group.onclick = () => setLetterMode(toggleLetterMode(letterMode));
    group.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLetterMode(toggleLetterMode(letterMode)); }
    };
  }
  renderHintButton();
  setPicture($('boardPic'), active.picture);
  (document.querySelector('.board-wrap') as HTMLElement).style.setProperty('--reveal', String(state.next/state.total));
  $('msg').textContent = msg;
  $('progressBar').style.width = `${state.next / state.total * 100}%`;
  const board = $('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
  board.style.aspectRatio = `${state.cols} / ${state.rows}`;
  board.style.width = `min(100%, calc((100dvh - 27.5rem) * ${state.cols / state.rows}), 520px)`;
  board.style.gridTemplateRows = `repeat(${state.rows}, 1fr)`;
  const nextIds = new Set(validNextPieces(state).map(p => p.id));
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      const piece = state.pieces.find(p => p.path.some(([cx, cy]) => cx === x && cy === y));
      const cell = document.createElement(piece ? 'button' : 'div');
      cell.className = `cell${piece ? ' tile' : ' empty'}`;
      if (piece) {
        const [c1,c2]=TILE_COLOR;cell.style.setProperty('--c1',c1);cell.style.setProperty('--c2',c2);
        cell.classList.add('head');
        cell.dataset.piece = piece.id;
        cell.dataset.letter = piece.letter;
        cell.dataset.word = String(piece.wordIndex);
        cell.classList.toggle('hint', hintPiece === piece.id);
        cell.classList.toggle('next-piece', nextIds.has(piece.id));
        cell.setAttribute('aria-label', `${piece.letter}, ${piece.dir}`);
        cell.dataset.dir = piece.dir;
        const wordStart = state.words[piece.wordIndex]?.start ?? 0;
        cell.innerHTML = `<span class="shape" aria-hidden="true"></span><span class="letter">${displayLetter(piece.letter, letterMode, piece.order === wordStart)}</span>`;
        cell.onclick = () => onTap(piece);
      }
      board.append(cell);
    }
  }
  preloadLetterClips([...currentWord(state).word], currentWord(state).word);
}

function slotElement(globalIndex: number): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.word-group.active-word .slot[data-slot="${globalIndex}"]`);
}

function revealLandedSlot(globalIndex: number, letter: string): void {
  pendingSlots.delete(globalIndex);
  const slot = slotElement(globalIndex);
  if (!slot) return;
  const active = displayedWord();
  slot.textContent = displayLetter(letter, letterMode, globalIndex === active.start);
  slot.classList.remove('current', 'revealed');
  slot.classList.add('filled');
  playLandingCelebration(slot);
}

function wordStillPending(wordStart: number, wordLength: number): boolean {
  return [...pendingSlots.keys()].some(index => index >= wordStart && index < wordStart + wordLength);
}

function onTap(piece: Piece): void {
  if (lockedWordStart !== null) return;
  const letterAudio = speakLetter(piece.letter);
  const tileEl = document.querySelector<HTMLElement>(`[data-piece="${piece.id}"]`);
  const slotIndex = state.next;
  const targetSlot = document.querySelector<HTMLElement>('.word-group.active-word .slot.current')
    ?? document.querySelectorAll<HTMLElement>('.word-group.active-word .slot')[slotIndex - displayedWord().start]
    ?? null;
  const tileRect = tileEl?.getBoundingClientRect();
  const slotRect = targetSlot?.getBoundingClientRect();
  const boardRect = $('board').getBoundingClientRect();
  const r = tap(state, piece.id);
  if (!r.ok) {
    streak = 0; thudSound();
    hintLadder = registerMiss(hintLadder, piece.id);
    state = r.state;
    saveLevelProgress();
    render(r.reason === 'blocked' || r.reason === 'stuck'
      ? (r.reason === 'stuck' ? (dict?.ui?.stuck || dict?.ui?.blocked || 'Ese camino está bloqueado. Piensa el orden.') : (dict?.ui?.blocked || 'Ese camino está bloqueado. Piensa el orden.'))
      : (dict?.ui?.wrong || 'Esa letra va después. Sin prisa.'));
    document.querySelectorAll(`[data-piece="${piece.id}"]`)
      .forEach(el => { el.classList.add('shake'); });
    return;
  }
  streak++;
  if (navigator.vibrate) navigator.vibrate(25);
  tileEl?.classList.add('escaping');
  const prevWord = currentWord(state);
  const finished = completedWord(state, r.state);
  pendingSlots.set(slotIndex, piece.letter);
  if (finished) lockedWordStart = prevWord.start;
  state = r.state;
  hintPiece = null;
  if (state.done || currentWord(state).start !== prevWord.start) {
    wordHintCount = 0;
    revealedWord = false;
    hintLadder = freshHintLadder();
  }
  saveLevelProgress();
  render('');
  const colors = TILE_COLOR;
  const reduceMotion = prefersReducedMotion();
  const gen = escapeGeneration;
  const flight = tileRect && slotRect
    ? playEscapeFlight({
      letter: displayLetter(piece.letter, letterMode,
        piece.order === (state.words[piece.wordIndex]?.start ?? 0)),
      cursive: letterMode === 'ligada',
      dir: piece.dir,
      colors,
      tileRect,
      boardRect,
      slotRect,
      reducedMotion: reduceMotion,
      onLand: () => {
        if (gen !== escapeGeneration) return;
        popSound();
        revealLandedSlot(slotIndex, piece.letter);
      },
    })
    : Promise.resolve().then(() => {
      if (gen !== escapeGeneration) return;
      revealLandedSlot(slotIndex, piece.letter);
    });
  landChain = landChain.then(() => flight).then(async () => {
    if (gen !== escapeGeneration) return;
    if (pendingSlots.has(slotIndex)) revealLandedSlot(slotIndex, piece.letter);
    if (finished && !wordStillPending(prevWord.start, prevWord.word.length)) {
      // Celebrate the finished word before the next one replaces it: the
      // completed word stays on screen, picture bounces, confetti falls,
      // praise plays, and the whole word is spoken completely. The lock
      // stays on until the celebration beat ends so taps cannot cut it.
      const isFinalWord = state.done && pendingSlots.size === 0;
      celebrateWord(isFinalWord);
      await letterAudio.then(() => playCompletedWord(finished.word, 0));
      await new Promise(r => setTimeout(r, prefersReducedMotion() ? 150 : 650));
      lockedWordStart = null;
      if (gen !== escapeGeneration) return;
      if (state.done && pendingSlots.size === 0) {
        winSound();
        clearLevelProgress();
        const s = score(state);
        stars += s;
        localStorage.setItem('el-stars', String(stars));
        setPicture($('ovPic'), state.picture);
        // v45 board celebration (Fabio): no plus signs -- a table of the
        // completed words, picture on the left of every row.
        $('ovText').innerHTML = `<span class="win-title">${dict?.ui?.win || '¡Muy bien! Escribiste'} ${'⭐'.repeat(s)}</span>`
          + '<span class="win-table">' + state.words.map(w =>
            `<span class="win-row"><span class="win-pic">${pictureMarkup(w.picture)}</span><span class="win-word">${displayOf(w.word)}</span></span>`,
          ).join('') + '</span>';
        document.documentElement.dataset.boardCelebration = 'done';
        $('overlay').classList.add('board-celebrate');
        $('overlay').hidden = false; confetti(90);
        render('');
        return;
      }
      render(`🔊 ${piece.letter} — ${letterName(piece.letter, lang)} · ${praise()} ${NEXT_Q[lang] ?? NEXT_Q.en}`);
      $('picture').classList.add('bounce');
      return;
    }
    if (!finished) {
      render(`🔊 ${piece.letter} — ${letterName(piece.letter, lang)} · ${praise()} ${NEXT_Q[lang] ?? NEXT_Q.en}`);
      if (!state.done) $('picture').classList.add('bounce');
    }
  });
}

// Display accents (es): tiles/audio keys stay unaccented (PLATANO), filled
// slots show correct spelling (PLÁTANO). Fabio v41 video.
const DISPLAY_ACCENTS: Record<string, string> = { ARBOL: 'ÁRBOL', LEON: 'LEÓN', LIMON: 'LIMÓN', AVION: 'AVIÓN', LAPIZ: 'LÁPIZ', RATON: 'RATÓN', PLATANO: 'PLÁTANO' };
const displayOf = (word: string): string => {
  const entry = wordBank().find(e => (Array.isArray(e) ? e[0] : e.word).toUpperCase() === word);
  return (!Array.isArray(entry) && entry?.display) || (lang === 'es' ? DISPLAY_ACCENTS[word] : undefined) || word;
};
// Multiword entries store letters joined (AGUJERONEGRO) and display spaced
// (AGUJERO NEGRO): letter i maps to the i-th non-space display character.
const displayWordChar = (word: string, i: number, c: string): string =>
  [...displayOf(word)].filter(ch => ch !== ' ')[i] ?? c;
const wordCelebrationSound = (): void => {
  [659, 784, 1046].forEach((f, i) => { beep(f, .15, 'triangle', .15, i * .1); });
};
// v45 recorded "Yay!" on every completed word (Fabio). Recorded clip only,
// never device TTS (0 voices on Fabio's phone); beeps stay as sparkle.
let yayBuffer: AudioBuffer | null = null;
async function playYay(): Promise<void> {
  try {
    unlockAudio();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    if (!yayBuffer) {
      const { YAY_CLIPS } = await import('./audio/yay');
      const bytes = Uint8Array.from(atob(YAY_CLIPS[voiceGender]), c => c.charCodeAt(0));
      yayBuffer = await audioCtx.decodeAudioData(bytes.buffer as ArrayBuffer);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = yayBuffer;
    src.connect(audioCtx.destination);
    src.start();
    document.documentElement.dataset.yay = 'played';
  } catch { /* celebration beeps already played */ }
}
function celebrateWord(isFinalWord: boolean): void {
  document.documentElement.dataset.celebration = isFinalWord ? 'level' : 'word';
  const group = document.querySelector('.word-group.active-word');
  group?.classList.remove('word-celebrate');
  void (group as HTMLElement | null)?.offsetWidth;
  group?.classList.add('word-celebrate');
  $('picture').classList.remove('bounce');
  void $('picture').offsetWidth;
  $('picture').classList.add('bounce');
  if (navigator.vibrate) navigator.vibrate(isFinalWord ? [40, 60, 40] : 40);
  if (isFinalWord) winSound(); else wordCelebrationSound();
  void playYay();
  confetti(isFinalWord ? 60 : 26);
  window.setTimeout(() => {
    group?.classList.remove('word-celebrate');
    if (document.documentElement.dataset.celebration) {
      delete document.documentElement.dataset.celebration;
    }
  }, prefersReducedMotion() ? 300 : 1400);
}
function confetti(count = 60): void {
  if (calmMode || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box=$('confetti'); box.innerHTML='';
  const bits: string[] = ['⭐','🎉','✨','🟡','🔵','🟣','🟢'];
  for(let i=0;i<count;i++){const s=document.createElement('span');s.textContent=bits[i%bits.length] as string;
    s.style.left=`${Math.random()*100}vw`;s.style.animationDelay=`${Math.random()*.5}s`;
    s.style.fontSize=`${14+Math.random()*22}px`;box.append(s);}
  setTimeout(()=>box.innerHTML='',3200);
}

// v45 calm mode (Fabio): whole game in gray tones, less excitement.
// Persisted, accessible toggle; confetti off, animations softened in CSS.
const CALM_T: Record<string, string> = aliasEn({
  es: '🩶 Calma', en: '🩶 Calm', it: '🩶 Calma',
  fr: '🩶 Calme', de: '🩶 Ruhe', pt: '🩶 Calma', ko: '🩶 차분하게', ja: '🩶 しずかに',});
let calmMode = false;
try { calmMode = localStorage.getItem('el-calm') === '1'; } catch { calmMode = false; }
function renderCalmButton(): void {
  const btn = document.getElementById('calm');
  if (!btn) return;
  btn.textContent = CALM_T[lang] ?? CALM_T.en ?? '🩶 Calm';
  btn.setAttribute('aria-pressed', String(calmMode));
  document.documentElement.dataset.calm = calmMode ? '1' : '0';
}
function setCalmMode(on: boolean): void {
  calmMode = on;
  try { localStorage.setItem('el-calm', on ? '1' : '0'); } catch { /* private mode */ }
  renderCalmButton();
}
document.getElementById('calm')?.addEventListener('click', () => setCalmMode(!calmMode));
renderCalmButton();

// --- Letra ligada toggle + hint ladder (Fabio, 2026-12-29) ---
const MODE_T: Record<string, { ligada: string; print: string }> = aliasEn({
  es: { ligada: 'Letra ligada', print: 'Mayúsculas' },
  en: { ligada: 'Joined-up letters', print: 'Capital letters' },
  it: { ligada: 'Corsivo', print: 'Stampatello' },
  fr: { ligada: 'Lettres attachées', print: 'Majuscules' },
  de: { ligada: 'Schreibschrift', print: 'Großbuchstaben' },
  pt: { ligada: 'Letra ligada', print: 'Maiúsculas' },
  ko: { ligada: '이어 쓰기', print: '바른 글자' },
  ja: { ligada: 'つなげ文字', print: 'ふつうの文字' },});
function letterModeLabel(): string {
  const t = MODE_T[lang] ?? MODE_T.en;
  return letterMode === 'ligada' ? (t?.print ?? 'Capital letters') : (t?.ligada ?? 'Joined-up letters');
}
function renderLetterModeButton(): void {
  const btn = document.getElementById('letterMode');
  if (!btn) return;
  // Sample shows the OTHER mode: tap to swap to it.
  btn.innerHTML = letterMode === 'ligada'
    ? '<span class="mode-sample mode-print">Aa</span>'
    : '<span class="mode-sample mode-ligada">Aa</span>';
  btn.setAttribute('aria-label', letterModeLabel());
  btn.title = letterModeLabel();
  btn.setAttribute('aria-pressed', String(letterMode === 'ligada'));
}
function setLetterMode(mode: LetterMode): void {
  letterMode = saveLetterMode(mode);
  renderLetterModeButton();
  render($('msg').textContent || '');
}
const HINT_LOCK_T: Record<string, (n: number) => string> = aliasEn({
  es: n => `🔒 Pista · prueba ${n} ${n === 1 ? 'vez' : 'veces'} más`,
  en: n => `🔒 Hint · try ${n} more ${n === 1 ? 'time' : 'times'}`,
  it: n => `🔒 Aiuto · prova ancora ${n} ${n === 1 ? 'volta' : 'volte'}`,
  fr: n => `🔒 Indice · essaie encore ${n} ${n === 1 ? 'fois' : 'fois'}`,
  de: n => `🔒 Tipp · versuch es noch ${n}×`,
  pt: n => `🔒 Dica · tenta mais ${n} ${n === 1 ? 'vez' : 'vezes'}`,
  ko: n => `🔒 힌트 · ${n}번 더 해 보세요`,
  ja: n => `🔒 ヒント · あと${n}回ためしてね`,});
const HINT_WAIT_T: Record<string, (s: number) => string> = aliasEn({
  es: s => `🔒 Pista · piensa ${s}s`, en: s => `🔒 Hint · think ${s}s`,
  it: s => `🔒 Aiuto · pensa ${s}s`, fr: s => `🔒 Indice · réfléchis ${s}s`,
  de: s => `🔒 Tipp · denk nach ${s}s`, pt: s => `🔒 Dica · pensa ${s}s`,
  ko: s => `🔒 힌트 · ${s}초 생각해요`, ja: s => `🔒 ヒント · ${s}秒かんがえてね`,});
let hintTick: number | undefined;
function renderHintButton(): void {
  const btn = $('hint') as HTMLButtonElement;
  const wait = hintWaitSeconds(hintLadder);
  const unlocked = wait === 0 && hintUnlocked(hintLadder);
  btn.disabled = !unlocked;
  btn.classList.toggle('hint-locked', !unlocked);
  document.documentElement.dataset.hintStage = String(hintLadder.stage);
  document.documentElement.dataset.hintUnlocked = String(unlocked);
  document.documentElement.dataset.hintWait = String(wait);
  btn.textContent = unlocked
    ? `💡 ${dict?.ui?.hint || 'Pista'}`
    : missesToUnlock(hintLadder) > 0 && hintLadder.stage === 0
      ? `${(HINT_LOCK_T[lang] ?? HINT_LOCK_T.en)?.(missesToUnlock(hintLadder)) ?? '🔒 Hint'} · ${wait}s`
      : (HINT_WAIT_T[lang] ?? HINT_WAIT_T.en)?.(wait) ?? `🔒 Hint ${wait}s`;
  window.clearInterval(hintTick);
  if (!unlocked) hintTick = window.setInterval(renderHintButton, 1000);
}
$('letterMode').onclick = () => setLetterMode(toggleLetterMode(letterMode));

$('speak').onclick = speakWord;
$('hint').onclick = () => {
  const next = nextHintStage(hintLadder);
  if (!next) { renderHintButton(); return; }
  hintLadder = next.ladder;
  wordHintCount = next.stage;
  state.hints++;
  const word = currentWord(state).word;
  const HINT_T: Record<string, {dirs: Record<string,string>; text: (l:string,n:string,d:string,a:string)=>string}> = {
    es:{dirs:{up:'arriba',down:'abajo',left:'izquierda',right:'derecha'},text:(l,n,d,a)=>`💡 Pista: toca la letra ${l} (${n}). Está brillando y sale hacia ${d} ${a}`},
    en:{dirs:{up:'up',down:'down',left:'left',right:'right'},text:(l,n,d,a)=>`💡 Hint: tap the letter ${l} (${n}). It is glowing and leaves ${d} ${a}`},
    it:{dirs:{up:'su',down:'giù',left:'sinistra',right:'destra'},text:(l,n,d,a)=>`💡 Aiuto: tocca la lettera ${l} (${n}). Sta brillando ed esce verso ${d} ${a}`},
    fr:{dirs:{up:'en haut',down:'en bas',left:'à gauche',right:'à droite'},text:(l,n,d,a)=>`💡 Indice : touche la lettre ${l} (${n}). Elle brille et sort ${d} ${a}`},
    de:{dirs:{up:'nach oben',down:'nach unten',left:'nach links',right:'nach rechts'},text:(l,n,d,a)=>`💡 Tipp: Tippe auf den Buchstaben ${l} (${n}). Er leuchtet und läuft ${d} ${a}`},
    ko:{dirs:{up:'위로',down:'아래로',left:'왼쪽으로',right:'오른쪽으로'},text:(l,n,d,a)=>`💡 힌트: 글자 ${l} (${n})를 눌러요. 빛나고 있고 ${d} 나가요 ${a}`},
    ja:{dirs:{up:'上',down:'下',left:'左',right:'右'},text:(l,n,d,a)=>`💡 ヒント：もじ ${l} (${n}) を押してね。光っていて ${d} へ出るよ ${a}`},
    pt:{dirs:{up:'para cima',down:'para baixo',left:'para a esquerda',right:'para a direita'},text:(l,n,d,a)=>`💡 Dica: toca na letra ${l} (${n}). Está a brilhar e sai ${d} ${a}`},
  };
  aliasEn(HINT_T);
  const ht = (HINT_T[lang] ?? HINT_T.en) as NonNullable<typeof HINT_T.en>;
  if (next.stage === 1) {
    // Highlight the next correct tile only. Letters stay hidden.
    const h = hint(state, 0);
    hintPiece = h.pieceId ?? null;
    revealedWord = false;
    saveLevelProgress();
    render(ht.text(h.letter, letterName(h.letter, lang), (h.dir && ht.dirs[h.dir]) || '', h.dir ? ARROW[h.dir] : ''));
    speakLetter(h.letter, true);
    return;
  }
  if (next.stage === 2) {
    // Say the complete word aloud. Letters still stay hidden.
    hintPiece = null;
    revealedWord = false;
    const listenT: Record<string, string> = {
      es: '💡 Escucha la palabra completa…', en: '💡 Listen to the whole word…',
      it: '💡 Ascolta la parola intera…', fr: '💡 Écoute le mot entier…',
      de: '💡 Hör dir das ganze Wort an…', pt: '💡 Ouve a palavra completa…',
      ko: '💡 단어 전체를 들어 보세요…', ja: '💡 ことば全体を きいてね…',
    };
    aliasEn(listenT);
    saveLevelProgress();
    render(listenT[lang] ?? listenT.en ?? '');
    void playCompletedWord(word, 0);
    return;
  }
  // Stage 3: only now show all the letters, in the current display mode.
  hintPiece = null;
  revealedWord = true;
  const revealT: Record<string, (w: string) => string> = {
    es: w => `💡 La palabra es ${w}`,
    en: w => `💡 The word is ${w}`,
    it: w => `💡 La parola è ${w}`,
    fr: w => `💡 Le mot est ${w}`,
    de: w => `💡 Das Wort ist ${w}`,
    pt: w => `💡 A palavra é ${w}`,
    ko: w => `💡 단어는 ${w}예요`,
    ja: w => `💡 ことばは ${w} だよ`,
  };
  aliasEn(revealT);
  saveLevelProgress();
  render((revealT[lang] ?? revealT.en)?.(displayWord(word, letterMode)) ?? word);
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
const applyProfile = (draft: ProfileDraft | SettingsDraft): void => {
  profile = saveProfile(draft);
  lang = normalizeLang(draft.language);
  renderProfilePill(profile, dict?.ui?.settings || 'Profile and settings');
};
const startGame = (): void => {
  hideWelcome();
  gameStarted = true;
  loadLang();
};
const presentWelcome = (draft: ProfileDraft): void => {
  lang = normalizeLang(draft.language);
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
  const draft = draftFromBrowser(preferredLanguages);
  presentWelcome({ ...draft, language: matchLocale(preferredLanguages) as typeof draft.language });
};
$('profilePill').onclick = () => {
  if (!profile) return;
  openProfileModal({ ...profile, voice: voiceGender }, copyFromDict(dict?.ui), (draft) => {
    applyProfile(draft);
    voiceGender = saveVoicePreference(draft.voice);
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
    void speakLetter(lang === 'ko' ? '사' : lang === 'ja' ? 'ね' : 'L', true);
  }, 650);
  setTimeout(showDiag, 900);
};
$('version').textContent = versionStamp();
const UPDATE_LABELS: Record<string, { message: string; update: string; dismiss: string }> = aliasEn({
  es: { message: 'Hay una versión nueva.', update: 'Actualizar ahora', dismiss: 'Cerrar' },
  en: { message: 'A new version is ready.', update: 'Update now', dismiss: 'Dismiss' },
  it: { message: 'È pronta una nuova versione.', update: 'Aggiorna ora', dismiss: 'Chiudi' },
  fr: { message: 'Une nouvelle version est prête.', update: 'Mettre à jour', dismiss: 'Fermer' },
  de: { message: 'Eine neue Version ist bereit.', update: 'Jetzt aktualisieren', dismiss: 'Schließen' },
  pt: { message: 'Há uma nova versão.', update: 'Atualizar agora', dismiss: 'Fechar' },
  ko: { message: '새 버전이 준비됐어요.', update: '지금 업데이트', dismiss: '닫기' },
  ja: { message: '新しいバージョンがあります。', update: '今すぐ更新', dismiss: '閉じる' },});
installUpdateBanner({ labels: UPDATE_LABELS[lang] ?? UPDATE_LABELS.en });
boot();
