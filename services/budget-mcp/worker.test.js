import assert from "node:assert/strict";
import test from "node:test";
import { handle } from "./worker.js";

const env = { SUPABASE_URL: "https://sb.example", SUPABASE_ANON_KEY: "anon",
  MCP_SIGNING_SECRET: "test-secret" };
const entries = [
  { month: "2027-01-01", kind: "income", category: "income--salary", plan_cents: 300600, paid_cents: 300600 },
  { month: "2027-01-01", kind: "expense", category: "mandatory--supermarket", plan_cents: 48500, paid_cents: 6298 },
  { month: "2027-01-01", kind: "balance", category: "month--saved", plan_cents: 0, paid_cents: 0 },
];
const fakeFetch = async (url) => {
  const u = String(url);
  const body = u.endsWith("/auth/v1/user") ? { id: "u1" }
    : u.includes("family_members") ? [{ family_group_id: "fg1", role: "owner" }]
    : u.includes("household_money_installments") ? []
    : u.includes("household_money_entries") ? entries : null;
  return new Response(JSON.stringify(body), { status: body ? 200 : 404,
    headers: { "Content-Type": "application/json" } });
};
const rpc = (method, params, auth = "Bearer tok") => handle(new Request("https://mcp.example/mcp", {
  method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), env, fakeFetch);

test("unauthorized gets OAuth challenge", async () => {
  const r = await rpc("tools/list", {}, "");
  assert.equal(r.status, 401);
  assert.match(r.headers.get("WWW-Authenticate"), /oauth-protected-resource/);
});
test("tools/list is read-only, no write tools", async () => {
  const { result } = await (await rpc("tools/list")).json();
  assert.deepEqual(result.tools.map((t) => t.name), ["budget_list_month", "budget_search"]);
});
test("list_month totals and hides markers", async () => {
  const { result } = await (await rpc("tools/call",
    { name: "budget_list_month", arguments: { month: "2027-01" } })).json();
  const data = result.structuredContent;
  assert.equal(data.rows.length, 2);
  assert.equal(data.totals.expense.paid_cents, 6298);
  assert.equal(data.closed, false);
});
test("write attempt and bad slug refused", async () => {
  const w = await (await rpc("tools/call",
    { name: "budget_propose_delete", arguments: {} })).json();
  assert.equal(w.result.isError, true);
  const s = await (await rpc("tools/call",
    { name: "budget_search", arguments: { category_slug: "John Smith 1234" } })).json();
  assert.equal(s.result.isError, true);
});
test("discovery metadata points at this origin", async () => {
  const r = await handle(new Request(
    "https://mcp.example/.well-known/oauth-authorization-server"), env, fakeFetch);
  const meta = await r.json();
  assert.equal(meta.authorization_endpoint, "https://mcp.example/oauth/authorize");
  assert.deepEqual(meta.scopes_supported, ["budget:read"]);
});
