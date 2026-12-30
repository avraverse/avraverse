/* Avra Workout — voice, media session, keep-alive audio, wake lock.
   Loaded as a static file (no build step). Safe to call when APIs are missing. */
(function (global) {
  'use strict';

  var KEEP_ALIVE_SECONDS = 20;
  var KEEP_ALIVE_RATE = 8000;
  var audioEl = null;
  var beepEl = null;
  var streamEl = null;
  var silentUri = null;
  var wakeLock = null;
  var sessionBound = false;
  var handlers = {};
  var keepAliveWanted = false;
  var keepAliveBound = false;
  var heldContext = null;
  var holdNodes = null;
  var streamDest = null;
  var toneCache = {};
  var cachedVoices = [];
  var voicesBound = false;
  var speakTimer = 0;
  var clipCache = {};
  var clipSources = [];
  var clipPlayingUntil = 0;
  var lastCue = null;
  var cueLog = [];
  var lastContext = null;
  var masterFor = null;
  var masterNode = null;
  var cueGeneration = 0;
  /* Music-friendly is the default: no silent keep-alive media element and no
     Media Session playback, because Android Chrome treats a long/looping
     media element as full audio-focus gain and pauses other apps' music
     (Amazon Music stopped at every beep, Fabio 2026-12-30). Short Web Audio
     oscillator beeps mix over music instead. Turning this off restores the
     background keep-alive + notification card, which may pause other music. */
  var musicFriendly = true;
  var SPEAK_AFTER_CANCEL_MS = 60;

  function canSpeak() {
    try {
      return typeof global.speechSynthesis !== 'undefined' &&
        typeof global.SpeechSynthesisUtterance === 'function';
    } catch (e) {
      return false;
    }
  }

  function refreshVoices() {
    if (!canSpeak()) {
      cachedVoices = [];
      return cachedVoices;
    }
    try {
      cachedVoices = global.speechSynthesis.getVoices() || [];
    } catch (e) {
      cachedVoices = [];
    }
    return cachedVoices;
  }

  function bindVoices() {
    if (!canSpeak() || voicesBound) return;
    voicesBound = true;
    refreshVoices();
    try {
      if (typeof global.speechSynthesis.addEventListener === 'function') {
        global.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      } else {
        global.speechSynthesis.onvoiceschanged = refreshVoices;
      }
    } catch (e) {}
  }

  function pickVoice(lang) {
    var voices = refreshVoices();
    if (!voices.length) return null;
    var want = String(lang || '').toLowerCase();
    var prefix = want.split('-')[0];
    var i;
    for (i = 0; i < voices.length; i++) {
      if (voices[i] && voices[i].lang && String(voices[i].lang).toLowerCase() === want) return voices[i];
    }
    for (i = 0; i < voices.length; i++) {
      if (voices[i] && voices[i].lang && String(voices[i].lang).toLowerCase().indexOf(prefix) === 0) return voices[i];
    }
    return null;
  }

  function speechBusy() {
    if (!canSpeak()) return false;
    try {
      return !!(global.speechSynthesis.speaking || global.speechSynthesis.pending);
    } catch (e) {
      return false;
    }
  }

  function isSpeaking() {
    return speechBusy() || Date.now() < clipPlayingUntil;
  }

  /* Recorded cues: Fabio's phone Chrome has 0 TTS voices, so
     speechSynthesis cues were silent. Recorded clips (en/es, pinned
     voice, tools/generate-voice-cues.py) play through WebAudio and mix
     over other apps' music without asking Android for audio focus. */
  function recordedPack(lang) {
    var packs = global.WorkoutVoiceClips || {};
    var key = String(lang || 'en').toLowerCase().split('-')[0];
    return packs[key] || null;
  }
  function voiceStatus(lang) {
    var pack = recordedPack(lang);
    return {
      recorded: pack ? Object.keys(pack).length : 0,
      deviceVoices: refreshVoices().length,
      canSpeak: canSpeak(),
      lastCue: lastCue,
      log: cueLog.slice(),
      contextState: lastContext ? lastContext.state : 'none',
      contextTime: lastContext ? Math.round(lastContext.currentTime * 100) / 100 : null
    };
  }
  function noteCue(keys, result, detail) {
    lastCue = { keys: (keys || []).join('+'), result: result, detail: detail || '', at: Date.now() };
    cueLog.push(lastCue);
    if (cueLog.length > 30) cueLog = cueLog.slice(-30);
    return lastCue;
  }
  /* Louder than the music bed without clipping: gain into a compressor.
     Test cue at gain 1 was audible alone but announcements over Amazon
     Music were not heard (Fabio 2026-12-30), so cues get headroom. */
  function master(ac) {
    if (masterFor === ac && masterNode) return masterNode;
    var gain = ac.createGain();
    gain.gain.value = 1.6;
    var out = gain;
    if (typeof ac.createDynamicsCompressor === 'function') {
      var comp = ac.createDynamicsCompressor();
      gain.connect(comp);
      out = comp;
    }
    out.connect(ac.destination);
    masterFor = ac;
    masterNode = gain;
    return gain;
  }
  function stopClips() {
    clipSources.forEach(function (src) { try { src.stop(); } catch (e) {} });
    clipSources = [];
    clipPlayingUntil = 0;
  }
  function decodeClip(ac, b64) {
    if (clipCache[b64]) return clipCache[b64];
    var bin = global.atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var pending = ac.decodeAudioData(bytes.buffer.slice(0));
    clipCache[b64] = pending;
    /* A rejected decode must never be cached: one failure while the context
       was suspended used to silence that number for the whole session. */
    if (pending && typeof pending.catch === 'function') {
      pending.catch(function () { if (clipCache[b64] === pending) delete clipCache[b64]; });
    }
    return pending;
  }
  /* Decode every clip up front, inside the Start/Test tap, so minute-start
     and count cues never wait on decode (or fail on it) mid-workout. */
  function preloadCues(lang, ac) {
    if (ac) lastContext = ac;
    var pack = recordedPack(lang);
    if (!pack || !ac) return Promise.resolve(0);
    var keys = Object.keys(pack);
    return Promise.all(keys.map(function (k) {
      return decodeClip(ac, pack[k]).then(function () { return 1; }, function () { return 0; });
    })).then(function (done) {
      var n = done.reduce(function (a, b) { return a + b; }, 0);
      noteCue(['preload'], n === keys.length ? 'ready' : 'partial', n + '/' + keys.length + ' clips, context ' + ac.state);
      return n;
    });
  }
  function ensureRunning(ac) {
    if (!ac) return Promise.resolve(false);
    if (ac.state === 'running') return Promise.resolve(true);
    var resumed;
    try { resumed = ac.resume(); } catch (e) { return Promise.resolve(false); }
    if (!resumed || typeof resumed.then !== 'function') return Promise.resolve(ac.state === 'running');
    return Promise.race([
      resumed.then(function () { return ac.state === 'running'; }, function () { return false; }),
      new Promise(function (resolve) { global.setTimeout(function () { resolve(ac.state === 'running'); }, 900); })
    ]);
  }
  function startBuffers(ac, buffers, atTime, track) {
    var t = atTime;
    var sources = [];
    buffers.forEach(function (buf) {
      var src = ac.createBufferSource();
      var gain = ac.createGain();
      gain.gain.value = 1;
      src.buffer = buf;
      src.connect(gain);
      gain.connect(master(ac));
      src.start(t);
      sources.push(src);
      if (track) clipSources.push(src);
      t += buf.duration + 0.06;
    });
    return { sources: sources, endsAt: t };
  }
  function playRecordedCue(keys, lang, ac) {
    if (ac) lastContext = ac;
    var pack = recordedPack(lang);
    if (!pack || !keys || !keys.length) { noteCue(keys, 'error', 'no recorded pack'); return false; }
    if (!ac) { noteCue(keys, 'error', 'no audio context'); return false; }
    var clips = keys.map(function (k) { return pack[k]; });
    if (clips.some(function (c) { return !c; })) { noteCue(keys, 'error', 'missing clip'); return false; }
    stopClips();
    var generation = ++cueGeneration;
    noteCue(keys, 'pending', 'context ' + ac.state);
    clipPlayingUntil = Date.now() + 1200;
    /* Wait for the context to actually run before scheduling: scheduling
       into a suspended/interrupted context and letting the next count cue
       cancel it was a silent-cue path. Errors are recorded, never swallowed. */
    ensureRunning(ac).then(function (running) {
      if (generation !== cueGeneration) return null;
      if (!running) {
        clipPlayingUntil = 0;
        noteCue(keys, 'error', 'audio context ' + ac.state + ' (tap Test voice cue)');
        return null;
      }
      return Promise.all(clips.map(function (c) { return decodeClip(ac, c); }));
    }).then(function (buffers) {
      if (!buffers || generation !== cueGeneration) return;
      var played = startBuffers(ac, buffers, ac.currentTime + 0.02, true);
      clipPlayingUntil = Date.now() + Math.max(0, (played.endsAt - ac.currentTime) * 1000);
      noteCue(keys, 'played', 'context running, gain 1.6, t=' + Math.round(ac.currentTime * 100) / 100);
    }).catch(function (err) {
      if (generation !== cueGeneration) return;
      clipPlayingUntil = 0;
      noteCue(keys, 'error', 'decode failed: ' + (err && err.message ? err.message : err));
    });
    return true;
  }
  /* Pre-schedule a recorded cue on the audio clock (background-safe, like
     scheduleBeep). Returns a cancel function, or null if not ready. */
  function scheduleRecordedCue(keys, lang, ac, delaySec) {
    if (ac) lastContext = ac;
    var pack = recordedPack(lang);
    if (!pack || !ac || ac.state !== 'running' || !keys || !keys.length) return null;
    var clips = keys.map(function (k) { return pack[k]; });
    if (clips.some(function (c) { return !c; })) return null;
    var cancelled = false;
    var sources = [];
    var targetAt = ac.currentTime + Math.max(0, delaySec || 0);
    Promise.all(clips.map(function (c) { return decodeClip(ac, c); }))
      .then(function (buffers) {
        if (cancelled) return;
        var at = Math.max(targetAt, ac.currentTime + 0.02);
        sources = startBuffers(ac, buffers, at, false).sources;
        noteCue(keys, 'scheduled', 'in ' + Math.round(delaySec || 0) + 's');
      })
      .catch(function (err) {
        noteCue(keys, 'error', 'schedule decode failed: ' + (err && err.message ? err.message : err));
      });
    return function () {
      cancelled = true;
      sources.forEach(function (src) { try { src.stop(); } catch (e) {} });
      sources = [];
    };
  }

  function resumeIfPaused() {
    if (!canSpeak()) return;
    try {
      if (global.speechSynthesis.paused) global.speechSynthesis.resume();
    } catch (e) {}
  }

  function clearSpeakTimer() {
    if (!speakTimer) return;
    try { global.clearTimeout(speakTimer); } catch (e) {}
    speakTimer = 0;
  }

  function cancelSpeech() {
    clearSpeakTimer();
    stopClips();
    if (!canSpeak()) return;
    try { global.speechSynthesis.cancel(); } catch (e) {}
  }

  function speakNow(text, opts) {
    var u = new global.SpeechSynthesisUtterance(String(text));
    var lang = (opts && opts.lang) || 'en-US';
    var voice = pickVoice(lang);
    u.lang = lang;
    if (voice) u.voice = voice;
    u.rate = (opts && opts.rate) || 1.18;
    u.pitch = (opts && opts.pitch) || 1;
    u.volume = (opts && opts.volume != null) ? opts.volume : 1;
    resumeIfPaused();
    global.speechSynthesis.speak(u);
  }

  /* Android Chrome needs a user gesture before later spoken cues can play.
     Call this synchronously from Start / Resume. A silent utterance is enough. */
  function unlockSpeech() {
    if (!refreshVoices().length) return !!recordedPack('en');
    if (!canSpeak()) return false;
    try {
      bindVoices();
      refreshVoices();
      resumeIfPaused();
      if (speechBusy()) return true;
      var u = new global.SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.rate = 2;
      global.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  function speak(text, opts) {
    if (opts && opts.cueKeys && playRecordedCue(opts.cueKeys, opts.lang, opts.ac)) return true;
    if (!refreshVoices().length) return false;
    if (!canSpeak() || text == null || text === '') return false;
    try {
      bindVoices();
      resumeIfPaused();
      clearSpeakTimer();
      /* Android Chrome often drops the new utterance if cancel() runs while idle,
         or if speak() follows cancel() in the same turn. */
      if (speechBusy()) {
        try { global.speechSynthesis.cancel(); } catch (e) {}
        speakTimer = global.setTimeout(function () {
          speakTimer = 0;
          try { speakNow(text, opts); } catch (e) {}
        }, SPEAK_AFTER_CANCEL_MS);
        return true;
      }
      speakNow(text, opts);
      return true;
    } catch (e) {
      return false;
    }
  }

  bindVoices();

  function writeStr(bytes, off, s) {
    for (var i = 0; i < s.length; i++) bytes[off + i] = s.charCodeAt(i);
  }

  function bytesToBase64(bytes) {
    var chunk = 0x8000;
    var bin = '';
    for (var i = 0; i < bytes.length; i += chunk) {
      var slice = bytes.subarray(i, Math.min(i + chunk, bytes.length));
      bin += String.fromCharCode.apply(null, slice);
    }
    return global.btoa(bin);
  }

  function encodeWav(sampleRate, samples, fillSample) {
    var dataBytes = samples * 2;
    var bytes = new Uint8Array(44 + dataBytes);
    var view = new DataView(bytes.buffer);
    writeStr(bytes, 0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(bytes, 8, 'WAVE');
    writeStr(bytes, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(bytes, 36, 'data');
    view.setUint32(40, dataBytes, true);
    for (var i = 0; i < samples; i++) {
      view.setInt16(44 + i * 2, fillSample(i), true);
    }
    return 'data:audio/wav;base64,' + bytesToBase64(bytes);
  }

  /* Android Chrome drops a short pure-silence loop, so the keep-alive clip is
     20 s of 16-bit PCM with ±1 LSB dither. That stays inaudible and still
     counts as real playback for the Media Session card. */
  function makeSilentWavUri() {
    if (silentUri) return silentUri;
    var samples = KEEP_ALIVE_RATE * KEEP_ALIVE_SECONDS;
    silentUri = encodeWav(KEEP_ALIVE_RATE, samples, function (i) {
      return (i & 1) ? 1 : -1;
    });
    return silentUri;
  }

  function makeToneWavUri(freq, dur, vol) {
    var key = String(freq) + '|' + String(dur) + '|' + String(vol);
    if (toneCache[key]) return toneCache[key];
    var sampleRate = 8000;
    var samples = Math.max(1, Math.round(sampleRate * (dur || 0.12)));
    var amp = Math.max(0.02, Math.min(0.4, vol || 0.18)) * 32767;
    toneCache[key] = encodeWav(sampleRate, samples, function (i) {
      var t = i / sampleRate;
      var env = Math.max(0, 1 - t / (dur || 0.12));
      return Math.round(Math.sin(2 * Math.PI * freq * t) * amp * env);
    });
    return toneCache[key];
  }

  function bindKeepAliveRecovery(el) {
    if (keepAliveBound || !el || typeof el.addEventListener !== 'function') return;
    keepAliveBound = true;
    /* Never auto-replay on 'pause': that pause is usually another app taking
       audio focus, and replaying steals it straight back (the music fight).
       Resume only from Start/Resume/visibility in the page. */
    el.addEventListener('ended', function () {
      if (!keepAliveWanted) return;
      try { el.currentTime = 0; } catch (e) {}
      playElement(el);
    });
  }

  function playElement(el) {
    if (!el) return;
    try {
      var playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () {});
      }
    } catch (e) {}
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
    bindKeepAliveRecovery(audioEl);
    return audioEl;
  }

  function ensureBeepAudio() {
    if (beepEl) return beepEl;
    beepEl = global.document.getElementById('fallbackBeepAudio');
    if (!beepEl) {
      beepEl = global.document.createElement('audio');
      beepEl.id = 'fallbackBeepAudio';
      beepEl.setAttribute('playsinline', '');
      beepEl.setAttribute('webkit-playsinline', '');
      beepEl.preload = 'auto';
      beepEl.controls = false;
      if (global.document.body) global.document.body.appendChild(beepEl);
    }
    return beepEl;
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
        title: meta.title || 'Avra Workout',
        artist: 'Avra Workout',
        album: meta.album || 'Avra Workout',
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

  function setMusicFriendly(value) {
    musicFriendly = value !== false;
    if (musicFriendly) {
      try { if (audioEl) audioEl.pause(); } catch (e) {}
      try { if (streamEl) { streamEl.pause(); streamEl.srcObject = null; } } catch (e) {}
      streamDest = null;
      setPlaybackState('none');
    } else if (keepAliveWanted) {
      startKeepAlive();
    }
    return musicFriendly;
  }

  function startKeepAlive() {
    keepAliveWanted = true;
    if (musicFriendly) {
      /* No media element, no Media Session playback: nothing here may ask
         Android for audio focus, so other apps' music keeps playing. */
      setPlaybackState('none');
      return;
    }
    var el = ensureAudio();
    if (el.paused !== false) playElement(el);
    playStreamKeepAlive();
    setPlaybackState('playing');
  }

  function pauseKeepAlive() {
    keepAliveWanted = false;
    try { if (audioEl) audioEl.pause(); } catch (e) {}
    try { if (streamEl) streamEl.pause(); } catch (e) {}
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
    try {
      if (streamEl) {
        streamEl.pause();
      }
    } catch (e) {}
    setPlaybackState('none');
    if ('mediaSession' in global.navigator) {
      try { global.navigator.mediaSession.metadata = null; } catch (e) {}
    }
  }

  function resumeKeepAliveIfNeeded() {
    if (!keepAliveWanted || musicFriendly) return;
    var el = ensureAudio();
    if (el.paused !== false) playElement(el);
    playStreamKeepAlive();
    setPlaybackState('playing');
  }

  function resumeAudioContext(ac) {
    if (!ac || typeof ac.resume !== 'function') return Promise.resolve();
    if (ac.state !== 'suspended') return Promise.resolve();
    try {
      var resumed = ac.resume();
      if (resumed && typeof resumed.then === 'function') return resumed;
    } catch (e) {}
    return Promise.resolve();
  }

  function ensureStreamAudio() {
    if (streamEl) return streamEl;
    streamEl = global.document.getElementById('streamKeepAliveAudio');
    if (!streamEl) {
      streamEl = global.document.createElement('audio');
      streamEl.id = 'streamKeepAliveAudio';
      streamEl.setAttribute('playsinline', '');
      streamEl.setAttribute('webkit-playsinline', '');
      streamEl.preload = 'auto';
      streamEl.controls = false;
      streamEl.muted = false;
      if (global.document.body) global.document.body.appendChild(streamEl);
    }
    return streamEl;
  }

  function playStreamKeepAlive() {
    if (!keepAliveWanted || !streamEl || !streamEl.srcObject) return;
    /* One HTML audio player owns the Media Session card. The stream is only
       a fallback if the WAV keep-alive is not actually playing. */
    if (audioEl && audioEl.paused === false) {
      try { if (streamEl.paused === false) streamEl.pause(); } catch (e) {}
      return;
    }
    if (streamEl.paused !== false) playElement(streamEl);
  }

  function stopHoldNodes() {
    if (!holdNodes) return;
    try { if (holdNodes.osc) holdNodes.osc.stop(); } catch (e) {}
    try { if (holdNodes.osc) holdNodes.osc.disconnect(); } catch (e) {}
    try { if (holdNodes.gain) holdNodes.gain.disconnect(); } catch (e) {}
    holdNodes = null;
  }

  function holdAudioContext(ac) {
    if (!ac) return;
    resumeAudioContext(ac);
    if (heldContext === ac && holdNodes) {
      playStreamKeepAlive();
      return;
    }
    releaseAudioContext();
    heldContext = ac;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.frequency.value = 20;
      gain.gain.value = 0.00001;
      osc.connect(gain);
      gain.connect(ac.destination);
      streamDest = null;
      /* The stream element is another media player asking for audio focus;
         in music-friendly mode the inaudible oscillator hold is enough. */
      if (!musicFriendly && typeof ac.createMediaStreamDestination === 'function') {
        try {
          streamDest = ac.createMediaStreamDestination();
          gain.connect(streamDest);
          var streamAudio = ensureStreamAudio();
          streamAudio.srcObject = streamDest.stream;
          if (keepAliveWanted) playElement(streamAudio);
        } catch (e) {
          streamDest = null;
        }
      }
      osc.start();
      holdNodes = { osc: osc, gain: gain };
    } catch (e) {
      holdNodes = null;
    }
  }

  function releaseAudioContext() {
    stopHoldNodes();
    heldContext = null;
    streamDest = null;
    try {
      if (streamEl) {
        streamEl.pause();
        streamEl.srcObject = null;
      }
    } catch (e) {}
  }

  function beepDestination(ac) {
    if (streamDest && heldContext === ac) return streamDest;
    return ac.destination;
  }

  function synthBeep(ac, freq, dur, vol, atTime) {
    var o = ac.createOscillator();
    var g = ac.createGain();
    var t = typeof atTime === 'number' ? atTime : ac.currentTime;
    var length = dur || 0.12;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    o.connect(g);
    g.connect(beepDestination(ac));
    if (beepDestination(ac) !== ac.destination) {
      try { g.connect(ac.destination); } catch (e) {}
    }
    o.start(t);
    o.stop(t + length);
    return o;
  }

  /* Pre-schedule a beep on the AudioContext timeline while the page is
     foreground. The audio rendering thread keeps its own clock, so the cue
     can sound at the right moment after switching apps even when page
     timers are throttled -- without any media element or silent loop asking
     Android for audio focus. Returns a cancel function, or null. */
  function scheduleBeep(ac, delaySec, freq, dur, vol) {
    if (!ac || ac.state !== 'running') return null;
    try {
      var osc = synthBeep(ac, freq, dur || 0.12, vol || 0.18,
        ac.currentTime + Math.max(0, delaySec || 0));
      var cancelled = false;
      return function () {
        if (cancelled) return;
        cancelled = true;
        try { osc.stop(); } catch (e) {}
        try { osc.disconnect(); } catch (e) {}
      };
    } catch (e) {
      return null;
    }
  }

  function htmlBeep(freq, dur, vol) {
    try {
      var el = ensureBeepAudio();
      el.src = makeToneWavUri(freq, dur, vol);
      try { el.currentTime = 0; } catch (e) {}
      playElement(el);
      return true;
    } catch (e) {
      return false;
    }
  }

  function playBeep(freq, dur, vol, ac) {
    var length = dur || 0.12;
    var level = vol || 0.18;
    if (!ac) return musicFriendly ? false : htmlBeep(freq, length, level);
    resumeAudioContext(ac);
    if (ac.state === 'running') {
      try {
        synthBeep(ac, freq, length, level);
        return true;
      } catch (e) {}
    }
    var played = false;
    var fallback = function () {
      if (played) return;
      played = true;
      if (ac.state === 'running') {
        try {
          synthBeep(ac, freq, length, level);
          return;
        } catch (e) {}
      }
      if (!musicFriendly) htmlBeep(freq, length, level);
    };
    try {
      var resumed = resumeAudioContext(ac);
      if (resumed && typeof resumed.then === 'function') {
        resumed.then(fallback).catch(function () {
          if (!played) {
            played = true;
            if (!musicFriendly) htmlBeep(freq, length, level);
          }
        });
        if (typeof global.setTimeout === 'function') {
          global.setTimeout(fallback, 80);
        }
        return true;
      }
    } catch (e) {}
    fallback();
    return true;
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
    unlockSpeech: unlockSpeech,
    isSpeaking: isSpeaking,
    speak: speak,
    playRecordedCue: playRecordedCue,
    scheduleRecordedCue: scheduleRecordedCue,
    preloadCues: preloadCues,
    voiceStatus: voiceStatus,
    noteCue: noteCue,
    setMusicFriendly: setMusicFriendly,
    isMusicFriendly: function () { return musicFriendly; },
    startKeepAlive: startKeepAlive,
    pauseKeepAlive: pauseKeepAlive,
    stopKeepAlive: stopKeepAlive,
    resumeKeepAliveIfNeeded: resumeKeepAliveIfNeeded,
    holdAudioContext: holdAudioContext,
    releaseAudioContext: releaseAudioContext,
    resumeAudioContext: resumeAudioContext,
    playBeep: playBeep,
    scheduleBeep: scheduleBeep,
    bindSession: bindSession,
    updateMetadata: updateMetadata,
    setPlaybackState: setPlaybackState,
    acquireWakeLock: acquireWakeLock,
    releaseWakeLock: releaseWakeLock,
    now: now,
    makeSilentWavUri: makeSilentWavUri
  };
})(window);
