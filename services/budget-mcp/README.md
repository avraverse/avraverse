# Avra Budget MCP — phase 1 (read-only)

Remote MCP server so Claude can read Avra Budget directly. Phase 1 is
read-only on purpose: `budget_list_month`, `budget_search`. No create,
update or delete path exists in this code. Phase 2 adds proposals that
Fabio approves inside Avra Budget (see plan
`budget-mcp-claude-plan-20270102.md` in goal files).

## How auth works

Claude connects with OAuth. Login is delegated to Supabase Google (the
same account as Avra Budget/Pantry), so row-level security resolves the
family group and Claude never sees household ids, emails or account
data. The one-time authorization code handed back to Claude is
AES-GCM-sealed and expires in 5 minutes; PKCE (S256) is verified at the
token endpoint. Scope is only `budget:read`.

Images stay in Claude. This server never receives or stores receipt
photos — later phases receive only scrubbed proposals (generic category
slug + cents).

## Deploy (Fabio steps, one at a time)

1. Cloudflare Workers: create Worker `avra-budget-mcp` from this folder
   (`wrangler deploy`), custom domain `budget-mcp.avraverse.app`.
2. Set vars/secrets on the Worker (Fabio sets values himself, never in
   chat): `SUPABASE_URL` and `SUPABASE_ANON_KEY` = same public values as
   Pantry/Budget; `MCP_SIGNING_SECRET` = a long random value only Fabio
   knows.
3. Supabase Auth → URL configuration: add redirect URL
   `https://budget-mcp.avraverse.app/oauth/callback`.
4. Claude → Settings → Connectors → Add custom connector:
   `https://budget-mcp.avraverse.app/mcp`, sign in with Google, approve.
5. Ask Claude: "Use Avra Budget: list January 2027." Expect sections,
   rows and totals; asking it to delete something must fail (read-only).

## Tests

`node --test worker.test.js` — unauthorized challenge, read-only tool
list, month totals/marker hiding, write refusal, discovery metadata.
Supabase is mocked; live proof is step 5 above on Fabio's account.
