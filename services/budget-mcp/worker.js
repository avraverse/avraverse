// Avra Budget MCP — phase 1 READ-ONLY.
// Claude connects via OAuth (login delegated to Supabase Google, same
// account/RLS as Avra Budget/Pantry). Tools only read household-money
// rows; there is deliberately no create/update/delete path in phase 1.
// Images never reach this server: Claude extracts, phase 2 proposes.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")),
  (c) => c.charCodeAt(0));
const sha256 = async (t) => b64u(await crypto.subtle.digest("SHA-256", enc.encode(t)));
const hmacKey = (secret) => crypto.subtle.importKey("raw", enc.encode(secret),
  { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
async function signState(secret, obj) {
  const body = b64u(enc.encode(JSON.stringify(obj)));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return `${body}.${sig}`;
}
async function readState(secret, token) {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret),
    unb64u(sig), enc.encode(body)).catch(() => false);
  if (!ok) return null;
  const obj = JSON.parse(dec.decode(unb64u(body)));
  return obj.exp > Date.now() ? obj : null;
}
const aesKey = async (secret) => crypto.subtle.importKey("raw",
  await crypto.subtle.digest("SHA-256", enc.encode(secret)), "AES-GCM", false,
  ["encrypt", "decrypt"]);
async function seal(secret, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv },
    await aesKey(secret), enc.encode(JSON.stringify(obj)));
  return `${b64u(iv)}.${b64u(ct)}`;
}
async function unseal(secret, token) {
  try {
    const [iv, ct] = String(token).split(".");
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(iv) },
      await aesKey(secret), unb64u(ct));
    const obj = JSON.parse(dec.decode(pt));
    return obj.exp > Date.now() ? obj : null;
  } catch { return null; }
}
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json", ...extra },
});
const TOOLS = [
  { name: "budget_list_month",
    description: "Read one month of the household budget: sections, generic category rows, planned/paid cents, totals, closed flag, installments. Read-only.",
    inputSchema: { type: "object", properties: {
      month: { type: "string", pattern: "^\\d{4}-\\d{2}$", description: "YYYY-MM" } },
      required: ["month"] } },
  { name: "budget_search",
    description: "Find budget rows by generic category slug across months, to inspect before proposing changes later. Read-only.",
    inputSchema: { type: "object", properties: {
      category_slug: { type: "string", description: "generic slug, e.g. supermarket" },
      months: { type: "array", items: { type: "string", pattern: "^\\d{4}-\\d{2}$" },
        maxItems: 12 } }, required: ["category_slug"] } },
];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;

export async function handle(request, env, fetchFn = fetch) {
  const url = new URL(request.url), path = url.pathname;
  const origin = url.origin;
  const sb = (p, init = {}) => fetchFn(`${env.SUPABASE_URL}${p}`, { ...init, headers: {
    apikey: env.SUPABASE_ANON_KEY, "Content-Type": "application/json", ...(init.headers ?? {}) } });

  if (path === "/" || path === "/health")
    return json({ ok: true, service: "avra-budget-mcp", phase: 1, read_only: true,
      tools: TOOLS.map((t) => t.name) });
  if (path.startsWith("/.well-known/oauth-protected-resource"))
    return json({ resource: `${origin}/mcp`, authorization_servers: [origin],
      scopes_supported: ["budget:read"] });
  if (path === "/.well-known/oauth-authorization-server")
    return json({ issuer: origin, authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/oauth/token`, registration_endpoint: `${origin}/oauth/register`,
      response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"], scopes_supported: ["budget:read"] });
  if (path === "/oauth/register" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const uris = (body.redirect_uris ?? []).filter((u) => /^https:\/\//.test(u));
    if (!uris.length) return json({ error: "invalid_redirect_uri" }, 400);
    return json({ client_id: `budget-${crypto.randomUUID()}`, redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
      token_endpoint_auth_method: "none" }, 201);
  }
  if (path === "/oauth/authorize") {
    const q = url.searchParams, redirect = q.get("redirect_uri") ?? "";
    if (!/^https:\/\/claude\.ai\//.test(redirect) || !q.get("code_challenge"))
      return json({ error: "invalid_request" }, 400);
    const verifier = b64u(crypto.getRandomValues(new Uint8Array(32)));
    const state = await signState(env.MCP_SIGNING_SECRET, { verifier, redirect,
      challenge: q.get("code_challenge"), state: q.get("state") ?? "",
      exp: Date.now() + 10 * 60_000 });
    const dest = new URL(`${env.SUPABASE_URL}/auth/v1/authorize`);
    dest.search = new URLSearchParams({ provider: "google",
      redirect_to: `${origin}/oauth/callback?state=${encodeURIComponent(state)}`,
      code_challenge: await sha256(verifier), code_challenge_method: "s256" });
    return Response.redirect(dest, 302);
  }
  if (path === "/oauth/callback") {
    const st = await readState(env.MCP_SIGNING_SECRET, url.searchParams.get("state"));
    const code = url.searchParams.get("code");
    if (!st || !code) return json({ error: "invalid_state" }, 400);
    const r = await sb("/auth/v1/token?grant_type=pkce", { method: "POST",
      body: JSON.stringify({ auth_code: code, code_verifier: st.verifier }) });
    if (!r.ok) return json({ error: "supabase_exchange_failed" }, 502);
    const tok = await r.json();
    const authCode = await seal(env.MCP_SIGNING_SECRET, { challenge: st.challenge,
      access_token: tok.access_token, refresh_token: tok.refresh_token,
      expires_in: tok.expires_in, exp: Date.now() + 5 * 60_000 });
    const back = new URL(st.redirect);
    back.searchParams.set("code", authCode);
    if (st.state) back.searchParams.set("state", st.state);
    return Response.redirect(back, 302);
  }
  if (path === "/oauth/token" && request.method === "POST") {
    const form = new URLSearchParams(await request.text());
    if (form.get("grant_type") === "refresh_token") {
      const r = await sb("/auth/v1/token?grant_type=refresh_token", { method: "POST",
        body: JSON.stringify({ refresh_token: form.get("refresh_token") }) });
      if (!r.ok) return json({ error: "invalid_grant" }, 400);
      const t = await r.json();
      return json({ access_token: t.access_token, refresh_token: t.refresh_token,
        token_type: "Bearer", expires_in: t.expires_in, scope: "budget:read" });
    }
    const sealed = await unseal(env.MCP_SIGNING_SECRET, form.get("code") ?? "");
    if (!sealed || await sha256(form.get("code_verifier") ?? "") !== sealed.challenge)
      return json({ error: "invalid_grant" }, 400);
    return json({ access_token: sealed.access_token, refresh_token: sealed.refresh_token,
      token_type: "Bearer", expires_in: sealed.expires_in, scope: "budget:read" });
  }
  if (path !== "/mcp") return json({ error: "not_found" }, 404);

  const bearer = (request.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const challenge = { "WWW-Authenticate":
    `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"` };
  if (!bearer) return json({ error: "unauthorized" }, 401, challenge);
  const userRes = await sb("/auth/v1/user", { headers: { Authorization: `Bearer ${bearer}` } });
  if (!userRes.ok) return json({ error: "unauthorized" }, 401, challenge);
  const user = await userRes.json();
  const rest = async (p) => {
    const r = await sb(`/rest/v1/${p}`, { headers: { Authorization: `Bearer ${bearer}` } });
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    return r.json();
  };
  const familyGroup = async () => {
    const rows = await rest(`family_members?select=family_group_id,role&user_id=eq.${user.id}&order=created_at`);
    const main = rows.find((r) => r.role !== "helper") ?? rows[0];
    if (!main) throw new Error("no family group for this account");
    return main.family_group_id;
  };
  const cleanRows = (rows) => rows
    .filter((r) => !["month--closed", "month--saved"].includes(r.category))
    .map((r) => { const [section, ...restParts] = r.category.split("--");
      return { month: String(r.month).slice(0, 7), kind: r.kind,
        section: restParts.length ? section : "extras",
        category: restParts.length ? restParts.join("--") : r.category,
        plan_cents: r.plan_cents, paid_cents: r.paid_cents }; });

  async function callTool(name, args = {}) {
    if (name === "budget_list_month") {
      if (!MONTH.test(args.month ?? "")) throw new Error("month must be YYYY-MM");
      const fg = await familyGroup();
      const all = await rest(`household_money_entries?select=month,kind,category,plan_cents,paid_cents&family_group_id=eq.${fg}&month=eq.${args.month}-01&order=created_at`);
      const rows = cleanRows(all);
      const totals = {};
      for (const r of rows) { totals[r.kind] ??= { plan_cents: 0, paid_cents: 0 };
        totals[r.kind].plan_cents += r.plan_cents; totals[r.kind].paid_cents += r.paid_cents; }
      const installments = await rest(
        `household_money_installments?select=category,monthly_cents,installment_count,paid_count,start_month,due_day,tin_bps,tae_bps&family_group_id=eq.${fg}&order=slot`);
      return { month: args.month, read_only: true,
        closed: all.some((r) => r.category === "month--closed"), rows, totals, installments };
    }
    if (name === "budget_search") {
      const slug = String(args.category_slug ?? "").toLowerCase();
      if (!SLUG.test(slug)) throw new Error("category_slug must be a generic slug");
      const months = (args.months ?? []).filter((m) => MONTH.test(m)).slice(0, 12);
      const fg = await familyGroup();
      const monthFilter = months.length
        ? `&month=in.(${months.map((m) => `${m}-01`).join(",")})` : "";
      const all = await rest(`household_money_entries?select=month,kind,category,plan_cents,paid_cents&family_group_id=eq.${fg}&category=ilike.*${slug}*${monthFilter}&order=month&limit=100`);
      return { category_slug: slug, read_only: true, rows: cleanRows(all) };
    }
    throw new Error(`unknown tool ${name} (phase 1 is read-only)`);
  }

  const rpc = await request.json().catch(() => null);
  if (!rpc?.method) return json({ jsonrpc: "2.0", id: null,
    error: { code: -32700, message: "parse error" } }, 400);
  if (rpc.method.startsWith("notifications/")) return new Response(null, { status: 202 });
  const reply = (result) => json({ jsonrpc: "2.0", id: rpc.id ?? null, result });
  try {
    if (rpc.method === "initialize") return reply({ protocolVersion: "2025-03-26",
      capabilities: { tools: {} }, serverInfo: { name: "avra-budget", version: "0.1.0" },
      instructions: "Read-only household budget. Generic categories only. Phase 2 adds proposals Fabio approves in Avra Budget." });
    if (rpc.method === "ping") return reply({});
    if (rpc.method === "tools/list") return reply({ tools: TOOLS });
    if (rpc.method === "tools/call") {
      const data = await callTool(rpc.params?.name, rpc.params?.arguments);
      return reply({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        structuredContent: data });
    }
    return json({ jsonrpc: "2.0", id: rpc.id ?? null,
      error: { code: -32601, message: `method not found ${rpc.method}` } });
  } catch (e) {
    return reply({ isError: true, content: [{ type: "text", text: String(e.message ?? e) }] });
  }
}
export default { fetch: (request, env) => handle(request, env) };
