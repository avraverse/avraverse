import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { type Locale, locales, saveLocale, setLocale, startLocale } from "@avraverse/platform/i18n";
import { installUpdateBanner } from "@avraverse/platform/ui";
import { versionStamp, type BuildInfo } from "@avraverse/platform/build-info";
import {
  BASE, CONNECTED_APPS, CURRENCIES, THEMES, addMonths, amountInputText,
  decimalPlaceholder, formatAmount, monthResult, parseAmount, parseConnected,
  monthLabel, sampleRows, sanitizeAmount, shiftMonth, type Row,
} from "./money";
import {
  closeMonth, configured, currentSession, familyGroupId, loadMonth,
  reopenMonth, saveMonth, signInWithGoogle, signOut,
} from "./supabase";
import "./style.css";

declare const __BUILD_INFO__: BuildInfo;
export const BUDGET_VERSION = "v0.3.0";

const L: Record<string, Record<string, string>> = {
  en: { title: "Avra Budget", sub: "Household money in one place, no spreadsheet. Generic categories only.", income: "Income", mandatory: "Mandatory bills", debts: "Debts & installments", cards: "Credit cards", extras: "Extras", balance: "Account balance", category: "Category", planned: "Planned", paid: "Paid", received: "Received", save: "Save", saved: "Saved", close: "Close month & carry result", reopen: "Reopen month", closed: "Month closed", add: "Add", del: "Delete this row?", cancel: "Cancel", signin: "Sign in with Google", signout: "Sign out", sample: "Preview with sample data — sign in to see and save your real budget.", onboard: "Avra Budget works on its own: sign in with Google here, no other app needed. Your family budget comes from your account, not from this phone. Avraverse Home is optional — it only holds shared family profile and settings if you want them.", home: "Open Avraverse Home (optional)", month: "Month", privacy: "Write generic categories. No names, banks, cards or numbers.", currency: "Currency", language: "Language", start: "Start date", monthly: "Monthly", count: "Installments", paidCount: "Paid", next: "Next", last: "Last", done: "Finished", still: "Still to pay", free: "Free", go: "Go", newSection: "New generic section", settings: "Settings", account: "Account", signedIn: "Signed in — household budget connected.", signedOut: "Not signed in — preview with sample data, nothing is saved.", theme: "Theme", system: "System", light: "Light", dark: "Dark", connected: "Connected apps", connectedNote: "Only a generic category and total cross between apps. No names, no products, no cards. Off stops future events.", "pantry-supermarket": "Pantry supermarket total → Budget", "pantry-spend": "Pantry other spend → Budget", "pets-vet": "Pets vet total → Budget (when Pets exists)", "budget-mcp": "Claude Budget MCP proposals (you approve each one)", closeSettings: "Done" },
  es: { title: "Avra Budget", sub: "Dinero de casa en un solo lugar, sin Excel. Solo categorías genéricas.", income: "Ingresos", mandatory: "Gastos obligatorios", debts: "Deudas y cuotas", cards: "Tarjetas de crédito", extras: "Extras", balance: "Saldo en cuenta", category: "Categoría", planned: "Planificado", paid: "Pagado", received: "Recibido", save: "Guardar", saved: "Guardado", close: "Cerrar mes y pasar el resultado", reopen: "Reabrir mes", closed: "Mes cerrado", add: "Añadir", del: "¿Eliminar esta fila?", cancel: "Cancelar", signin: "Entrar con Google", signout: "Salir", sample: "Vista previa con datos de ejemplo: entra para ver y guardar tu presupuesto real.", onboard: "Avra Budget funciona solo: entra con Google aquí, no necesitas otra app. Tu presupuesto familiar viene de tu cuenta, no de este teléfono. Avraverse Home es opcional: solo guarda el perfil familiar y ajustes compartidos si los quieres.", home: "Abrir Avraverse Home (opcional)", month: "Mes", privacy: "Escribe categorías genéricas. Sin nombres, bancos, tarjetas ni números.", currency: "Moneda", language: "Idioma", start: "Fecha de inicio", monthly: "Mensual", count: "Cuotas", paidCount: "Pagadas", next: "Próxima", last: "Última", done: "Terminada", still: "Falta pagar", free: "Queda libre", go: "Ir", newSection: "Nueva sección genérica", settings: "Ajustes", account: "Cuenta", signedIn: "Sesión iniciada: presupuesto familiar conectado.", signedOut: "Sin sesión: vista previa con datos de ejemplo, nada se guarda.", theme: "Tema", system: "Sistema", light: "Claro", dark: "Oscuro", connected: "Apps conectadas", connectedNote: "Solo cruzan una categoría genérica y un total. Sin nombres, sin productos, sin tarjetas. Apagar detiene eventos futuros.", "pantry-supermarket": "Total supermercado de Pantry → Budget", "pantry-spend": "Otros gastos de Pantry → Budget", "pets-vet": "Total veterinario de Pets → Budget (cuando exista Pets)", "budget-mcp": "Propuestas Claude Budget MCP (apruebas cada una)", closeSettings: "Listo" },
};
const dict = (locale: Locale): Record<string, string> => L[locale.startsWith("es") ? "es" : "en"] as Record<string, string>;
/** Explicit in-app choice wins; then shared Home profile (cookie/localStorage); then browser. Home never required. */
const initialLocale = (): Locale => {
  const explicit = startLocale(localStorage, []);
  if (localStorage.getItem("avraverse.locale")) return explicit;
  try {
    const raw = document.cookie.match(/(?:^|; )avraverse\.profile=([^;]*)/)?.[1]
      ?? localStorage.getItem("avraverse.profile") ?? "";
    const profile = JSON.parse(decodeURIComponent(raw)) as { language?: string; saved?: boolean };
    if (profile.saved && profile.language && (locales as readonly string[]).includes(profile.language))
      return profile.language as Locale;
  } catch { /* no Home profile: standalone defaults below */ }
  return startLocale(localStorage, navigator.languages);
};

function App() {
  const [locale] = useState<Locale>(initialLocale);
  const t = dict(locale);
  const [month, setMonth] = useState(() => new URLSearchParams(location.search).get("month")
    ?? new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<Row[]>(() => sampleRows(locale));
  const [sample, setSample] = useState(true);
  const [closed, setClosed] = useState(false);
  const [carry, setCarry] = useState<number | undefined>(undefined);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [monthOpen, setMonthOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("avraverse.theme") ?? "system");
  const [connected, setConnected] = useState(() => parseConnected(localStorage.getItem("avraverse.connected")));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<string[]>([]);
  const [newSection, setNewSection] = useState("");
  const [currency, setCurrency] = useState(() => localStorage.getItem("avraverse.currency") ?? "EUR");
  const [ctx, setCtx] = useState<{ s: NonNullable<Awaited<ReturnType<typeof currentSession>>>; fg: string } | null>(null);
  const eur = (n: number) => formatAmount(n, currency, locale);
  const sections = useMemo(
    () => [...new Set([...BASE, ...custom, ...rows.map((r) => r.section ?? "extras")])],
    [custom, rows]);
  const upd = (i: number, p: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const total = (section: string, f: "plan" | "paid") =>
    rows.filter((r) => r.section === section).reduce((a, r) => a + (r[f] || 0), 0);
  const still = rows.filter((r) => r.kind === "expense")
    .reduce((a, r) => a + Math.max(0, r.plan - r.paid), 0);

  useEffect(() => {
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    localStorage.setItem("avraverse.theme", theme);
  }, [theme]);
  useEffect(() => { setLocale(locale); document.documentElement.lang = locale; installUpdateBanner(); }, [locale]);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const s = await currentSession();
        if (!s || !live) return;
        const fg = await familyGroupId(s);
        const data = await loadMonth(s, fg, month);
        if (!live) return;
        setCtx({ s, fg }); setClosed(data.closed); setCarry(data.carry);
        if (data.rows.length || data.everSaved) { setRows(data.rows); setSample(false); }
        else { setRows(sampleRows(locale)); setSample(true); }
      } catch (e) { if (live) setMsg(e instanceof Error ? e.message : "error"); }
    })();
    return () => { live = false; };
  }, [month, locale]);

  const amt = (key: string, val: number | null | undefined,
    set: (n: number | null) => void, decimals = true, label = key) => {
    const shown = drafts[key] ?? (val == null || val === 0 ? "" : amountInputText(val, locale));
    return <input id={key} aria-label={label} inputMode={decimals ? "decimal" : "numeric"}
      placeholder={decimals ? decimalPlaceholder(locale) : "0"} className={decimals ? "amt" : undefined} value={shown}
      onChange={(e) => {
        const raw = decimals ? sanitizeAmount(e.target.value) : e.target.value.replace(/[^0-9]/g, "");
        setDrafts({ ...drafts, [key]: raw }); set(raw === "" ? null : parseAmount(raw));
      }}
      onBlur={() => { const d = { ...drafts }; delete d[key]; setDrafts(d); }} />;
  };

  async function save() {
    if (!ctx || saving) { if (!ctx) setMsg(t.sample ?? ""); return; }
    setSaving(true); setMsg("");
    try {
      await saveMonth(ctx.s, ctx.fg, month, rows);
      setSample(false); setMsg(`${t.saved} ✓`);
      const data = await loadMonth(ctx.s, ctx.fg, month);
      setRows(data.rows);
    } catch (e) { setMsg(e instanceof Error ? e.message : "error"); }
    finally { setSaving(false); }
  }
  async function close() {
    if (!ctx) { setMsg(t.sample ?? ""); return; }
    try { const r = await closeMonth(ctx.s, ctx.fg, month); setMonth(r.next); }
    catch (e) { setMsg(e instanceof Error ? e.message : "error"); }
  }
  async function reopen() {
    if (!ctx) return;
    try { await reopenMonth(ctx.s, ctx.fg, month); setClosed(false); setCarry(undefined); }
    catch (e) { setMsg(e instanceof Error ? e.message : "error"); }
  }

  return <div className="wrap">
    <header>
      <a href="https://avraverse.app"><img src={logoUrl} alt="" width={48} height={48} /></a>
      <div className="htext"><p className="eyebrow">AVRAVERSE</p><h1>{t.title}</h1><p>{t.sub}</p></div>
      <button type="button" className="gear" aria-label={t.settings} onClick={() => setSettingsOpen(true)}>⚙ {t.settings}</button>
    </header>
    <div className="bar">
      <button type="button" aria-label="←" onClick={() => setMonth(shiftMonth(month, -1))}>←</button>
      <button type="button" className="monthbtn" aria-label={t.month} onClick={() => setMonthOpen(true)}>{monthLabel(month, locale)}</button>
      <button type="button" aria-label="→" onClick={() => setMonth(shiftMonth(month, 1))}>→</button>
    </div>
    {sample && <p className="banner">{t.sample}</p>}
    {!ctx && <div className="note"><p>{t.onboard}</p>
      {configured && <p><button type="button" className="primary" onClick={() => void signInWithGoogle()}>{t.signin}</button></p>}
      <p><a href="https://avraverse.app">{t.home}</a></p></div>}
    <p className="note">{t.privacy}</p>
    {closed
      ? <p className="banner">{t.closed}: {eur(Math.abs(carry ?? 0))} <button type="button" onClick={() => void reopen()}>{t.reopen}</button></p>
      : <p className="note">{t.still}: <strong>{eur(still)}</strong> · {t.free}: <strong>{eur(monthResult(rows))}</strong></p>}
    <fieldset disabled={closed}>
      {sections.map((section) => <section key={section}>
        <div className="shead">
          <h2>{t[section] ?? section.replace(/-/g, " ")}</h2>
          <p>{t.planned} {eur(total(section, "plan"))}<br />
            {section === "income" ? t.received : t.paid} {eur(total(section, "paid"))}</p>
        </div>
        <div className="cols"><span>{t.category}</span><span>{t.planned}</span>
          <span>{section === "income" ? t.received : t.paid}</span><span aria-hidden="true">×</span></div>
        {/* biome-ignore lint/suspicious/noArrayIndexKey: rows edited by index, money model has no stable id */}
        {rows.map((r, i) => r.section !== section ? null : <div key={i} className="rowbox">
          <div className="row">
            <input aria-label={t.category} value={r.category}
              onChange={(e) => upd(i, { category: e.target.value })} />
            {amt(`plan-${i}`, r.plan, (n) => upd(i, { plan: n ?? 0 }), true, t.planned)}
            {amt(`paid-${i}`, r.paid, (n) => upd(i, { paid: n ?? 0 }), true, t.paid)}
            <button type="button" className="del" aria-label={`${t.del} ${r.category}`}
              onClick={() => setPendingDelete(i)}>×</button>
          </div>
          {section === "debts" && <div className="cuotas">
            <label>{t.start}<input type="date" value={r.startDate ?? `${month}-01`}
              onChange={(e) => upd(i, { startDate: e.target.value })} /></label>
            <label htmlFor={`m-${i}`}>{t.monthly}{amt(`m-${i}`, r.monthly, (n) => upd(i, { monthly: n ?? 0 }), true, t.monthly)}</label>
            <label htmlFor={`c-${i}`}>{t.count}{amt(`c-${i}`, r.count, (n) => upd(i, { count: n ?? 0 }), false, t.count)}</label>
            <label htmlFor={`pc-${i}`}>{t.paidCount}{amt(`pc-${i}`, r.paidCount, (n) => upd(i, { paidCount: n ?? 0 }), false, t.paidCount)}</label>
            <label htmlFor={`tin-${i}`}>TIN %{amt(`tin-${i}`, r.tin, (n) => upd(i, { tin: n }), true, "TIN")}</label>
            <label htmlFor={`tae-${i}`}>TAE %{amt(`tae-${i}`, r.tae, (n) => upd(i, { tae: n }), true, "TAE")}</label>
            <p>{(r.count ?? 0) - Math.min(r.count ?? 0, r.paidCount ?? 0) > 0
              ? `${t.next}: ${addMonths(r.startDate ?? `${month}-01`, r.paidCount ?? 0)} · ${t.last}: ${addMonths(r.startDate ?? `${month}-01`, Math.max(0, (r.count ?? 1) - 1))}`
              : t.done}</p>
          </div>}
        </div>)}
        <button type="button" className="chip" onClick={() => setRows([...rows, {
          kind: section === "income" ? "income" : section === "balance" ? "balance" : "expense",
          section, category: "", plan: 0, paid: 0,
          ...(section === "debts" ? { monthly: 0, count: 1, paidCount: 0, startDate: `${month}-01`, tin: null, tae: null } : {}),
        }])}>+ {t.add}</button>
      </section>)}
      <div className="bar">
        <input aria-label={t.newSection} placeholder={t.newSection} value={newSection}
          onChange={(e) => setNewSection(e.target.value)} />
        <button type="button" className="chip" onClick={() => {
          const id = newSection.trim().toLowerCase().replace(/[^\p{L}]+/gu, "-");
          if (id) { setCustom([...custom, id]); setNewSection(""); }
        }}>+ {t.add}</button>
      </div>
    </fieldset>
    <button type="button" className="primary big" disabled={saving || closed} onClick={() => void save()}>
      {saving ? "…" : t.save}</button>
    {!closed && <button type="button" className="big ghost" onClick={() => void close()}>{t.close}</button>}
    {msg && <p role="status" className="note">{msg}</p>}
    {pendingDelete !== null && <div className="modal" role="dialog" aria-modal="true">
      <div className="card"><p>{t.del}</p>
        <p>{rows[pendingDelete]?.category} · {eur(rows[pendingDelete]?.plan ?? 0)} / {eur(rows[pendingDelete]?.paid ?? 0)}</p>
        <div className="bar">
          <button type="button" onClick={() => setPendingDelete(null)}>{t.cancel}</button>
          <button type="button" className="del" onClick={() => {
            setRows(rows.filter((_, j) => j !== pendingDelete)); setPendingDelete(null);
          }}>×</button>
        </div>
      </div>
    </div>}
    {monthOpen && <div className="modal" role="dialog" aria-modal="true" aria-label={t.month}>
      <div className="card">
        <div className="bar">
          <button type="button" aria-label="←" onClick={() => setMonth(shiftMonth(month, -12))}>←</button>
          <strong>{month.slice(0, 4)}</strong>
          <button type="button" aria-label="→" onClick={() => setMonth(shiftMonth(month, 12))}>→</button>
        </div>
        <div className="months">{Array.from({ length: 12 }, (_, i) => {
          const m = `${month.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
          return <button key={m} type="button" className={m === month ? "chip on" : "chip"}
            onClick={() => { setMonth(m); setMonthOpen(false); }}>
            {new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`))}
          </button>;
        })}</div>
        <button type="button" className="big ghost" onClick={() => setMonthOpen(false)}>{t.cancel}</button>
      </div>
    </div>}
    {settingsOpen && <div className="modal" role="dialog" aria-modal="true" aria-label={t.settings}>
      <div className="card sheet">
        <div className="bar"><h2>{t.settings}</h2>
          <button type="button" className="primary" onClick={() => setSettingsOpen(false)}>{t.closeSettings}</button></div>
        <h3>{t.account}</h3>
        <p>{ctx ? `${t.signedIn}${ctx.s.user.email ? ` ${ctx.s.user.email}` : ""}` : t.signedOut}</p>
        {configured && !ctx && <button type="button" className="primary big" onClick={() => void signInWithGoogle()}>{t.signin}</button>}
        {ctx && <button type="button" className="big ghost" onClick={() => { signOut(); location.reload(); }}>{t.signout}</button>}
        <h3>{t.language}</h3>
        <div className="chips">{locales.map((l) => <button key={l} type="button"
          className={l === locale ? "chip on" : "chip"} aria-pressed={l === locale}
          onClick={() => { saveLocale(localStorage, l); location.reload(); }}>{l}</button>)}</div>
        <h3>{t.currency}</h3>
        <div className="chips">{CURRENCIES.map((c) => <button key={c} type="button"
          className={c === currency ? "chip on" : "chip"} aria-pressed={c === currency}
          onClick={() => { setCurrency(c); localStorage.setItem("avraverse.currency", c); }}>{c}</button>)}</div>
        <h3>{t.theme}</h3>
        <div className="chips">{THEMES.map((th) => <button key={th} type="button"
          className={th === theme ? "chip on" : "chip"} aria-pressed={th === theme}
          onClick={() => setTheme(th)}>{t[th]}</button>)}</div>
        <h3>{t.connected}</h3>
        <p>{t.connectedNote}</p>
        {CONNECTED_APPS.map((k) => <div key={k} className="toggle">
          <span>{t[k]}</span>
          <button type="button" className={connected[k] ? "chip on" : "chip"} aria-pressed={Boolean(connected[k])}
            onClick={() => { const next = { ...connected, [k]: !connected[k] };
              setConnected(next); localStorage.setItem("avraverse.connected", JSON.stringify(next)); }}>
            {connected[k] ? "ON" : "OFF"}</button>
        </div>)}
        <p>{t.onboard}</p>
        <p><a href="https://avraverse.app">{t.home}</a></p>
      </div>
    </div>}
    <footer>{versionStamp("Avra Budget", __BUILD_INFO__, locale, BUDGET_VERSION)}</footer>
  </div>;
}

const root = document.querySelector("#app");
if (root) createRoot(root).render(<App />);
