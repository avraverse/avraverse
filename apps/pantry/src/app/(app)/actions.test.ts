import { membership } from '@/test/membership';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import {
  addProductAction,
  bulkDeleteProductsAction,
  consumeProductAction,
  deleteProductAction,
  importTicketItemsAction,
  logoutAction,
  restockProductAction,
  updateProductAction,
} from './actions';

vi.mock('@/lib/supabase/server');
const { sendNotification, afterResponse } = vi.hoisted(() => ({
  sendNotification: vi.fn(),
  afterResponse: [] as Promise<void>[],
}));
vi.mock('@/lib/webpush', () => ({ getWebPush: () => ({ sendNotification }) }));
vi.mock('next/server', () => ({
  after: (task: () => Promise<void>) => void afterResponse.push(task()),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

// The use cases and the storage are tested in `packages/pantry`, and the database functions in
// `supabase`. Here: what each action reads from the form, whom it lets in, and what it answers.

type Answer = { data?: unknown; error?: { message: string } | null };

const calls: [method: string, ...args: unknown[]][] = [];
const signOut = vi.fn();

/** A Supabase client with someone signed in. Queries and functions get these answers in order. */
function supabaseWith(answers: Answer[], user: object | null = { id: 'user-1' }) {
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

const family: Answer = { data: [membership('family-1')] };
const failure: Answer = { error: { message: 'connection lost' } };
const milk = { id: 'p-1', name: 'Leche', unit: 'L', stock: 5, min_stock: 0 };
const ticket = [{ name: 'Leche', qty: 2, price: 1.5, category: 'frescos' as const }];

function makeFormData(fields: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [field, value] of Object.entries(fields)) formData.append(field, value);
  return formData;
}
const add = (fields: Record<string, string>) => addProductAction(undefined, makeFormData(fields));
const update = (fields: Record<string, string>) =>
  updateProductAction(undefined, makeFormData(fields));

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  afterResponse.length = 0;
});

describe.each<[string, () => Promise<{ error?: string }>]>([
  ['addProductAction', () => add({ name: 'Leche', category: 'frescos' })],
  ['updateProductAction', () => update({ id: 'p-1', name: 'Leche', category: 'frescos' })],
  ['importTicketItemsAction', () => importTicketItemsAction(ticket)],
  ['consumeProductAction', () => consumeProductAction('p-1')],
  ['restockProductAction', () => restockProductAction('p-1')],
  ['deleteProductAction', () => deleteProductAction('p-1')],
  ['bulkDeleteProductsAction', () => bulkDeleteProductsAction(['p-1'])],
])('%s', (name, run) => {
  it('needs someone signed in', async () => {
    supabaseWith([], null);
    expect((await run()).error).toBe('No autenticado');
  });

  it('needs a family group', async () => {
    supabaseWith([{ data: null }]);
    expect((await run()).error).toBe('No se encontró el hogar');
  });

  it('answers with the reason when the storage fails', async () => {
    // To update an item, it is read first, and an item that cannot be read is not an error.
    supabaseWith([family, ...(name === 'updateProductAction' ? [failure] : []), failure]);
    expect((await run()).error).toBe('connection lost');
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('addProductAction', () => {
  it('saves what the form says and refreshes the screens', async () => {
    supabaseWith([family, { data: { id: 'p-1' } }]);
    const result = await add({
      name: ' Leche ',
      category: 'frescos',
      current_stock: '3',
      min_stock: '1',
      price: '1.5',
      barcode: '123',
    });
    expect(result).toEqual({});
    expect(calls).toContainEqual([
      'insert',
      expect.objectContaining({
        family_group_id: 'family-1',
        name: 'Leche',
        stock: 3,
        min_stock: 1,
        barcode: '123',
      }),
    ]);
    expect(calls).toContainEqual(['upsert', expect.objectContaining({ price: 1.5 }), expect.anything()]);
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it.each([
    [{ name: '', category: 'frescos' }, 'El nombre del producto es obligatorio.'],
    [{ name: 'Leche', category: 'nope' }, 'Categoría inválida.'],
  ])('refuses %o', async (fields, error) => {
    expect(await add(fields)).toEqual({ error });
  });
});

describe('updateProductAction', () => {
  it('changes only that item of the family', async () => {
    supabaseWith([family, { data: { ...milk, item_prices: { price: 1 } } }]);
    const fields = { id: 'p-1', name: 'Leche', category: 'frescos', price: '2' };
    expect(await update(fields)).toEqual({});
    expect(calls).toContainEqual(['eq', 'id', 'p-1']);
    expect(calls).toContainEqual(['eq', 'family_group_id', 'family-1']);
    expect(calls).toContainEqual([
      'insert',
      { family_group_id: 'family-1', item_id: 'p-1', price: 2 },
    ]);
  });

  it.each([
    [{ id: '', name: 'Leche', category: 'frescos' }, 'ID del producto es obligatorio.'],
    [{ id: 'p-1', name: '', category: 'frescos' }, 'El nombre del producto es obligatorio.'],
    [{ id: 'p-1', name: 'Leche', category: 'nope' }, 'Categoría inválida.'],
  ])('refuses %o', async (fields, error) => {
    expect(await update(fields)).toEqual({ error });
  });
});

describe('importTicketItemsAction', () => {
  it('saves the ticket and says how many products it had', async () => {
    supabaseWith([family, { data: 'purchase-1' }]);
    expect(await importTicketItemsAction(ticket)).toEqual({ imported: 1 });
    expect(calls).toContainEqual([
      'rpc',
      'import_ticket',
      expect.objectContaining({ p_family_group_id: 'family-1' }),
    ]);
  });

  it('imports nothing when the ticket cannot be saved', async () => {
    supabaseWith([family, failure]);
    expect(await importTicketItemsAction(ticket)).toEqual({ error: 'connection lost', imported: 0 });
  });

  it('does nothing with an empty ticket', async () => {
    expect(await importTicketItemsAction([])).toEqual({ imported: 0 });
  });
});

describe('consumeProductAction', () => {
  const subscription = { endpoint: 'https://push.example/1', p256dh: 'key', auth: 'secret' };

  it('uses up one unit, with no notification while there is enough', async () => {
    supabaseWith([family, { data: { ...milk, stock: 4 } }]);
    expect(await consumeProductAction('p-1')).toEqual({});
    expect(calls).toContainEqual(['rpc', 'change_stock', { p_item_id: 'p-1', p_quantity: -1 }]);
    expect(afterResponse).toEqual([]);
  });

  it.each([
    ['out-of-stock', 'No hay stock disponible'],
    ['item-not-found', 'Producto no encontrado'],
  ])('explains %s', async (message, error) => {
    supabaseWith([family, { error: { message } }]);
    expect(await consumeProductAction('p-1')).toEqual({ error });
  });

  it('sends a push to the family when the stock drops below the minimum', async () => {
    supabaseWith([
      family,
      { data: { ...milk, stock: 1, min_stock: 2 } },
      { data: [subscription] },
    ]);
    sendNotification.mockResolvedValue({ statusCode: 201 });

    expect(await consumeProductAction('p-1')).toEqual({});
    await Promise.all(afterResponse);

    expect(calls).toContainEqual([
      'rpc',
      'family_push_subscriptions',
      { p_family_group_id: 'family-1' },
    ]);
    expect(sendNotification).toHaveBeenCalledOnce();
    const [target, payload] = sendNotification.mock.calls[0];
    expect(target).toEqual({
      endpoint: 'https://push.example/1',
      keys: { p256dh: 'key', auth: 'secret' },
    });
    expect(JSON.parse(payload)).toEqual({
      title: 'Stock bajo',
      body: 'Leche está por agotarse (1 L restantes)',
      url: '/',
    });
  });

  it('still consumes the product when the push cannot be sent', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    supabaseWith([family, { data: { ...milk, stock: 1, min_stock: 2 } }, failure]);
    expect(await consumeProductAction('p-1')).toEqual({});
    await expect(Promise.all(afterResponse)).resolves.toBeDefined();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('needs an id', async () => {
    expect(await consumeProductAction('')).toEqual({ error: 'ID del producto es obligatorio.' });
  });
});

describe('restockProductAction', () => {
  it('adds one unit', async () => {
    supabaseWith([family, { data: milk }]);
    expect(await restockProductAction('p-1')).toEqual({});
    expect(calls).toContainEqual(['rpc', 'change_stock', { p_item_id: 'p-1', p_quantity: 1 }]);
  });

  it('needs an id', async () => {
    expect(await restockProductAction('')).toEqual({ error: 'ID del producto es obligatorio.' });
  });
});

describe('deleteProductAction and bulkDeleteProductsAction', () => {
  it('delete only the chosen items of the family', async () => {
    supabaseWith([family]);
    expect(await bulkDeleteProductsAction(['p-1', 'p-2'])).toEqual({});
    expect(calls).toContainEqual(['delete']);
    expect(calls).toContainEqual(['in', 'id', ['p-1', 'p-2']]);
    expect(calls).toContainEqual(['eq', 'family_group_id', 'family-1']);
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('need something to delete', async () => {
    expect(await deleteProductAction('')).toEqual({ error: 'ID del producto es obligatorio.' });
    expect((await bulkDeleteProductsAction([])).error).toBeDefined();
  });
});

describe('logoutAction', () => {
  it('signs out and goes to the login', async () => {
    supabaseWith([]);
    await logoutAction();
    expect(signOut).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith('/login');
  });
});
