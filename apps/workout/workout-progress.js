/* Avra Workout — in-progress workout persistence.
   Saves the current workout continuously to localStorage so a reload, a
   forced PWA update (service-worker swap) or an app kill never loses it.
   Restore is paused-safe: the workout comes back paused at the exact saved
   point and only continues when the person taps Resume, so time spent
   updating never eats workout minutes and nothing beeps unexpectedly. */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'avraverse.workout.progress';
  var SCHEMA_VERSION = 1;
  /* A saved workout older than this is stale (yesterday's abandoned session)
     and is discarded instead of restored. */
  var MAX_AGE_MS = 12 * 60 * 60 * 1000;
  var PHASES = ['prep', 'run', 'paused-prep', 'paused-run'];

  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }

  /* Build the versioned snapshot. Returns null for anything not worth saving
     (idle/done, missing routine) so callers can clear instead. */
  function snapshot(input, now) {
    if (!input || PHASES.indexOf(input.phase) === -1) return null;
    if (!input.routine || typeof input.routine !== 'string') return null;
    var elapsedMs = Math.max(0, Math.round(input.elapsedMs || 0));
    var totalMs = Math.max(0, Math.round(input.totalMs || 0));
    if (input.phase !== 'prep' && input.phase !== 'paused-prep' && totalMs > 0 && elapsedMs >= totalMs) return null;
    return {
      schemaVersion: SCHEMA_VERSION,
      savedAt: now,
      routine: input.routine,
      phase: input.phase,
      startIdx: Math.max(0, Math.floor(input.startIdx || 0)),
      segIndex: Math.max(0, Math.floor(input.segIndex || 0)),
      elapsedMs: elapsedMs,
      segElapsedMs: Math.max(0, Math.round(input.segElapsedMs || 0)),
      totalMs: totalMs,
      segsFingerprint: typeof input.segsFingerprint === 'string' ? input.segsFingerprint : '',
      cfg: input.cfg && typeof input.cfg === 'object' ? input.cfg : null,
      settings: input.settings && typeof input.settings === 'object' ? input.settings : null,
      session: input.session && typeof input.session === 'object' ? input.session : null,
      doneSegs: Array.isArray(input.doneSegs) ? input.doneSegs.filter(isFiniteNumber) : [],
      activeMs: Math.max(0, Math.round(input.activeMs || 0))
    };
  }

  /* Parse + validate a stored snapshot. Migration: unknown future schema
     versions are discarded (never guessed), corrupt JSON is discarded, and
     stale snapshots expire. Returns null when nothing should restore. */
  function parse(raw, now) {
    if (!raw || typeof raw !== 'string') return null;
    var data;
    try { data = JSON.parse(raw); } catch (e) { return null; }
    if (!data || typeof data !== 'object') return null;
    if (data.schemaVersion !== SCHEMA_VERSION) return null;
    if (PHASES.indexOf(data.phase) === -1) return null;
    if (!data.routine || typeof data.routine !== 'string') return null;
    if (!isFiniteNumber(data.savedAt) || !isFiniteNumber(data.elapsedMs)) return null;
    if (now - data.savedAt > MAX_AGE_MS) return null;
    if (data.savedAt - now > 5 * 60 * 1000) return null; /* clock jumped backwards */
    return data;
  }

  /* The phase a restored workout must enter: always paused. */
  function restoredPhase(phase) {
    if (phase === 'prep' || phase === 'paused-prep') return 'paused-prep';
    return 'paused-run';
  }

  function save(storage, input, now) {
    var snap = snapshot(input, now);
    if (!snap) return false;
    try { storage.setItem(STORAGE_KEY, JSON.stringify(snap)); return true; } catch (e) { return false; }
  }

  function load(storage, now) {
    var raw = null;
    try { raw = storage.getItem(STORAGE_KEY); } catch (e) { return null; }
    var data = parse(raw, now);
    if (!data && raw) clear(storage); /* corrupt/stale/future: do not retry forever */
    return data;
  }

  function clear(storage) {
    try { storage.removeItem(STORAGE_KEY); } catch (e) { /* storage unavailable */ }
  }

  /* Fingerprint of the segment plan, so a restore can tell whether the
     rebuilt routine still matches the saved one (settings edited elsewhere). */
  function fingerprint(segs) {
    return (segs || []).map(function (s) {
      return [s.k || '', s.secs || 0, s.big == null ? '' : s.big, s.manual ? 'm' : ''].join(':');
    }).join('|');
  }

  global.WorkoutProgress = {
    STORAGE_KEY: STORAGE_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    MAX_AGE_MS: MAX_AGE_MS,
    snapshot: snapshot,
    parse: parse,
    restoredPhase: restoredPhase,
    save: save,
    load: load,
    clear: clear,
    fingerprint: fingerprint
  };
})(typeof window !== 'undefined' ? window : self);
