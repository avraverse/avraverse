import { beforeEach, describe, expect, it, vi } from 'vitest';
import { membership } from '@/test/membership';
import { type Answer, calls, supabaseWith } from '@/test/supabase';
import {
  addBaseListAction,
  addToShoppingListAction,
  changeQuantityAction,
  finishShoppingAction,
  removeBaseListItemAction,
  removeFromShoppingListAction,
  saveBaseListItemAction,
  tickAction,
} from './actions';

vi.mock('@/lib/supabase/server');
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const family: Answer = { data: [membership('family-1')] };
const milk = { pantryItemId: null, name: 'Leche', category: 'frescos', unit: 'L', quantity: 2 };
const rpcs = () => calls.filter(([method]) => method === 'rpc').map(([, ...args]) => args);

beforeEach(() => {
  calls.length = 0;
});

describe.each<[string, () => Promise<{ error?: string }>]>([
  ['addToShoppingListAction', () => addToShoppingListAction([milk])],
  ['changeQuantityAction', () => changeQuantityAction('i-1', 2)],
  ['tickAction', () => tickAction('i-1', true)],
  ['removeFromShoppingListAction', () => removeFromShoppingListAction('i-1')],
  ['finishShoppingAction', () => finishShoppingAction(true)],
  ['addBaseListAction', () => addBaseListAction()],
  ['saveBaseListItemAction', () => saveBaseListItemAction({ pantryItemId: 'p-1', quantity: 2 })],
  ['removeBaseListItemAction', () => removeBaseListItemAction('p-1')],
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

describe('the shopping list', () => {
  it('checks what someone writes before saving it', async () => {
    supabaseWith([family]);
    expect(await addToShoppingListAction([{ ...milk, name: ' ' }])).toEqual({
      error: 'El nombre del producto es obligatorio.',
    });
    supabaseWith([family]);
    expect(await changeQuantityAction('i-1', 0)).toEqual({
      error: 'La cantidad debe ser mayor a 0.',
    });
    expect(rpcs()).toEqual([]);
  });

  it('finishes with or without adding to the pantry', async () => {
    supabaseWith([family]);
    await finishShoppingAction(false);
    expect(rpcs()).toEqual([
      ['finish_shopping', { p_family_group_id: 'family-1', p_add_to_stock: false }],
    ]);
    supabaseWith([family, { error: { message: 'nothing-ticked' } }]);
    expect(await finishShoppingAction(true)).toEqual({
      error: 'No hay nada marcado en la lista.',
    });
  });

  it('gets what is missing from the base list', async () => {
    const row = (id: string, stock: number) => ({
      item_id: id,
      quantity: 4,
      pantry_items: { name: id, category: 'frescos', unit: null, stock },
    });
    supabaseWith([family, { data: [row('milk', 1), row('eggs', 9)] }]);
    expect(await addBaseListAction()).toEqual({ added: 1 });
  });
});
