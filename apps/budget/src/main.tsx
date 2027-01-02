import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { type Locale, locales, saveLocale, setLocale, startLocale } from "@avraverse/platform/i18n";
import { installUpdateBanner } from "@avraverse/platform/ui";
import { versionStamp, type BuildInfo } from "@avraverse/platform/build-info";
import {
  BASE, CURRENCIES, addMonths, formatAmount, monthResult, parseAmount,
  sanitizeAmount, shiftMonth, type Row,
} from "./money";
import {
  closeMonth, configured, currentSession, familyGroupId, loadMonth,
  reopenMonth, saveMonth, signInWithGoogle, signOut,
} from "./supabase";
import "./style.css";

declare const __BUILD_INFO__: BuildInfo;
export const BUDGET_VERSION = "v1";

const L: Record<string, Record<string, string>> = {
  en: { title: "Avra Budget", sub: "Household money in one place, no spreadsheet. Generic categories only.", income: "Income", mandatory: "Mandatory bills", debts: "Debts & installments", cards: "Credit cards", extras: "Extras", balance: "Account balance", category: "Category", planned: "Planned", paid: "Paid", received: "Received", save: "Save", saved: "Saved", close: "Close month & carry result", reopen: "Reopen month", closed: "Month closed", add: "Add", del: "Delete this row?", cancel: "Cancel", signin: "Sign in with Google", signout: "Sign out", sample: "Sample data — not connected yet. Nothing is saved.", privacy: "Write generic categories. No names, banks, cards or numbers.", currency: "Currency", language: "Language", start: "Start date", monthly: "Monthly", count: "Installments", paidCount: "Paid", next: "Next", last: "Last", done: "Finished", still: "Still to pay", free: "Free", go: "Go", newSection: "New generic section" },
  es: { title: "Avra Budget", sub: "Dinero de casa en un solo lugar, sin Excel. Solo categorías genéricas.", income: "Ingresos", mandatory: "Gastos obligatorios", debts: "Deudas y cuotas", cards: "Tarjetas de crédito", extras: "Extras", balance: "Saldo en cuenta", category: "Categoría", planned: "Planificado", paid: "Pagado", received: "Recibido", save: "Guardar", saved: "Guardado", close: "Cerrar mes y pasar el resultado", reopen: "Reabrir mes", closed: "Mes cerrado", add: "Añadir", del: "¿Eliminar esta fila?", cancel: "Cancelar", signin: "Entrar con Google", signout: "Salir", sample: "Datos de ejemplo — aún sin conexión. No se guarda nada.", privacy: "Escribe categorías genéricas. Sin nombres, bancos, tarjetas ni números.", currency: "Moneda", language: "Idioma", start: "Fecha de inicio", monthly: "Mensual", count: "Cuotas", paidCount: "Pagadas", next: "Próxima", last: "Última", done: "Terminada", still: "Falta pagar", free: "Queda libre", go: "Ir", newSection: "Nueva sección genérica" },
};
const dict = (locale: Locale): Record<string, string> => L[locale.startsWith("es") ? "es" : "en"] as Record<string, string>;
const sampleRows = (): Row[] => [
  { kind: "income", section: "income", category: "salario", plan: 3000, paid: 3000 },
  { kind: "expense", section: "mandatory", category: "alquiler", plan: 1300, paid: 1300 },
  { kind: "expense", section: "mandatory", category: "supermercado", plan: 485, paid: 62.98 },
  { kind: "expense", section: "debts", category: "financiado", plan: 41.1, paid: 41.1, monthly: 41.1, count: 3, paidCount: 2, startDate: "2026-11-15", tin: null, tae: null },
  { kind: "expense", section: "cards", category: "tarjeta", plan: 110, paid: 60 },
  { kind: "balance", section: "balance", category: "saldo-en-cuenta", plan: 0, paid: 1251.61 },
];

function App() {
  const [locale] = useState<Locale>(() => startLocale(localStorage, navigator.languages));
  const t = dict(locale);
  const [month, setMonth] = useState(() => new URLSearchParams(location.search).get("month")
    ?? new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<Row[]>(sampleRows);
  const [sample, setSample] = useState(true);
  const [closed, setClosed] = useState(false);
  const [carry, setCarry] = useState<number | undefined>(undefined);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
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
        else { setRows(sampleRows()); setSample(true); }
      } catch (e) { if (live) setMsg(e instanceof Error ? e.message : "error"); }
    })();
    return () => { live = false; };
  }, [month]);

  const amt = (key: string, val: number | null | undefined,
    set: (n: number | null) => void, decimals = true, label = key) => {
    const shown = drafts[key] ?? (val == null || val === 0 ? "" : String(val).replace(".", ","));
    return <input id={key} aria-label={label} inputMode={decimals ? "decimal" : "numeric"}
      placeholder={decimals ? "0,00" : "0"} value={shown}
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
      <div><p className="eyebrow">AVRAVERSE</p><h1>{t.title}</h1><p>{t.sub}</p></div>
    </header>
    <div className="bar">
      <button type="button" aria-label="←" onClick={() => setMonth(shiftMonth(month, -1))}>←</button>
      <input type="month" aria-label="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      <button type="button" aria-label="→" onClick={() => setMonth(shiftMonth(month, 1))}>→</button>
      {configured && !ctx && <button type="button" className="primary" onClick={() => void signInWithGoogle()}>{t.signin}</button>}
      {ctx && <button type="button" onClick={() => { signOut(); location.reload(); }}>{t.signout}</button>}
    </div>
    {sample && <p className="banner">{t.sample}</p>}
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
    <div className="settings">
      <p>{t.currency}</p>
      <div className="chips">{CURRENCIES.map((c) => <button key={c} type="button"
        className={c === currency ? "chip on" : "chip"}
        onClick={() => { setCurrency(c); localStorage.setItem("avraverse.currency", c); }}>{c}</button>)}</div>
      <p>{t.language}</p>
      <div className="chips">{locales.map((l) => <button key={l} type="button"
        className={l === locale ? "chip on" : "chip"}
        onClick={() => { saveLocale(localStorage, l); location.reload(); }}>{l}</button>)}</div>
    </div>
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
    <footer>{versionStamp("Avra Budget", __BUILD_INFO__, locale, BUDGET_VERSION)}</footer>
  </div>;
}

const root = document.querySelector("#app");
if (root) createRoot(root).render(<App />);
