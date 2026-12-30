/* Avra Workout — service worker registration and the "new version" banner.
   Loaded as a static file (no build step). Safe to call when APIs are missing. */
(function (global) {
  'use strict';

  var UPDATE_THROTTLE_MS = 60 * 1000;

  function start(options) {
    options = options || {};
    var nav = options.navigator || global.navigator;
    var doc = options.document || global.document;
    var tr = options.tr || global.AVRA_TR || function (text) { return text; };
    var reload = options.reload || function () { global.location.reload(); };
    var now = options.now || function () { return Date.now(); };
    var throttleMs = options.throttleMs == null ? UPDATE_THROTTLE_MS : options.throttleMs;

    var banner = doc.getElementById('updateBanner');
    var updateBtn = doc.getElementById('updateNowBtn');
    var dismissBtn = doc.getElementById('updateDismissBtn');
    var checkBtn = doc.getElementById('checkUpdatesBtn');
    var statusEl = doc.getElementById('updateStatus');

    var registration = null;
    var waitingWorker = null;
    var refreshing = false;
    var reloading = false;
    var lastUpdateCheck = 0;
    var dismissed = false;

    function setStatus(text) {
      if (statusEl) statusEl.textContent = text || '';
    }

    function showBanner() {
      if (!banner) return;
      banner.hidden = false;
      if (doc.body && doc.body.classList) doc.body.classList.add('has-update-banner');
    }

    function hideBanner() {
      if (!banner) return;
      banner.hidden = true;
      if (doc.body && doc.body.classList) doc.body.classList.remove('has-update-banner');
    }

    function rememberWaiting(worker) {
      if (!worker) return;
      waitingWorker = worker;
      if (!dismissed) showBanner();
    }

    function considerWaiting(reg) {
      if (reg && reg.waiting && nav.serviceWorker && nav.serviceWorker.controller) {
        rememberWaiting(reg.waiting);
      }
    }

    function watchInstalling(reg) {
      var installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', function () {
        if (installing.state === 'installed' && nav.serviceWorker && nav.serviceWorker.controller) {
          dismissed = false;
          rememberWaiting(reg.waiting || installing);
        }
      });
    }

    function applyUpdate() {
      var worker = (registration && registration.waiting) || waitingWorker;
      if (!worker || typeof worker.postMessage !== 'function') return;
      refreshing = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    }

    function onControllerChange() {
      if (!refreshing || reloading) return;
      reloading = true;
      refreshing = false;
      reload();
    }

    function waitUntilInstalled(worker) {
      if (!worker) return Promise.resolve();
      if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
        return Promise.resolve();
      }
      return new Promise(function (resolve) {
        worker.addEventListener('statechange', function onState() {
          if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
            worker.removeEventListener('statechange', onState);
            resolve();
          }
        });
      });
    }

    function reportReadyOrLatest() {
      if (registration && registration.waiting && nav.serviceWorker && nav.serviceWorker.controller) {
        dismissed = false;
        rememberWaiting(registration.waiting);
        showBanner();
        setStatus(tr('Update ready — tap Update now'));
        return 'ready';
      }
      setStatus(tr("You're on the latest version"));
      return 'latest';
    }

    function checkForUpdates() {
      if (!nav.serviceWorker) {
        setStatus(tr('Updates are not available in this browser.'));
        return Promise.resolve('unsupported');
      }
      if (nav.onLine === false) {
        setStatus(tr('Could not check for updates. You appear to be offline.'));
        return Promise.resolve('offline');
      }
      if (!registration) {
        setStatus(tr('Updates are not available in this browser.'));
        return Promise.resolve('unsupported');
      }
      setStatus(tr('Checking...'));
      lastUpdateCheck = now();
      return Promise.resolve()
        .then(function () { return registration.update(); })
        .then(function () { return waitUntilInstalled(registration.installing); })
        .then(function () { return reportReadyOrLatest(); })
        .catch(function () {
          if (nav.onLine === false) {
            setStatus(tr('Could not check for updates. You appear to be offline.'));
            return 'offline';
          }
          setStatus(tr('Could not check for updates.'));
          return 'error';
        });
    }

    function maybeUpdateOnVisible() {
      if (doc.visibilityState && doc.visibilityState !== 'visible') return Promise.resolve();
      if (!registration || typeof registration.update !== 'function') return Promise.resolve();
      var t = now();
      if (lastUpdateCheck && t - lastUpdateCheck < throttleMs) return Promise.resolve();
      lastUpdateCheck = t;
      return Promise.resolve()
        .then(function () { return registration.update(); })
        .then(function () { considerWaiting(registration); })
        .catch(function () {});
    }

    if (updateBtn) updateBtn.addEventListener('click', applyUpdate);
    if (dismissBtn) {
      dismissBtn.addEventListener('click', function () {
        dismissed = true;
        hideBanner();
      });
    }
    if (checkBtn) {
      checkBtn.addEventListener('click', function () { checkForUpdates(); });
    }

    if (nav.serviceWorker && typeof nav.serviceWorker.addEventListener === 'function') {
      nav.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }
    if (doc.addEventListener) {
      doc.addEventListener('visibilitychange', maybeUpdateOnVisible);
    }
    if (global.addEventListener) {
      global.addEventListener('focus', maybeUpdateOnVisible);
      global.addEventListener('online', maybeUpdateOnVisible);
      global.addEventListener('pageshow', maybeUpdateOnVisible);
    }
    if (global.setInterval) global.setInterval(maybeUpdateOnVisible, 5 * 60 * 1000);

    var ready = Promise.resolve(null);
    if (nav.serviceWorker && typeof nav.serviceWorker.register === 'function') {
      ready = nav.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(function (reg) {
        registration = reg;
        considerWaiting(reg);
        maybeUpdateOnVisible();
        if (reg && typeof reg.addEventListener === 'function') {
          reg.addEventListener('updatefound', function () { watchInstalling(reg); });
        }
        return reg;
      }).catch(function () { return null; });
    }

    return {
      ready: ready,
      checkForUpdates: checkForUpdates,
      applyUpdate: applyUpdate,
      showBanner: showBanner,
      hideBanner: hideBanner,
      maybeUpdateOnVisible: maybeUpdateOnVisible,
      getRegistration: function () { return registration; },
      isRefreshing: function () { return refreshing; },
      isReloading: function () { return reloading; }
    };
  }

  global.AvraPwaUpdate = { start: start, UPDATE_THROTTLE_MS: UPDATE_THROTTLE_MS };
})(typeof window !== 'undefined' ? window : self);
