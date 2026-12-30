/* Avra Chat RPG - service worker registration and new-version banner. */
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  var banner = document.getElementById("updateBanner");
  var updateBtn = document.getElementById("updateNowBtn");
  var dismissBtn = document.getElementById("updateDismissBtn");
  var waiting = null;
  var reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  function show(worker) { waiting = worker; if (banner) banner.hidden = false; }
  if (updateBtn) updateBtn.addEventListener("click", function () {
    if (waiting) waiting.postMessage({ type: "SKIP_WAITING" });
    else window.location.reload();
  });
  if (dismissBtn) dismissBtn.addEventListener("click", function () { if (banner) banner.hidden = true; });
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js").then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
      reg.addEventListener("updatefound", function () {
        var worker = reg.installing;
        if (!worker) return;
        worker.addEventListener("statechange", function () {
          if (worker.state === "installed" && navigator.serviceWorker.controller) show(worker);
        });
      });
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) reg.update().catch(function () {});
      });
    }).catch(function () {});
  });
})();
