import { t } from "../../i18n";

/**
 * The one "new version" banner every Avraverse app shows (Fabio, 2026-12-30,
 * from the Workout banner he approved): when a new service worker is waiting,
 * an in-app banner — never a native browser popup — offers "Update now".
 * Nothing reloads until the person taps it, so a game or workout in progress
 * is never interrupted. Dismissing hides it for this visit only.
 *
 * Service workers must wait for the tap: on install they only skipWaiting()
 * when there is no active worker yet (first install), and they answer a
 * { type: "SKIP_WAITING" } message with self.skipWaiting().
 */
export type UpdateBannerLabels = {
  readonly message: string;
  readonly update: string;
  readonly dismiss: string;
};

type WorkerLike = {
  readonly state?: string;
  postMessage: (message: unknown) => void;
  addEventListener?: (type: string, listener: () => void) => void;
};

type RegistrationLike = {
  readonly waiting: WorkerLike | null;
  readonly installing: WorkerLike | null;
  addEventListener?: (type: string, listener: () => void) => void;
  update?: () => Promise<unknown>;
};

export type UpdateBannerEnv = {
  readonly serviceWorker?: {
    readonly controller: unknown;
    register: (url: string, options?: { updateViaCache?: string }) => Promise<RegistrationLike>;
    addEventListener?: (type: string, listener: () => void) => void;
  };
  readonly reload?: () => void;
  readonly labels?: UpdateBannerLabels;
  readonly document?: Document;
};

const defaultLabels = (): UpdateBannerLabels => ({
  message: t("updateBanner.message"),
  update: t("updateBanner.update"),
  dismiss: t("updateBanner.dismiss"),
});

/** Registers /sw.js and shows the banner when a new version is waiting. Safe to call once per page. */
export const installUpdateBanner = (env: UpdateBannerEnv = {}): void => {
  const doc = env.document ?? document;
  const serviceWorker =
    env.serviceWorker ?? ("serviceWorker" in navigator ? navigator.serviceWorker : undefined);
  if (!serviceWorker || doc.querySelector(".avra-update-banner")) return;

  const labels = env.labels ?? defaultLabels();
  const banner = doc.createElement("div");
  banner.className = "avra-update-banner";
  banner.hidden = true;
  banner.setAttribute("role", "status");

  const text = doc.createElement("p");
  text.textContent = labels.message;
  const update = doc.createElement("button");
  update.type = "button";
  update.className = "avra-update-banner__update";
  update.textContent = labels.update;
  const dismiss = doc.createElement("button");
  dismiss.type = "button";
  dismiss.className = "avra-update-banner__dismiss";
  dismiss.textContent = "×";
  dismiss.setAttribute("aria-label", labels.dismiss);
  banner.append(text, update, dismiss);
  doc.body.append(banner);

  let waiting: WorkerLike | null = null;
  let dismissed = false;
  let reloading = false;

  const show = (worker: WorkerLike | null): void => {
    if (!worker || !serviceWorker.controller) return;
    waiting = worker;
    if (!dismissed) {
      banner.hidden = false;
      doc.body.classList.add("avra-has-update-banner");
    }
  };
  const hide = (): void => {
    banner.hidden = true;
    doc.body.classList.remove("avra-has-update-banner");
  };

  dismiss.addEventListener("click", () => {
    dismissed = true;
    hide();
  });
  update.addEventListener("click", () => {
    if (!waiting) return;
    update.disabled = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
  });
  serviceWorker.addEventListener?.("controllerchange", () => {
    // Only the tap above may reload the page, and only once.
    if (!update.disabled || reloading) return;
    reloading = true;
    (env.reload ?? (() => window.location.reload()))();
  });

  const watch = (registration: RegistrationLike): void => {
    show(registration.waiting);
    registration.addEventListener?.("updatefound", () => {
      const installing = registration.installing;
      installing?.addEventListener?.("statechange", () => {
        if (installing.state === "installed") show(registration.waiting ?? installing);
      });
    });
    // Fabio 2026-12-30: a deploy while the app sat open never surfaced.
    // Check on return/focus/online (60s throttle) and every 5 min visible.
    let lastCheck = 0;
    const check = (): void => {
      if (doc.visibilityState === "hidden" || Date.now() - lastCheck < 60 * 1000) return;
      lastCheck = Date.now();
      registration.update?.().then(() => show(registration.waiting)).catch(() => {});
    };
    doc.addEventListener("visibilitychange", check);
    const win = doc.defaultView;
    win?.addEventListener("focus", check);
    win?.addEventListener("online", check);
    win?.addEventListener("pageshow", check);
    win?.setInterval(check, 5 * 60 * 1000);
    check();
  };

  serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then(watch)
    .catch(() => {});
};
