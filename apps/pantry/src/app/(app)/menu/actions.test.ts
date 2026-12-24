import { beforeEach, describe, expect, it, vi } from 'vitest';
import { membership } from '@/test/membership';
import { type Answer, calls, supabaseWith } from '@/test/supabase';
import { removeRecipeAction, saveRecipeAction } from '../recipes/actions';
import {
  addMissingIngredientsAction,
  confirmMealAction,
  planMealAction,
  removeMealAction,
  savePackSizeAction,
  undoMealAction,
} from './actions';

vi.mock('@/lib/supabase/server');
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
const { sendPush } = vi.hoisted(() => ({ sendPush: vi.fn(async () => {}) }));
vi.mock('@/lib/send-push', () => ({ sendPush }));
vi.mock('next/server', () => ({ after: (task: () => Promise<void>) => void task() }));

const family: Answer = { data: [membership('family-1')] };
const recipe = { name: 'Panqueques', servings: 4, ingredients: [] };
const meal = { recipeId: 'r-1', day: '2026-12-24', slot: 'dinner', servings: 2 } as const;
const rpcs = () => calls.filter(([method]) => method === 'rpc').map(([, ...args]) => args);

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
});

describe.each<[string, () => Promise<{ error?: string }>]>([
  ['saveRecipeAction', () => saveRecipeAction(recipe)],
  ['removeRecipeAction', () => removeRecipeAction('r-1')],
  ['planMealAction', () => planMealAction(meal)],
  ['removeMealAction', () => removeMealAction('m-1')],
  ['confirmMealAction', () => confirmMealAction('m-1', [])],
  ['undoMealAction', () => undoMealAction('m-1')],
  ['savePackSizeAction', () => savePackSizeAction('p-1', { amount: 1000, measure: 'g' })],
  ['addMissingIngredientsAction', () => addMissingIngredientsAction('2026-12-24', '2026-12-27')],
])('%s', (_, run) => {
  it('works, and explains when it cannot', async () => {
    supabaseWith([family]);
    expect((await run()).error).toBeUndefined();
    supabaseWith([family, { error: { message: 'connection lost' } }]);
    expect(await run()).toEqual({ error: 'connection lost' });
    supabaseWith([], null);
    expect(await run()).toEqual({ error: 'No autenticado' });
  });
});

describe('the menu', () => {
  it('warns the adults about what a meal left low, and only that', async () => {
    const left = (name: string, stock: number) => ({ name, unit: 'kg', stock, min_stock: 1 });
    supabaseWith([family, { data: [left('Harina', 0.3333333), left('Arroz', 3)] }]);
    await confirmMealAction('m-1', [{ pantryItemId: 'p-1', quantity: 0.2 }]);
    expect(rpcs()).toEqual([
      ['confirm_meal', { p_meal_id: 'm-1', p_uses: [{ item_id: 'p-1', quantity: 0.2 }] }],
    ]);
    expect(sendPush).toHaveBeenCalledOnce();
    expect(sendPush).toHaveBeenCalledWith(
      expect.anything(),
      'family-1',
      expect.objectContaining({ body: 'Harina está por agotarse (0.33 kg restantes)' }),
    );
  });

  it('explains a rule in the language of the family', async () => {
    supabaseWith([family, { error: { message: 'meal-already-confirmed' } }]);
    expect(await confirmMealAction('m-1', [])).toEqual({
      error: 'Alguien ya confirmó esta comida.',
    });
    supabaseWith([family]);
    expect(await saveRecipeAction({ ...recipe, name: ' ' })).toEqual({
      error: 'Ponele un nombre a la receta.',
    });
  });

  it('puts what is missing on the shopping list', async () => {
    const row = {
      id: 'm-1',
      planned_on: '2026-12-24',
      slot: 'dinner',
      servings: 4,
      confirmed_at: null,
      recipes: {
        id: 'r-1',
        name: 'Panqueques',
        servings: 4,
        recipe_ingredients: [
          { position: 1, item_id: 'p-1', name: 'Harina', amount: 1500, measure: 'g' },
          { position: 2, item_id: null, name: 'Vainilla', amount: null, measure: null },
        ],
      },
    };
    const flour = {
      id: 'p-1',
      name: 'Harina',
      category: 'despensa',
      unit: 'kg',
      stock: 0.5,
      pack_amount: 1000,
      pack_measure: 'g',
    };
    supabaseWith([family, { data: [row] }, { data: [flour] }, {}]);
    expect(await addMissingIngredientsAction('2026-12-24', '2026-12-27')).toEqual({ added: 2 });
    expect(rpcs()).toEqual([
      [
        'add_to_shopping_list',
        {
          p_family_group_id: 'family-1',
          p_lines: [
            { item_id: 'p-1', name: 'Harina', category: 'despensa', unit: 'kg', quantity: 1 },
            { item_id: null, name: 'Vainilla', category: 'despensa', unit: null, quantity: 1 },
          ],
        },
      ],
    ]);
  });
});
