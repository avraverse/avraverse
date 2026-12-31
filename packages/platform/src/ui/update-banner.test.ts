// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "../../i18n";
import { installUpdateBanner } from "./update-banner";

afterEach(() => {
  document.body.innerHTML = "";
  document.body.className = "";
  setLocale("en-US");
});

const setup = (waiting: object | null, controller: unknown = {}) => {
  const listeners: Record<string, (() => void)[]> = {};
  const worker = { postMessage: vi.fn(), addEventListener: vi.fn() };
  const registration = {
    waiting: waiting === null ? null : worker,
    installing: null,
    addEventListener: vi.fn(),
    update: vi.fn(async () => {}),
  };
  const serviceWorker = {
    controller,
    register: vi.fn(async () => registration),
    addEventListener: (type: string, listener: () => void) => {
      listeners[type] = [...(listeners[type] ?? []), listener];
    },
  };
  const reload = vi.fn();
  installUpdateBanner({ serviceWorker, reload });
  return { worker, registration, serviceWorker, reload, listeners };
};

const banner = () => document.querySelector<HTMLElement>(".avra-update-banner");

describe("new version banner", () => {
  it("shows in-app with Update now when a worker is waiting", async () => {
    setup({});
    await vi.waitFor(() => expect(banner()?.hidden).toBe(false));
    expect(banner()?.textContent).toContain("A new version is ready.");
    expect(banner()?.textContent).toContain("Update now");
    expect(document.body.classList.contains("avra-has-update-banner")).toBe(true);
  });

  it("checks for an update immediately on install", async () => {
    const { registration } = setup(null);
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalled());
  });

  it("stays hidden on first install, with no controller yet", async () => {
    setup({}, null);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(banner()?.hidden).toBe(true);
  });

  it("posts SKIP_WAITING on tap and reloads once on controllerchange", async () => {
    const { worker, reload, listeners } = setup({});
    await vi.waitFor(() => expect(banner()?.hidden).toBe(false));
    for (const listener of listeners.controllerchange ?? []) listener();
    expect(reload).not.toHaveBeenCalled();
    banner()?.querySelector<HTMLButtonElement>(".avra-update-banner__update")?.click();
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ type: "SKIP_WAITING" });
    for (const listener of listeners.controllerchange ?? []) listener();
    for (const listener of listeners.controllerchange ?? []) listener();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("dismiss hides it without reloading", async () => {
    const { reload } = setup({});
    await vi.waitFor(() => expect(banner()?.hidden).toBe(false));
    banner()?.querySelector<HTMLButtonElement>(".avra-update-banner__dismiss")?.click();
    expect(banner()?.hidden).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it("speaks Spanish when the app does", async () => {
    setLocale("es");
    setup({});
    await vi.waitFor(() => expect(banner()?.hidden).toBe(false));
    expect(banner()?.textContent).toContain("Hay una versión nueva.");
    expect(banner()?.textContent).toContain("Actualizar ahora");
  });
});
