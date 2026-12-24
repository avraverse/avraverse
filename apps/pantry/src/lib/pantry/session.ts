import {
  SupabaseMenuRepository,
  SupabaseProductRepository,
  SupabaseRecipeRepository,
} from '@avraverse/cooking';
import {
  mainMembership,
  type Membership,
  SupabaseFamilyRepository,
  SupabaseInvitationRepository,
} from '@avraverse/family';
import {
  SupabaseBudgetRepository,
  SupabasePantryItemRepository,
  SupabasePriceHistory,
  SupabasePurchaseRepository,
  SupabaseStockHistory,
} from '@avraverse/pantry';
import {
  SupabaseBaseListRepository,
  SupabaseRestockHistory,
  SupabaseShoppingListRepository,
} from '@avraverse/shopping';
import { createClient } from '@/lib/supabase/server';

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** The storage of every context: the one place that chooses Supabase. */
const createPorts = (supabase: SupabaseServerClient) => ({
  items: new SupabasePantryItemRepository(supabase),
  history: new SupabaseStockHistory(supabase),
  prices: new SupabasePriceHistory(supabase),
  budgets: new SupabaseBudgetRepository(supabase),
  purchases: new SupabasePurchaseRepository(supabase),
  family: new SupabaseFamilyRepository(supabase),
  invitations: new SupabaseInvitationRepository(supabase),
  shoppingList: new SupabaseShoppingListRepository(supabase),
  baseList: new SupabaseBaseListRepository(supabase),
  restocks: new SupabaseRestockHistory(supabase),
  recipes: new SupabaseRecipeRepository(supabase),
  menu: new SupabaseMenuRepository(supabase),
  food: new SupabaseProductRepository(supabase),
});

/** Nobody is signed in, or the person has no family group yet. */
export class AccessError extends Error {
  constructor(readonly code: 'not-signed-in' | 'no-family-group') {
    super(code);
    this.name = 'AccessError';
  }
}

/** The home that the person opens, or undefined when they are in none yet. */
export async function findMembership(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<Membership | undefined> {
  return mainMembership(await new SupabaseFamilyRepository(supabase).memberships(userId));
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

/** The storage, the signed-in user and their home. Rejects with an `AccessError` without them. */
export async function openFamilyPantry() {
  const { supabase, userId, ports } = await openUserPantry();
  const membership = await findMembership(supabase, userId);
  if (!membership) throw new AccessError('no-family-group');
  return { supabase, userId, membership, familyGroupId: membership.familyGroupId, ports };
}
