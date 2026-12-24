import { readdirSync, readFileSync } from "node:fs";
import { PGlite, type Results } from "@electric-sql/pglite";

const migrations = new URL("../migrations/", import.meta.url);

/**
 * The parts of Supabase that the migrations use: the roles, the users and `auth.uid()`. The default
 * rights are the generous ones, so the tests prove that the migrations take them away.
 */
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

type Row = Record<string, unknown>;

/** An empty throwaway database, in memory, with every migration applied in order. */
export const createDatabase = async () => {
  const db = new PGlite();
  await db.exec(SUPABASE);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  }

  /** Runs one statement with the rights the API would give to this person, or to nobody. */
  const runAs = (userId: string | null) => async (sql: string, params: unknown[] = []) =>
    db.transaction(async (tx): Promise<Row[]> => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
      await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
      const { rows }: Results<Row> = await tx.query(sql, params);
      return rows;
    });

  let people = 0;
  const addPerson = async (email: string, { allowed = true, confirmed = true } = {}) => {
    const id = `00000000-0000-0000-0000-${String(++people).padStart(12, "0")}`;
    await db.query("insert into auth.users values ($1, $2, $3)", [
      id,
      email,
      confirmed ? new Date() : null,
    ]);
    if (allowed) {
      await db.query("insert into private.allowed_emails values (lower($1))", [email]);
    }
    return { id, run: runAs(id) };
  };

  /** Back to a database with no people in it, which is much faster than a new one. */
  const clear = () =>
    db.exec("truncate auth.users, public.family_groups, private.allowed_emails cascade");

  return { db, addPerson, clear, anonymous: runAs(null) };
};

export type Database = Awaited<ReturnType<typeof createDatabase>>;
export type Person = Awaited<ReturnType<Database["addPerson"]>>;

/** The only value of the only row. */
export const one = async <T>(rows: Promise<Row[]>): Promise<T> => {
  const [row, ...rest] = await rows;
  if (!row || rest.length > 0) throw new Error("Expected exactly one row");
  return Object.values(row)[0] as T;
};
