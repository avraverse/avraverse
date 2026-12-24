import {
  SupabaseBudgetRepository,
  SupabasePantryItemRepository,
  SupabasePriceHistory,
  SupabasePurchaseRepository,
  SupabaseStockHistory,
} from '@avraverse/pantry';
import { createClient } from '@/lib/supabase/server';

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** The pantry's storage: the one place that chooses Supabase. */
const createPorts = (supabase: SupabaseServerClient) => ({
  items: new SupabasePantryItemRepository(supabase),
  history: new SupabaseStockHistory(supabase),
  prices: new SupabasePriceHistory(supabase),
  budgets: new SupabaseBudgetRepository(supabase),
  purchases: new SupabasePurchaseRepository(supabase),
});

export type PantryPorts = ReturnType<typeof createPorts>;

/** Nobody is signed in, or the person has no family group yet. */
export class AccessError extends Error {
  constructor(readonly code: 'not-signed-in' | 'no-family-group') {
    super(code);
    this.name = 'AccessError';
  }
}

/** The storage with no check of its own: row level security still applies. */
export async function openPantry(): Promise<PantryPorts> {
  return createPorts(await createClient());
}

/** The storage and the signed-in user. Rejects with an `AccessError` when there is none. */
export async function openUserPantry() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new AccessError('not-signed-in');
  return { supabase, userId: user.id, ports: createPorts(supabase) };
}

/** The storage, the signed-in user and their family group. Rejects with an `AccessError` without them. */
export async function openFamilyPantry() {
  const { supabase, userId, ports } = await openUserPantry();
  const { data: membership } = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  if (!membership) throw new AccessError('no-family-group');
  return { supabase, userId, familyGroupId: membership.household_id as string, ports };
}
