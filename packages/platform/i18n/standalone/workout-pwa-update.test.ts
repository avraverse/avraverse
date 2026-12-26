// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import source from "../../../../apps/workout/pwa-update.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

type WorkerLike = {
  state: string;
  postMessage: ReturnType<typeof vi.fn>;
  listeners: Record<string, Array<() => void>>;
  addEventListener(name: string, handler: () => void): void;
  removeEventListener(name: string, handler: () => void): void;
  setState(state: string): void;
};

type RegistrationLike = {
  waiting: WorkerLike | null;
  installing: WorkerLike | null;
  update: ReturnType<typeof vi.fn>;
  listeners: Record<string, Array<() => void>>;
  addEventListener(name: string, handler: () => void): void;
  emit(name: string): void;
};

type UpdateApi = {
  ready: Promise<RegistrationLike | null>;
  checkForUpdates(): Promise<string>;
  applyUpdate(): void;
  maybeUpdateOnVisible(): Promise<void>;
  isRefreshing(): boolean;
  isReloading(): boolean;
};

type UpdateModule = {
  start(options?: Record<string, unknown>): UpdateApi;
  UPDATE_THROTTLE_MS: number;
};

const fakeWorker = (state = "installed"): WorkerLike => {
  const workerLike: WorkerLike = {
    state,
    postMessage: vi.fn(),
    listeners: {},
    addEventListener(name, handler) {
      const list = this.listeners[name] ?? [];
      list.push(handler);
      this.listeners[name] = list;
    },
    removeEventListener(name, handler) {
      this.listeners[name] = (this.listeners[name] ?? []).filter((item) => item !== handler);
    },
    setState(next) {
      this.state = next;
      for (const handler of this.listeners.statechange ?? []) handler();
    },
  };
  return workerLike;
};

const fakeRegistration = (init: Partial<RegistrationLike> = {}): RegistrationLike => {
  const registration: RegistrationLike = {
    waiting: init.waiting ?? null,
    installing: init.installing ?? null,
    update: init.update ?? vi.fn(async () => undefined),
    listeners: {},
    addEventListener(name, handler) {
      const list = this.listeners[name] ?? [];
      list.push(handler);
      this.listeners[name] = list;
    },
    emit(name) {
      for (const handler of this.listeners[name] ?? []) handler();
    },
  };
  return registration;
};

const mountDom = () => {
  document.body.innerHTML = `
    <div id="updateBanner" hidden>
      <p>New version ready</p>
      <button id="updateNowBtn" type="button">Update now</button>
      <button id="updateDismissBtn" type="button">×</button>
    </div>
    <button id="checkUpdatesBtn" type="button">Check for updates</button>
    <p id="updateStatus"></p>
  `;
};

const load = (nav: Record<string, unknown>, extras: Record<string, unknown> = {}) => {
  const page: { AvraPwaUpdate?: UpdateModule } = {};
  new Function("window", source)(page);
  if (!page.AvraPwaUpdate) throw new Error("pwa-update.js did not export AvraPwaUpdate");
  const reload = vi.fn();
  const api = page.AvraPwaUpdate.start({
    navigator: nav,
    document,
    tr: (text: string) => text,
    reload,
    now: extras.now ?? (() => Date.now()),
    throttleMs: extras.throttleMs ?? 60_000,
  });
  return { api, reload, module: page.AvraPwaUpdate };
};

describe("Avra Workout PWA updates", () => {
  beforeEach(() => {
    mountDom();
  });

  it("registers with updateViaCache none and keeps a waiting worker until asked", () => {
    expect(html).toContain("AvraPwaUpdate.start");
    expect(html).toContain('src="pwa-update.js"');
    expect(html).toContain('id="updateBanner"');
    expect(html).toContain('id="checkUpdatesBtn"');
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v17"');
    expect(worker).toContain('"/pwa-update.js"');
    expect(worker).toContain('event.data.type === "SKIP_WAITING"');
    expect(worker).toContain("if (!self.registration.active) return self.skipWaiting();");
    expect(worker).not.toMatch(/install[\s\S]*self\.skipWaiting\(\);\s*event\.waitUntil/);
    expect(source).toContain("updateViaCache: 'none'");
  });

  it("shows the banner when a waiting worker is already present on load", async () => {
    const waiting = fakeWorker("installed");
    const registration = fakeRegistration({ waiting });
    const listeners: Record<string, Array<() => void>> = {};
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener(name: string, handler: () => void) {
          const list = listeners[name] ?? [];
          list.push(handler);
          listeners[name] = list;
        },
      },
    };
    const { api } = load(nav);
    await api.ready;
    expect(nav.serviceWorker.register).toHaveBeenCalledWith("/sw.js", { updateViaCache: "none" });
    expect(document.getElementById("updateBanner")?.hidden).toBe(false);
  });

  it("does not show the banner on the first install, when no controller exists", async () => {
    const waiting = fakeWorker("installed");
    const registration = fakeRegistration({ waiting });
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: null,
        register: vi.fn(async () => registration),
        addEventListener() {},
      },
    };
    const { api } = load(nav);
    await api.ready;
    expect(document.getElementById("updateBanner")?.hidden).toBe(true);
  });

  it("shows the banner when an update finishes installing under an active controller", async () => {
    const installing = fakeWorker("installing");
    const registration = fakeRegistration({ installing });
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener() {},
      },
    };
    const { api } = load(nav);
    await api.ready;
    expect(document.getElementById("updateBanner")?.hidden).toBe(true);
    registration.waiting = installing;
    registration.emit("updatefound");
    installing.setState("installed");
    expect(document.getElementById("updateBanner")?.hidden).toBe(false);
  });

  it("posts SKIP_WAITING when Update now is tapped", async () => {
    const waiting = fakeWorker("installed");
    const registration = fakeRegistration({ waiting });
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener() {},
      },
    };
    const { api } = load(nav);
    await api.ready;
    document.getElementById("updateNowBtn")?.click();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(api.isRefreshing()).toBe(true);
  });

  it("reloads once after controllerchange, and only after Update now", async () => {
    const waiting = fakeWorker("installed");
    const registration = fakeRegistration({ waiting });
    const listeners: Record<string, Array<() => void>> = {};
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener(name: string, handler: () => void) {
          const list = listeners[name] ?? [];
          list.push(handler);
          listeners[name] = list;
        },
      },
    };
    const { api, reload } = load(nav);
    await api.ready;

    for (const handler of listeners.controllerchange ?? []) handler();
    expect(reload).not.toHaveBeenCalled();

    document.getElementById("updateNowBtn")?.click();
    for (const handler of listeners.controllerchange ?? []) handler();
    for (const handler of listeners.controllerchange ?? []) handler();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(api.isReloading()).toBe(true);
  });

  it("hides the banner when the dismiss button is tapped", async () => {
    const waiting = fakeWorker("installed");
    const registration = fakeRegistration({ waiting });
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener() {},
      },
    };
    const { api } = load(nav);
    await api.ready;
    document.getElementById("updateDismissBtn")?.click();
    expect(document.getElementById("updateBanner")?.hidden).toBe(true);
  });

  it("reports the latest version, a waiting update, offline, and a missing worker", async () => {
    const status = () => document.getElementById("updateStatus")?.textContent;

    const unsupported = load({ onLine: true });
    await expect(unsupported.api.checkForUpdates()).resolves.toBe("unsupported");
    expect(status()).toBe("Updates are not available in this browser.");

    mountDom();
    const registration = fakeRegistration();
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener() {},
      },
    };
    const online = load(nav);
    await online.api.ready;
    await expect(online.api.checkForUpdates()).resolves.toBe("latest");
    expect(registration.update).toHaveBeenCalled();
    expect(status()).toBe("You're on the latest version");

    const waiting = fakeWorker("installed");
    registration.waiting = waiting;
    await expect(online.api.checkForUpdates()).resolves.toBe("ready");
    expect(status()).toBe("Update ready — tap Update now");
    expect(document.getElementById("updateBanner")?.hidden).toBe(false);

    nav.onLine = false;
    await expect(online.api.checkForUpdates()).resolves.toBe("offline");
    expect(status()).toBe("Could not check for updates. You appear to be offline.");
  });

  it("checks for a new worker when the app becomes visible, at most once a minute", async () => {
    let clock = 1_000;
    const registration = fakeRegistration();
    const nav = {
      onLine: true,
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => registration),
        addEventListener() {},
      },
    };
    const { api } = load(nav, { now: () => clock, throttleMs: 60_000 });
    await api.ready;
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });

    await api.maybeUpdateOnVisible();
    expect(registration.update).toHaveBeenCalledTimes(1);

    clock += 10_000;
    await api.maybeUpdateOnVisible();
    expect(registration.update).toHaveBeenCalledTimes(1);

    clock += 60_000;
    await api.maybeUpdateOnVisible();
    expect(registration.update).toHaveBeenCalledTimes(2);
  });
});
