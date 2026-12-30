/* Avra Workout — history session repair.
   Before in-progress restore existed (v21), a reload or forced PWA update
   mid-workout left the first part saved as Partial and the rest saved as a
   second entry, even though it was one workout. This module merges those
   split entries back into one, conservatively:
   - only same-routine neighbours, contiguous in time (gap -2..10 minutes),
     where at least one side is Partial (two Completes are two workouts);
   - complementary parts (disjoint segments, sums within target) are summed,
     e.g. 31 + 284 swings = 315;
   - duplicate snapshots (same segments/counts recorded twice) take the max,
     never the sum, so reps are not double-counted;
   - anything else is left untouched.
   Totals, streak and week counts are derived from sessions, so repairing the
   list recalculates them with no double count. */
(function (global) {
  'use strict';

  var MAX_GAP_MS = 10 * 60 * 1000;
  var MIN_GAP_MS = -2 * 60 * 1000;
  var COUNT_FIELDS = ['segsDone', 'swingsDone', 'kbDone', 'kbReps'];

  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  function timeOf(iso) { var t = Date.parse(iso || ''); return isFinite(t) ? t : null; }
  function endOf(s) {
    var end = timeOf(s.endedAt);
    if (end != null) return end;
    var start = timeOf(s.startedAt);
    return start == null ? null : start + num(s.activeSec) * 1000;
  }
  function itemKey(it) { return [it && it.i, it && it.kind, it && it.name].join('|'); }
  function itemsOf(s) { return Array.isArray(s.items) ? s.items.filter(function (it) { return it && typeof it === 'object'; }) : []; }

  function overlapRatio(a, b) {
    var ia = itemsOf(a), ib = itemsOf(b);
    if (!ia.length || !ib.length) return 0;
    var keys = {};
    ia.forEach(function (it) { keys[itemKey(it)] = true; });
    var shared = ib.filter(function (it) { return keys[itemKey(it)]; }).length;
    return shared / Math.min(ia.length, ib.length);
  }
  function countsEqual(a, b) {
    return COUNT_FIELDS.every(function (f) { return num(a[f]) === num(b[f]); }) &&
      COUNT_FIELDS.some(function (f) { return num(a[f]) > 0; });
  }
  function countsCover(a, b) { /* b recorded at least everything a did */
    return COUNT_FIELDS.every(function (f) { return num(b[f]) >= num(a[f]); });
  }
  function complementary(a, b) {
    var swingsTarget = Math.max(num(a.swingsTarget), num(b.swingsTarget));
    var segsTotal = Math.max(num(a.segsTotal), num(b.segsTotal));
    var kbTarget = Math.max(num(a.kbTarget), num(b.kbTarget));
    if (swingsTarget > 0 && num(a.swingsDone) + num(b.swingsDone) > swingsTarget) return false;
    if (segsTotal > 0 && num(a.segsDone) + num(b.segsDone) > segsTotal) return false;
    if (kbTarget > 0 && num(a.kbDone) + num(b.kbDone) > kbTarget) return false;
    return true;
  }

  /* 'sum' | 'max' | null for a neighbouring pair (a before b). */
  function mergeMode(a, b) {
    if (!a || !b || a.routine !== b.routine) return null;
    /* A status Fabio set by hand is final: repair never merges over it
       or reverts Partial/Complete (2026-12-30). */
    if (a.statusOverride || b.statusOverride) return null;
    if (a.status === 'completed' && b.status === 'completed') return null;
    if (a.kbWeight && b.kbWeight && Number(a.kbWeight) !== Number(b.kbWeight)) return null;
    var aEnd = endOf(a), bStart = timeOf(b.startedAt);
    if (aEnd == null || bStart == null) return null;
    var gap = bStart - aEnd;
    if (gap < MIN_GAP_MS || gap > MAX_GAP_MS) return null;
    if (overlapRatio(a, b) >= 0.5) return 'max'; /* same segments recorded twice */
    if (countsEqual(a, b)) return 'max'; /* duplicate snapshot */
    if (complementary(a, b)) return 'sum';
    if (b.status === 'completed' && countsCover(a, b)) return 'max'; /* carried-forward snapshot */
    return null;
  }

  function mergePair(a, b, mode) {
    var out = Object.assign({}, a, b);
    out.id = a.id;
    out.routine = a.routine;
    out.title = a.title || b.title;
    out.startedAt = a.startedAt;
    out.endedAt = (endOf(b) || 0) >= (endOf(a) || 0) ? (b.endedAt || a.endedAt) : a.endedAt;
    out.status = (a.status === 'completed' || b.status === 'completed') ? 'completed' : 'partial';
    out.activeSec = num(a.activeSec) + num(b.activeSec);
    ['segsTotal', 'swingsTarget', 'kbTarget'].forEach(function (f) {
      out[f] = Math.max(num(a[f]), num(b[f]));
    });
    if (a.kbWeight || b.kbWeight) out.kbWeight = a.kbWeight || b.kbWeight;
    out.mergeMode = mode;
    if (mode === 'max') {
      /* Duplicate snapshot: keep the fuller side's items only. Unioning
         them doubled Fabio's Arms entry to 140 reps / 14 sets when the
         second snapshot's segment indices were offset (2026-12-30). */
      var fuller = (itemsOf(b).length >= itemsOf(a).length) ? b : a;
      out.items = itemsOf(fuller).slice()
        .sort(function (x, y) { return num(x.i) - num(y.i); });
    } else {
      var byKey = {};
      itemsOf(a).concat(itemsOf(b)).forEach(function (it) {
        var k = itemKey(it);
        if (!byKey[k] || num(it.reps) > num(byKey[k].reps)) byKey[k] = it;
      });
      out.items = Object.keys(byKey).map(function (k) { return byKey[k]; })
        .sort(function (x, y) { return num(x.i) - num(y.i); });
    }
    if (out.items.length) {
      out.segsDone = out.items.length;
      out.swingsDone = out.items.reduce(function (t, it) { return t + (it.kind === 'swing' ? num(it.reps) : 0); }, 0);
      out.kbDone = out.items.filter(function (it) { return it.kind === 'kb'; }).length;
      out.kbReps = out.items.reduce(function (t, it) { return t + (it.kind === 'kb' ? num(it.reps) : 0); }, 0);
    } else {
      COUNT_FIELDS.forEach(function (f) {
        out[f] = mode === 'sum' ? num(a[f]) + num(b[f]) : Math.max(num(a[f]), num(b[f]));
      });
    }
    var from = [].concat(a.mergedFrom || [a.id], b.mergedFrom || [b.id]);
    out.mergedFrom = from.filter(function (id, i) { return id && from.indexOf(id) === i; });
    return out;
  }

  /* Retroactive fix for entries merged before the max-items fix (v27
     correction missed Fabio's phone shape, still 140/14 on 2026-12-30):
     a duplicate-snapshot merge (mergeMode 'max', or an item multiset that
     is exactly doubled in any order) whose counts are exactly double a
     single snapshot is halved once, flagged so it never runs twice.
     Complementary 'sum' merges are never touched. */
  function correctMergedDuplicate(s) {
    if (!s || s.countsCorrected === 'duplicate-merge-v28') return s;
    if (!Array.isArray(s.mergedFrom) || s.mergedFrom.length < 2) return s;
    var items = itemsOf(s);
    var doubled = false;
    if (items.length >= 2 && items.length % 2 === 0) {
      var bag = {};
      items.forEach(function (it) {
        var k = [it.kind, it.name, num(it.reps)].join('|');
        bag[k] = (bag[k] || 0) + 1;
      });
      doubled = Object.keys(bag).every(function (k) { return bag[k] % 2 === 0; });
    }
    if (!doubled && s.mergeMode !== 'max') return s;
    var counts = COUNT_FIELDS.map(function (f) { return num(s[f]); });
    if (!counts.some(function (n) { return n > 0; })) return s;
    if (counts.some(function (n) { return n % 2 !== 0; })) return s;
    var out = Object.assign({}, s, { countsCorrected: 'duplicate-merge-v28' });
    if (doubled) {
      var seen = {};
      out.items = items.filter(function (it) {
        var k = [it.kind, it.name, num(it.reps)].join('|');
        seen[k] = (seen[k] || 0) + 1;
        return seen[k] % 2 === 1;
      });
      out.segsDone = out.items.length;
      out.swingsDone = out.items.reduce(function (t, it) { return t + (it.kind === 'swing' ? num(it.reps) : 0); }, 0);
      out.kbDone = out.items.filter(function (it) { return it.kind === 'kb'; }).length;
      out.kbReps = out.items.reduce(function (t, it) { return t + (it.kind === 'kb' ? num(it.reps) : 0); }, 0);
    } else {
      COUNT_FIELDS.forEach(function (f) { out[f] = num(s[f]) / 2; });
      if (items.length > out.segsDone) out.items = items.slice(0, out.segsDone);
    }
    return out;
  }

  /* Repair a session list. Returns {sessions, merged} with sessions sorted
     newest first, matching the store's existing order. Idempotent. */
  function repairSessions(list) {
    var sorted = (Array.isArray(list) ? list.slice() : [])
      .filter(function (s) { return s && timeOf(s.startedAt) != null; })
      .sort(function (a, b) { return timeOf(a.startedAt) - timeOf(b.startedAt); });
    var out = [], merged = 0;
    sorted = sorted.map(correctMergedDuplicate);
    sorted.forEach(function (s) {
      var prev = out[out.length - 1];
      var mode = prev ? mergeMode(prev, s) : null;
      if (mode) {
        out[out.length - 1] = mergePair(prev, s, mode);
        merged++;
      } else {
        out.push(s);
      }
    });
    return {
      sessions: out.sort(function (a, b) { return timeOf(b.startedAt) - timeOf(a.startedAt); }),
      merged: merged
    };
  }

  global.WorkoutHistoryRepair = {
    MAX_GAP_MS: MAX_GAP_MS,
    mergeMode: mergeMode,
    correctMergedDuplicate: correctMergedDuplicate,
    repairSessions: repairSessions
  };
})(typeof window !== 'undefined' ? window : self);
