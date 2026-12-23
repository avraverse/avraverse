/* Avraverse Workout — voice, media session, keep-alive audio, wake lock.
   Loaded as a static file (no build step). Safe to call when APIs are missing. */
(function (global) {
  'use strict';

  var audioEl = null;
  var silentUri = null;
  var wakeLock = null;
  var sessionBound = false;
  var handlers = {};
  var keepAliveWanted = false;

  function canSpeak() {
    try {
      return typeof global.speechSynthesis !== 'undefined' &&
        typeof global.SpeechSynthesisUtterance === 'function';
    } catch (e) {
      return false;
    }
  }

  function cancelSpeech() {
    if (!canSpeak()) return;
    try { global.speechSynthesis.cancel(); } catch (e) {}
  }

  function speak(text, opts) {
    if (!canSpeak() || text == null || text === '') return false;
    try {
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(String(text));
      u.lang = (opts && opts.lang) || 'en-US';
      u.rate = (opts && opts.rate) || 1.18;
      u.pitch = (opts && opts.pitch) || 1;
      u.volume = (opts && opts.volume) || 1;
      global.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  function makeSilentWavUri() {
    if (silentUri) return silentUri;
    var sampleRate = 8000;
    var samples = 800; /* 0.1 s of 8-bit mono PCM silence, looped */
    var bytes = new Uint8Array(44 + samples);
    var view = new DataView(bytes.buffer);
    function writeStr(off, s) {
      for (var i = 0; i < s.length; i++) bytes[off + i] = s.charCodeAt(i);
    }
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + samples, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    writeStr(36, 'data');
    view.setUint32(40, samples, true);
    bytes.fill(128, 44);
    var bin = '';
    for (var j = 0; j < bytes.length; j++) bin += String.fromCharCode(bytes[j]);
    silentUri = 'data:audio/wav;base64,' + global.btoa(bin);
    return silentUri;
  }

  function ensureAudio() {
    if (audioEl) return audioEl;
    audioEl = global.document.getElementById('keepAliveAudio');
    if (!audioEl) {
      audioEl = global.document.createElement('audio');
      audioEl.id = 'keepAliveAudio';
      global.document.body.appendChild(audioEl);
    }
    audioEl.setAttribute('playsinline', '');
    audioEl.setAttribute('webkit-playsinline', '');
    audioEl.loop = true;
    audioEl.preload = 'auto';
    audioEl.controls = false;
    if (!audioEl.getAttribute('src')) audioEl.src = makeSilentWavUri();
    return audioEl;
  }

  function setPlaybackState(state) {
    if (!('mediaSession' in global.navigator)) return;
    try { global.navigator.mediaSession.playbackState = state; } catch (e) {}
  }

  function artwork() {
    return [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
    ];
  }

  function updateMetadata(info) {
    if (!('mediaSession' in global.navigator) || typeof global.MediaMetadata !== 'function') return;
    var meta = info || {};
    try {
      global.navigator.mediaSession.metadata = new global.MediaMetadata({
        title: meta.title || 'Workout',
        artist: 'Avraverse Workout',
        album: meta.album || 'Avraverse Workout',
        artwork: artwork()
      });
    } catch (e) {}
  }

  function bindSession(nextHandlers) {
    handlers = nextHandlers || {};
    if (!('mediaSession' in global.navigator) || sessionBound) return;
    sessionBound = true;
    var actions = {
      play: function () { if (handlers.onPlay) handlers.onPlay(); },
      pause: function () { if (handlers.onPause) handlers.onPause(); },
      nexttrack: function () { if (handlers.onNext) handlers.onNext(); },
      stop: function () { if (handlers.onStop) handlers.onStop(); }
    };
    Object.keys(actions).forEach(function (name) {
      try { global.navigator.mediaSession.setActionHandler(name, actions[name]); } catch (e) {}
    });
  }

  function startKeepAlive() {
    keepAliveWanted = true;
    var el = ensureAudio();
    try {
      var playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () {});
      }
    } catch (e) {}
    setPlaybackState('playing');
  }

  function pauseKeepAlive() {
    keepAliveWanted = false;
    try { if (audioEl) audioEl.pause(); } catch (e) {}
    setPlaybackState('paused');
  }

  function stopKeepAlive() {
    keepAliveWanted = false;
    try {
      if (audioEl) {
        audioEl.pause();
        try { audioEl.currentTime = 0; } catch (e) {}
      }
    } catch (e) {}
    setPlaybackState('none');
    if ('mediaSession' in global.navigator) {
      try { global.navigator.mediaSession.metadata = null; } catch (e) {}
    }
  }

  function resumeKeepAliveIfNeeded() {
    if (!keepAliveWanted) return;
    startKeepAlive();
  }

  async function acquireWakeLock() {
    try {
      if (!('wakeLock' in global.navigator)) return;
      if (wakeLock) return;
      wakeLock = await global.navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', function () { wakeLock = null; });
    } catch (e) {
      wakeLock = null;
    }
  }

  async function releaseWakeLock() {
    try { if (wakeLock) await wakeLock.release(); } catch (e) {}
    wakeLock = null;
  }

  function now() {
    return Date.now();
  }

  global.WorkoutAudio = {
    canSpeak: canSpeak,
    cancelSpeech: cancelSpeech,
    speak: speak,
    startKeepAlive: startKeepAlive,
    pauseKeepAlive: pauseKeepAlive,
    stopKeepAlive: stopKeepAlive,
    resumeKeepAliveIfNeeded: resumeKeepAliveIfNeeded,
    bindSession: bindSession,
    updateMetadata: updateMetadata,
    setPlaybackState: setPlaybackState,
    acquireWakeLock: acquireWakeLock,
    releaseWakeLock: releaseWakeLock,
    now: now,
    makeSilentWavUri: makeSilentWavUri
  };
})(window);
