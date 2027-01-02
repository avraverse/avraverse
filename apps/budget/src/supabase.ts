import { dedupeSampleTwins, inferSection, shiftMonth, slug, type Row } from "./money";

/** Same Supabase project/tables as Pantry, via REST so Budget needs no new
 * dependency. Public publishable/anon key only, set at deploy time. */
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const configured = Boolean(URL_ && KEY);

type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email?: string } };
const store = {
  get: (): Session | null => {
    try { return JSON.parse(localStorage.getItem("avra-budget-session") ?? "null") as Session | null; }
    catch { return null; }
  },
  set: (s: Session | null) => s
    ? localStorage.setItem("avra-budget-session", JSON.stringify(s))
    : localStorage.removeItem("avra-budget-session"),
};
const b64url = (buf: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function signInWithGoogle(): Promise<void> {
  if (!URL_) return;
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)).buffer);
  localStorage.setItem("avra-budget-verifier", verifier);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const q = new URLSearchParams({
    provider: "google", redirect_to: `${location.origin}/`,
    code_challenge: challenge, code_challenge_method: "s256",
  });
  location.href = `${URL_}/auth/v1/authorize?${q}`;
}

async function token(body: Record<string, string>): Promise<Session | null> {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=${body.grant_type}`, {
    method: "POST",
    headers: { apikey: KEY ?? "", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) return null;
  const s = (await r.json()) as Session & { expires_in: number };
  s.expires_at = Math.floor(Date.now() / 1000) + s.expires_in;
  store.set(s);
  return s;
}

/** Handles the OAuth ?code= return, refreshes when needed. */
export async function currentSession(): Promise<Session | null> {
  if (!configured) return null;
  const code = new URLSearchParams(location.search).get("code");
  if (code) {
    const verifier = localStorage.getItem("avra-budget-verifier") ?? "";
    history.replaceState(null, "", location.pathname);
    return token({ grant_type: "pkce", auth_code: code, code_verifier: verifier });
  }
  const s = store.get();
  if (!s) return null;
  if (s.expires_at - 60 < Date.now() / 1000)
    return token({ grant_type: "refresh_token", refresh_token: s.refresh_token });
  return s;
}
export const signOut = (): void => store.set(null);

async function rest<T>(s: Session, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY ?? "", Authorization: `Bearer ${s.access_token}`,
      "Content-Type": "application/json", ...(init.headers ?? {}),
    },
  });
  if (!r.ok) throw new Error((await r.text()).slice(0, 200) || `HTTP ${r.status}`);
  return (r.status === 204 ? null : await r.json()) as T;
}

export async function familyGroupId(s: Session): Promise<string> {
  const rows = await rest<{ family_group_id: string; role: string }[]>(s,
    `family_members?select=family_group_id,role&user_id=eq.${s.user.id}&order=created_at`);
  const main = rows.find((r) => r.role !== "helper") ?? rows[0];
  if (!main) throw new Error("no-family-group");
  return main.family_group_id;
}

type Entry = { kind: string; category: string; plan_cents: number; paid_cents: number; fingerprint?: string };
export type MonthData = { rows: Row[]; everSaved: boolean; closed: boolean; carry?: number };

export async function loadMonth(s: Session, fg: string, month: string): Promise<MonthData> {
  const all = await rest<Entry[]>(s,
    `household_money_entries?select=kind,category,plan_cents,paid_cents&family_group_id=eq.${fg}&month=eq.${month}-01&order=created_at`);
  const mark = all.find((r) => r.category === "month--closed");
  let everSaved = all.some((r) => r.category === "month--saved");
  let rows = dedupeSampleTwins(all
    .filter((r) => r.category !== "month--closed" && r.category !== "month--saved")
    .map((r) => {
      const [section, ...rest] = r.category.split("--");
      return {
        kind: r.kind, section: rest.length ? section : undefined,
        category: rest.length ? rest.join("--") : r.category,
        plan: r.plan_cents / 100, paid: r.paid_cents / 100,
      } as Row;
    }));
  const inst = await rest<Record<string, unknown>[]>(s,
    `household_money_installments?select=*&family_group_id=eq.${fg}&order=slot`);
  let di = 0;
  rows = rows.map((r) => {
    const section = inferSection(r);
    if (section !== "debts") return { ...r, section };
    const x = inst[di++];
    if (!x) return { ...r, section, monthly: r.plan, count: 1, paidCount: r.paid > 0 ? 1 : 0, startDate: `${month}-01`, tin: null, tae: null };
    const start = `${String(x.start_month).slice(0, 8)}${String(x.due_day ?? 1).padStart(2, "0")}`;
    return {
      ...r, section, monthly: Number(x.monthly_cents) / 100,
      count: Number(x.installment_count), paidCount: Number(x.paid_count), startDate: start,
      tin: x.tin_bps == null ? null : Number(x.tin_bps) / 100,
      tae: x.tae_bps == null ? null : Number(x.tae_bps) / 100,
    };
  });
  if (!everSaved) {
    const any = await rest<{ id: string }[]>(s,
      `household_money_entries?select=id&family_group_id=eq.${fg}&limit=1`);
    everSaved = any.length > 0;
  }
  return { rows, everSaved, closed: Boolean(mark), carry: mark ? mark.paid_cents / 100 : undefined };
}

/** Identical semantics to Pantry saveMoneyAction: full replace of the month
 * (close marker kept), saved marker, read-back verify, installments upsert. */
export async function saveMonth(s: Session, fg: string, month: string, input: Row[]): Promise<void> {
  const m = `${month}-01`;
  const closed = await rest<{ id: string }[]>(s,
    `household_money_entries?select=id&family_group_id=eq.${fg}&fingerprint=eq.${encodeURIComponent(`${month}|close`)}`);
  if (closed.length) throw new Error("month-closed");
  const clean = input.filter((r) => r.category.trim()).map((r) => ({ ...r, category: slug(r.category) }));
  const entries = clean.map((r, i) => ({
    family_group_id: fg, month: m, kind: r.kind,
    category: `${r.section ?? "extras"}--${r.category}`,
    plan_cents: Math.round(r.plan * 100), paid_cents: Math.round(r.paid * 100),
    fingerprint: `${month}|${r.section ?? "extras"}|${r.category}|${i}`,
    includes_pantry_spend: ["supermarket", "supermercado", "supermercato", "supermarche", "supermarkt"].includes(r.category),
  }));
  await rest(s, `household_money_entries?family_group_id=eq.${fg}&month=eq.${m}&fingerprint=neq.${encodeURIComponent(`${month}|close`)}`,
    { method: "DELETE" });
  const marker = {
    family_group_id: fg, month: m, kind: "balance", category: "month--saved",
    plan_cents: 0, paid_cents: 0, fingerprint: `${month}|saved`, includes_pantry_spend: false,
  };
  await rest(s, "household_money_entries", { method: "POST", body: JSON.stringify([...entries, marker]) });
  const check = await rest<{ id: string }[]>(s,
    `household_money_entries?select=id&family_group_id=eq.${fg}&month=eq.${m}&fingerprint=neq.${encodeURIComponent(`${month}|close`)}`);
  if (check.length !== entries.length + 1) throw new Error("save-not-verified");
  const inst = clean.filter((r) => r.section === "debts" && (r.count ?? 0) > 0).map((r, i) => {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(r.startDate ?? "") ? (r.startDate as string) : m;
    return {
      family_group_id: fg, slot: `financed-${i + 1}`, category: r.category,
      total_cents: Math.round((r.monthly ?? 0) * (r.count ?? 0) * 100),
      installment_count: r.count, paid_count: Math.min(r.count ?? 0, Math.max(0, r.paidCount ?? 0)),
      monthly_cents: Math.round((r.monthly ?? 0) * 100),
      start_month: `${start.slice(0, 8)}01`, due_day: Number(start.slice(8, 10)),
      tin_bps: r.tin == null ? null : Math.round(r.tin * 100),
      tae_bps: r.tae == null ? null : Math.round(r.tae * 100),
    };
  });
  if (inst.length) {
    try {
      await rest(s, "household_money_installments?on_conflict=family_group_id,slot", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(inst),
      });
    } catch {
      await rest(s, "household_money_installments?on_conflict=family_group_id,slot", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify(inst.map(({ tin_bps: _tin, tae_bps: _tae, ...restRow }) => restRow)),
      });
    }
  }
}

export async function closeMonth(s: Session, fg: string, month: string): Promise<{ carry: number; next: string }> {
  const next = shiftMonth(month, 1);
  const data = await rest<(Entry & { fingerprint: string })[]>(s,
    `household_money_entries?select=kind,category,plan_cents,paid_cents,fingerprint&family_group_id=eq.${fg}&month=eq.${month}-01`);
  const nextClosed = await rest<{ id: string }[]>(s,
    `household_money_entries?select=id&family_group_id=eq.${fg}&fingerprint=eq.${encodeURIComponent(`${next}|close`)}`);
  if (nextClosed.length) throw new Error("next-closed");
  const rows = data.filter((r) => !r.fingerprint.endsWith("|close") && !r.fingerprint.endsWith("|saved"));
  if (!rows.length) throw new Error("save-first");
  const still = rows.filter((r) => r.kind === "expense")
    .reduce((a, r) => a + Math.max(0, r.plan_cents - r.paid_cents), 0);
  const bal = rows.find((r) => r.kind === "balance")?.paid_cents;
  const carry = bal !== undefined ? bal - still
    : rows.filter((r) => r.kind === "income").reduce((a, r) => a + r.paid_cents, 0)
      - rows.filter((r) => r.kind === "expense").reduce((a, r) => a + r.paid_cents, 0);
  await rest(s, "household_money_entries", {
    method: "POST",
    body: JSON.stringify([
      { family_group_id: fg, month: `${month}-01`, kind: "balance", category: "month--closed", plan_cents: carry, paid_cents: carry, fingerprint: `${month}|close`, includes_pantry_spend: false },
      carry >= 0
        ? { family_group_id: fg, month: `${next}-01`, kind: "income", category: "income--carryover", plan_cents: carry, paid_cents: carry, fingerprint: `${next}|carryover`, includes_pantry_spend: false }
        : { family_group_id: fg, month: `${next}-01`, kind: "expense", category: "mandatory--carryover-deficit", plan_cents: -carry, paid_cents: 0, fingerprint: `${next}|carryover`, includes_pantry_spend: false },
    ]),
  });
  return { carry: carry / 100, next };
}

export async function reopenMonth(s: Session, fg: string, month: string): Promise<void> {
  const next = shiftMonth(month, 1);
  const nextClosed = await rest<{ id: string }[]>(s,
    `household_money_entries?select=id&family_group_id=eq.${fg}&fingerprint=eq.${encodeURIComponent(`${next}|close`)}`);
  if (nextClosed.length) throw new Error("next-closed");
  await rest(s,
    `household_money_entries?family_group_id=eq.${fg}&fingerprint=in.(${encodeURIComponent(`"${month}|close","${next}|carryover"`)})`,
    { method: "DELETE" });
}
