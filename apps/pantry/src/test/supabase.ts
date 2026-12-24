import { vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';

// For tests that call `vi.mock('@/lib/supabase/server')`.

export type Answer = { data?: unknown; error?: { message: string } | null };

/** What was asked of the storage. Clear it before each test. */
export const calls: [method: string, ...args: unknown[]][] = [];
export const signOut = vi.fn();

/** A Supabase client with someone signed in. Queries and functions get these answers in order. */
export function supabaseWith(answers: Answer[], user: object | null = { id: 'user-1' }) {
  const next = () => ({ data: null, error: null, ...answers.shift() });
  const query: unknown = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === 'then'
          ? (resolve: (answer: unknown) => void) => resolve(next())
          : (...args: unknown[]) => {
              calls.push([method, ...args]);
              return query;
            },
    },
  );
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }), signOut },
    from: () => query,
    rpc: async (...args: unknown[]) => {
      calls.push(['rpc', ...args]);
      return next();
    },
  } as never);
}
