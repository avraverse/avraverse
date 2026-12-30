/* Avra Chat RPG — standalone copy of the shared Avraverse new-version banner
   (packages/platform/src/ui/update-banner.ts). In-app only, never native. */
(function () {
  if (!("serviceWorker" in navigator) || document.querySelector(".avra-update-banner")) return;
  var banner = document.createElement("div");
  banner.className = "avra-update-banner";
  banner.hidden = true;
  banner.setAttribute("role", "status");
  banner.innerHTML =
    "<p>A new version is ready.</p>" +
    '<button type="button" class="avra-update-banner__update">Update now</button>' +
    '<button type="button" class="avra-update-banner__dismiss" aria-label="Dismiss">×</button>';
  document.body.append(banner);
  var waiting = null, dismissed = false, reloading = false;
  var update = banner.querySelector(".avra-update-banner__update");
  function show(worker) {
    if (!worker || !navigator.serviceWorker.controller) return;
    waiting = worker;
    if (!dismissed) { banner.hidden = false; document.body.classList.add("avra-has-update-banner"); }
  }
  banner.querySelector(".avra-update-banner__dismiss").addEventListener("click", function () {
    dismissed = true; banner.hidden = true; document.body.classList.remove("avra-has-update-banner");
  });
  update.addEventListener("click", function () {
    if (!waiting) return;
    update.disabled = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
  });
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!update.disabled || reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(function (reg) {
    show(reg.waiting);
    reg.addEventListener("updatefound", function () {
      var installing = reg.installing;
      if (!installing) return;
      installing.addEventListener("statechange", function () {
        if (installing.state === "installed") show(reg.waiting || installing);
      });
    });
  }).catch(function () {});
})();
