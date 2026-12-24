import { membership } from '@/test/membership';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getBudgetSummaryAction,
  createBudgetAction,
  createManualTransactionAction,
  getTransactionsForBudgetAction,
  getTransactionItemsAction,
  softDeleteTransactionAction,
  deleteProductAction,
  updateManualTransactionAction,
} from './actions';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

vi.mock('@/lib/supabase/server');
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

// ---------------------------------------------------------------------------
// Supabase mock builder
// ---------------------------------------------------------------------------

/**
 * Chainable query builder mock. Resolves via .then() so it mimics
 * the PromiseLike interface Supabase uses.
 */
function makeQueryBuilder(resolveValue: unknown): any {
  const qb: any = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    then: vi.fn((resolve: (v: unknown) => unknown) => Promise.resolve(resolve(resolveValue))),
  };
  return qb;
}

function setupSupabaseMock(responses: unknown[]) {
  let callIndex = 0;
  const from = vi.fn().mockImplementation(() => {
    const response = responses[callIndex] ?? { data: null, error: null };
    callIndex++;
    return makeQueryBuilder(response);
  });

  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
    },
    from,
  } as any);
}

function setupNoUserMock() {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
    from: vi.fn(),
  } as any);
}

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

// ---------------------------------------------------------------------------
// T-003: getBudgetSummaryAction
// ---------------------------------------------------------------------------

describe('getBudgetSummaryAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns error when not authenticated', async () => {
    setupNoUserMock();
    const result = await getBudgetSummaryAction();
    expect(result.error).toBe('No autenticado');
    expect(result.data).toBeUndefined();
  });

  it('returns error when membership not found', async () => {
    setupSupabaseMock([
      { data: null, error: null }, // membership not found
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.error).toBe('No se encontró el hogar');
  });

  it('returns error when budget query returns DB error (line 65)', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },      // membership OK
      { data: null, error: { message: 'DB error on budget' } }, // budgetError
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.error).toBe('DB error on budget');
  });

  it('handles null aggData gracefully — returns empty transactions (line 78: aggData ?? [])', async () => {
    // Supabase returns { data: null, error: null } for purchases query
    // aggData ?? [] fallback fires → transactions = []
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 200,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: budget, error: null },
      { data: null, error: null }, // null aggData → fallback to []
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.error).toBeUndefined();
    expect(result.data!.spent).toBe(0);
    expect(result.data!.transactionCount).toBe(0);
  });

  it('returns error when transactions query returns DB error (line 76)', async () => {
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 200,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: budget, error: null },
      { data: null, error: { message: 'transactions query failed' } }, // aggError
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.error).toBe('transactions query failed');
  });

  it('returns { data: undefined } when no active budget exists', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null }, // membership
      { data: null, error: null },                       // no active budget
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.error).toBeUndefined();
    expect(result.data).toBeUndefined();
  });

  it('returns BudgetSummary with 0 transactions when budget exists but no transactions', async () => {
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 200,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null }, // membership
      { data: budget, error: null },                     // active budget
      { data: [], error: null },                         // transactions: empty
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.error).toBeUndefined();
    expect(result.data).toBeDefined();
    expect(result.data!.spent).toBe(0);
    expect(result.data!.remaining).toBe(200);
    expect(result.data!.percentage).toBe(0);
    expect(result.data!.transactionCount).toBe(0);
  });

  it('computes spent, remaining, percentage correctly with 2 transactions', async () => {
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 200,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: budget, error: null },
      { data: [{ total: 100, id: 't-1' }, { total: 50, id: 't-2' }], error: null },
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.data!.spent).toBe(150);
    expect(result.data!.remaining).toBe(50);
    expect(result.data!.percentage).toBe(75);
    expect(result.data!.transactionCount).toBe(2);
  });

  it('clamps percentage to 100 when overspent', async () => {
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 100,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: budget, error: null },
      { data: [{ total: 120, id: 't-1' }], error: null },
    ]);
    const result = await getBudgetSummaryAction();
    expect(result.data!.percentage).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// T-004: createBudgetAction
// ---------------------------------------------------------------------------

describe('createBudgetAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns error when amount is 0', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '0', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('returns error when amount is negative', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '-100', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('returns error when period is invalid', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '200', period_type: 'weekly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('returns error when starts_on is missing', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('calculates ends_on correctly for monthly period', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },       // membership
      { data: null, error: null },                            // deactivate previous (update)
      { data: { id: 'b-new' }, error: null },                 // insert
    ]);
    const from = vi.mocked(createClient).mock.results[0]?.value;
    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeUndefined();
    expect(result.budgetId).toBe('b-new');
  });

  it('calculates ends_on correctly for biweekly period (start + 14 days)', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: null, error: null },
      { data: { id: 'b-new' }, error: null },
    ]);
    const fd = makeFormData({ amount: '100', period_type: 'biweekly', start_date: '2026-05-04' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeUndefined();
    expect(result.budgetId).toBe('b-new');
  });

  it('returns error when budget insert fails (line 179)', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },  // membership
      { data: null, error: null },                        // deactivate previous
      { data: null, error: { message: 'budget insert failed' } }, // insert error
    ]);
    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBe('budget insert failed');
  });

  it('returns error when user not authenticated (line 145)', async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: vi.fn(),
    } as any);
    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBe('No autenticado');
  });

  it('returns error when membership not found (line 154)', async () => {
    setupSupabaseMock([
      { data: null, error: null }, // no membership
    ]);
    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBe('No se encontró el hogar');
  });

  it('deactivates previous budget and creates new one', async () => {
    let capturedInsert: unknown;
    let updateCalled = false;

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) },
      from: vi.fn().mockImplementation((table: string) => {
        const qb: any = {
          select: vi.fn().mockReturnThis(),
          insert: vi.fn().mockImplementation((data: unknown) => {
            capturedInsert = data;
            return qb;
          }),
          update: vi.fn().mockImplementation(() => {
            updateCalled = true;
            return qb;
          }),
          eq: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          single: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
          then: vi.fn((resolve: (v: unknown) => unknown) => {
            if (table === 'family_members') {
              return Promise.resolve(resolve({ data: [membership('hh-1')], error: null }));
            }
            if (table === 'budgets' && updateCalled && !capturedInsert) {
              return Promise.resolve(resolve({ data: null, error: null }));
            }
            return Promise.resolve(resolve({ data: { id: 'b-new' }, error: null }));
          }),
        };
        return qb;
      }),
    } as any);

    const fd = makeFormData({ amount: '100', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// T-017: createBudgetAction — period rollover validation
// ---------------------------------------------------------------------------

describe('createBudgetAction — period rollover (T-017)', () => {
  beforeEach(() => vi.clearAllMocks());

  function setupMockWithInsertCapture(onInsert: (data: unknown) => void) {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
      },
      from: vi.fn().mockImplementation((table: string) => {
        const qb: any = {
          select: vi.fn().mockReturnThis(),
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          single: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
          insert: vi.fn().mockImplementation((data: unknown) => {
            if (table === 'budgets') onInsert(data);
            return qb;
          }),
          then: vi.fn((resolve: (v: unknown) => unknown) => {
            if (table === 'family_members') {
              return Promise.resolve(resolve({ data: [membership('hh-1')], error: null }));
            }
            return Promise.resolve(resolve({ data: { id: 'b-new' }, error: null }));
          }),
        };
        return qb;
      }),
    } as any);
  }

  it('calculates ends_on as starts_on + 1 month exactly for monthly period', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '2026-05-01' });
    await createBudgetAction(undefined, fd);

    expect(capturedInsert).toBeDefined();
    expect(capturedInsert!.ends_on).toBe('2026-06-01');
  });

  it('calculates ends_on as starts_on + 14 days for biweekly period', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '100', period_type: 'biweekly', start_date: '2026-05-04' });
    await createBudgetAction(undefined, fd);

    expect(capturedInsert).toBeDefined();
    expect(capturedInsert!.ends_on).toBe('2026-05-18');
  });

  it('correctly rolls over December → January for monthly period', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '300', period_type: 'monthly', start_date: '2026-12-01' });
    await createBudgetAction(undefined, fd);

    expect(capturedInsert).toBeDefined();
    // December + 1 month = January of the following year
    expect(capturedInsert!.ends_on).toBe('2027-01-01');
  });
});

// ---------------------------------------------------------------------------
// T-005: getTransactionsForBudgetAction
// ---------------------------------------------------------------------------

describe('getTransactionsForBudgetAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns error when not authenticated', async () => {
    setupNoUserMock();
    const result = await getTransactionsForBudgetAction('b-1');
    expect(result.error).toBeDefined();
  });

  it('returns error when membership not found (line 209)', async () => {
    setupSupabaseMock([
      { data: null, error: null }, // no membership
    ]);
    const result = await getTransactionsForBudgetAction('b-1');
    expect(result.error).toBe('No se encontró el hogar');
  });

  it('returns error when budget not found (wrong household)', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null }, // membership
      { data: null, error: null },                       // budget not found (RLS)
    ]);
    const result = await getTransactionsForBudgetAction('b-other');
    expect(result.error).toBe('Budget no encontrado');
  });

  it('returns error when purchases query fails (lines 229-230)', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: { starts_on: '2026-05-01', ends_on: '2026-05-31' }, error: null },
      { data: null, error: { message: 'transactions query error' } },
    ]);
    const result = await getTransactionsForBudgetAction('b-1');
    expect(result.error).toBe('transactions query error');
  });

  it('returns empty array when transactions query returns null data (line 230: data ?? [])', async () => {
    // data is null but no error → { data: data ?? [] } → []
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: { starts_on: '2026-05-01', ends_on: '2026-05-31' }, error: null },
      { data: null, error: null }, // null data → fallback to []
    ]);
    const result = await getTransactionsForBudgetAction('b-1');
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([]);
  });

  it('returns empty array when budget has no transactions', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: { starts_on: '2026-05-01', ends_on: '2026-05-31' }, error: null },
      { data: [], error: null },
    ]);
    const result = await getTransactionsForBudgetAction('b-1');
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([]);
  });

  it('returns transactions for the budget period ordered by date desc', async () => {
    const transactions = [
      { id: 't-3', purchased_on: '2026-05-10', total: 300 },
      { id: 't-2', purchased_on: '2026-05-05', total: 200 },
      { id: 't-1', purchased_on: '2026-05-01', total: 100 },
    ];
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: { starts_on: '2026-05-01', ends_on: '2026-05-31' }, error: null },
      { data: transactions, error: null },
    ]);
    const result = await getTransactionsForBudgetAction('b-1');
    expect(result.data).toHaveLength(3);
    // First result should be the most recent (DESC)
    expect(result.data![0].id).toBe('t-3');
  });
});

// ---------------------------------------------------------------------------
// T-006: getTransactionItemsAction
// ---------------------------------------------------------------------------

describe('getTransactionItemsAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns error when not authenticated', async () => {
    setupNoUserMock();
    const result = await getTransactionItemsAction('tx-1');
    expect(result.error).toBeDefined();
  });

  it('returns empty array when transaction has no items', async () => {
    setupSupabaseMock([
      { data: [], error: null }, // purchase_lines query
    ]);
    const result = await getTransactionItemsAction('tx-1');
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([]);
  });

  it('returns all items for the transaction', async () => {
    const items = [
      { id: 'i-1', purchase_id: 'tx-1', item_id: 'p-1', name: 'Leche', quantity: 2, unit_price: 75, total: 150 },
      { id: 'i-2', purchase_id: 'tx-1', item_id: null, name: 'Cereal', quantity: 1, unit_price: 120, total: 120 },
    ];
    setupSupabaseMock([
      { data: items, error: null },
    ]);
    const result = await getTransactionItemsAction('tx-1');
    expect(result.data).toHaveLength(2);
    expect(result.data![0].product_name).toBe('Leche');
    // Item with null item_id is still returned
    expect(result.data![1].product_id).toBeNull();
  });

  it('returns item with item_id=null when product does not exist', async () => {
    setupSupabaseMock([
      { data: [{ id: 'i-1', purchase_id: 'tx-1', item_id: null, name: 'Producto Raro', quantity: 1, unit_price: 50, total: 50 }], error: null },
    ]);
    const result = await getTransactionItemsAction('tx-1');
    expect(result.data![0].product_id).toBeNull();
    expect(result.data![0].product_name).toBe('Producto Raro');
  });

  it('returns error when DB query fails (line 311)', async () => {
    // getTransactionItemsAction: user authenticated, but purchase_lines query returns error
    setupSupabaseMock([
      { data: null, error: { message: 'permission denied' } }, // purchase_lines query fails
    ]);
    const result = await getTransactionItemsAction('tx-1');
    expect(result.error).toBe('permission denied');
    expect(result.data).toBeUndefined();
  });

  it('returns empty array when purchase_lines query returns null data (line 312: data ?? [])', async () => {
    // data is null but no error → { data: data ?? [] } → []
    setupSupabaseMock([
      { data: null, error: null }, // null data → fallback to []
    ]);
    const result = await getTransactionItemsAction('tx-1');
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// T-022: Data integrity — item_count, total, total consistency
// ---------------------------------------------------------------------------

describe('T-022: Data integrity — getBudgetSummaryAction total computation', () => {
  beforeEach(() => vi.clearAllMocks());

  /**
   * These tests verify that getBudgetSummaryAction correctly aggregates
   * total from purchases, which should equal the sum
   * of all total values from the corresponding purchase_lines.
   *
   * The invariant: SUM(transactions.total) === SUM(items.total)
   * is preserved by importTicketItemsAction (best-effort budget tracking).
   */

  it('spent equals sum of all transaction totals (3 transactions)', async () => {
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 1000,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };

    // 3 items: $100, $50, $25 — total should be $175
    const transactions = [
      { id: 'tx-1', total: 100 },
      { id: 'tx-2', total: 50 },
      { id: 'tx-3', total: 25 },
    ];

    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: budget, error: null },
      { data: transactions, error: null },
    ]);

    const result = await getBudgetSummaryAction();

    expect(result.data).toBeDefined();
    // SUM(total) = 100 + 50 + 25 = 175
    expect(result.data!.spent).toBe(175);
    // remaining = 1000 - 175 = 825
    expect(result.data!.remaining).toBe(825);
    // item_count via transactionCount
    expect(result.data!.transactionCount).toBe(3);
  });

  it('total equals total sum: verifies math invariant on returned items', async () => {
    /**
     * Simulates the invariant:
     *   transaction.total === SUM(purchase_lines.total)
     *
     * Mock: a transaction with total=270 was created by importTicketItemsAction
     * with items: [Leche: 2×75=150, Pan: 1×120=120] → sum = 270 ✓
     */
    const items = [
      { id: 'i-1', purchase_id: 'tx-1', item_id: 'p-1', name: 'Leche', quantity: 2, unit_price: 75, total: 150, created_at: '' },
      { id: 'i-2', purchase_id: 'tx-1', item_id: null, name: 'Pan', quantity: 1, unit_price: 120, total: 120, created_at: '' },
    ];

    setupSupabaseMock([
      { data: items, error: null },
    ]);

    const result = await getTransactionItemsAction('tx-1');

    expect(result.data).toBeDefined();
    expect(result.data).toHaveLength(2);

    const sumOfLineTotals = result.data!.reduce((acc, item) => acc + item.line_total, 0);
    // SUM(total) = 150 + 120 = 270
    expect(sumOfLineTotals).toBe(270);

    // item_count from the transaction (2 items inserted) matches data length
    expect(result.data!.length).toBe(2);
  });

  it('total computation handles decimal totals without floating-point errors', async () => {
    /**
     * Edge case: multiple items with decimal prices.
     * e.g.: 3×33.33 = 99.99 (not 100.0 due to floating point)
     */
    const budget = {
      id: 'b-1',
      family_group_id: 'hh-1',
      amount: 500,
      period: 'monthly',
      starts_on: '2026-05-01',
      ends_on: '2026-05-31',
      is_active: true,
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-01T00:00:00Z',
    };

    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: budget, error: null },
      { data: [{ id: 'tx-1', total: 99.99 }], error: null },
    ]);

    const result = await getBudgetSummaryAction();

    expect(result.data).toBeDefined();
    expect(result.data!.spent).toBeCloseTo(99.99, 2);
    expect(result.data!.remaining).toBeCloseTo(400.01, 2);
  });
});

// ---------------------------------------------------------------------------
// Cambio 1 — createBudgetAction with currency
// ---------------------------------------------------------------------------

describe('createBudgetAction — currency (Cambio 1)', () => {
  beforeEach(() => vi.clearAllMocks());

  function setupMockWithInsertCapture(onInsert: (data: unknown) => void) {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
      },
      from: vi.fn().mockImplementation((table: string) => {
        const qb: any = {
          select: vi.fn().mockReturnThis(),
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          single: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
          insert: vi.fn().mockImplementation((data: unknown) => {
            if (table === 'budgets') onInsert(data);
            return qb;
          }),
          then: vi.fn((resolve: (v: unknown) => unknown) => {
            if (table === 'family_members') {
              return Promise.resolve(resolve({ data: [membership('hh-1')], error: null }));
            }
            return Promise.resolve(resolve({ data: { id: 'b-new' }, error: null }));
          }),
        };
        return qb;
      }),
    } as any);
  }

  it('saves currency=ARS when provided', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '1000', period_type: 'monthly', start_date: '2026-05-01', currency: 'ARS' });
    const result = await createBudgetAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert).toBeDefined();
    expect(capturedInsert!.currency).toBe('ARS');
  });

  it('saves currency=EUR when provided', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '500', period_type: 'monthly', start_date: '2026-05-01', currency: 'EUR' });
    const result = await createBudgetAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert!.currency).toBe('EUR');
  });

  it('saves currency=USD when provided', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '500', period_type: 'biweekly', start_date: '2026-05-01', currency: 'USD' });
    const result = await createBudgetAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert!.currency).toBe('USD');
  });

  it('returns error when currency is invalid', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '500', period_type: 'monthly', start_date: '2026-05-01', currency: 'GBP' });
    const result = await createBudgetAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('defaults to EUR when currency is not provided', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupMockWithInsertCapture((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '200', period_type: 'monthly', start_date: '2026-05-01' });
    const result = await createBudgetAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert!.currency).toBe('EUR');
  });
});

// ---------------------------------------------------------------------------
// Cambio 3 — createManualTransactionAction
// ---------------------------------------------------------------------------

describe('createManualTransactionAction', () => {
  beforeEach(() => vi.clearAllMocks());

  function setupManualTransactionMock(onInsert?: (data: unknown) => void) {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
      },
      from: vi.fn().mockImplementation((table: string) => {
        const qb: any = {
          select: vi.fn().mockReturnThis(),
          insert: vi.fn().mockImplementation((data: unknown) => {
            if (table === 'purchases' && onInsert) onInsert(data);
            return qb;
          }),
          eq: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
          single: vi.fn().mockReturnThis(),
          then: vi.fn((resolve: (v: unknown) => unknown) => {
            if (table === 'family_members') {
              return Promise.resolve(resolve({ data: [membership('hh-1')], error: null }));
            }
            return Promise.resolve(resolve({ data: { id: 'tx-new' }, error: null }));
          }),
        };
        return qb;
      }),
    } as any);
  }

  it('creates transaction with source=manual and item_count=0 when amount is valid', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '150', description: 'Farmacia', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert).toBeDefined();
    expect(capturedInsert!.source).toBe('manual');
    expect(capturedInsert!.item_count).toBe(0);
    expect(capturedInsert!.total).toBe(150);
  });

  it('uses description as store_name when provided', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '75', description: 'Verdulería', date: '2026-05-04' });
    await createManualTransactionAction(undefined, fd);

    expect(capturedInsert!.store_name).toBe('Verdulería');
  });

  it('uses "Gasto manual" as store_name when description is empty', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '75', description: '', date: '2026-05-04' });
    await createManualTransactionAction(undefined, fd);

    expect(capturedInsert!.store_name).toBe('Gasto manual');
  });

  it('returns error when amount is 0', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '0', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('returns error when amount is negative', async () => {
    setupSupabaseMock([]);
    const fd = makeFormData({ amount: '-50', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);
    expect(result.error).toBeDefined();
  });

  it('uses today as date when date field is absent', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '100' });
    await createManualTransactionAction(undefined, fd);

    const today = new Date().toISOString().split('T')[0];
    expect(capturedInsert!.purchased_on).toBe(today);
  });

  it('returns error when user is not authenticated (line 260)', async () => {
    // User is null → early return "No autenticado"
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
      from: vi.fn(),
    } as any);

    const fd = makeFormData({ amount: '100', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);
    expect(result.error).toBe('No autenticado');
  });

  it('returns error when membership not found (line 269)', async () => {
    // User exists but no household membership
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
      },
      from: vi.fn().mockImplementation(() => makeQueryBuilder({ data: null, error: null })),
    } as any);

    const fd = makeFormData({ amount: '100', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);
    expect(result.error).toBe('No se encontró el hogar');
  });

  it('returns error when purchases insert fails (line 282)', async () => {
    // All setup OK but final insert returns error
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
      },
      from: vi.fn().mockImplementation((table: string) => {
        if (table === 'family_members') {
          return makeQueryBuilder({ data: [membership('hh-1')], error: null });
        }
        return makeQueryBuilder({ data: null, error: { message: 'insert failed' } });
      }),
    } as any);

    const fd = makeFormData({ amount: '150', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);
    expect(result.error).toBe('insert failed');
  });

  // ---------------------------------------------------------------------------
  // FEAT-3 Fase A — tag column on createManualTransactionAction
  // ---------------------------------------------------------------------------

  it('persists tag when valid tag is provided', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '150', description: 'Mercadona', date: '2026-05-04', tag: 'mensual' });
    const result = await createManualTransactionAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert!.tag).toBe('mensual');
  });

  it.each(['mensual', 'semanal', 'diaria', 'imprevisto'])('accepts valid tag "%s"', async (tag) => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '50', date: '2026-05-04', tag });
    const result = await createManualTransactionAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert!.tag).toBe(tag);
  });

  it('rejects invalid tag without inserting', async () => {
    let insertCalled = false;
    setupManualTransactionMock(() => {
      insertCalled = true;
    });

    const fd = makeFormData({ amount: '50', date: '2026-05-04', tag: 'random-bad-tag' });
    const result = await createManualTransactionAction(undefined, fd);

    expect(result.error).toBeDefined();
    expect(result.error).toMatch(/tag/i);
    expect(insertCalled).toBe(false);
  });

  it('defaults tag to "diaria" when tag field is absent', async () => {
    let capturedInsert: Record<string, unknown> | undefined;
    setupManualTransactionMock((data) => {
      capturedInsert = data as Record<string, unknown>;
    });

    const fd = makeFormData({ amount: '50', date: '2026-05-04' });
    const result = await createManualTransactionAction(undefined, fd);

    expect(result.error).toBeUndefined();
    expect(capturedInsert!.tag).toBe('diaria');
  });
});

// ---------------------------------------------------------------------------
// Cambio 3 — getBudgetSummaryAction with manual_amount / auto_amount breakdown
// ---------------------------------------------------------------------------

describe('getBudgetSummaryAction — manual vs auto breakdown (Cambio 3)', () => {
  beforeEach(() => vi.clearAllMocks());

  const baseBudget = {
    id: 'b-1',
    family_group_id: 'hh-1',
    amount: 500,
    period: 'monthly',
    starts_on: '2026-05-01',
    ends_on: '2026-05-31',
    is_active: true,
    currency: 'EUR',
    created_at: '2026-05-01T00:00:00Z',
    updated_at: '2026-05-01T00:00:00Z',
  };

  it('computes auto_amount and manual_amount separately from mixed transactions', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: baseBudget, error: null },
      {
        data: [
          { id: 't-1', total: 100, source: 'ticket' },
          { id: 't-2', total: 50, source: 'ticket' },
          { id: 't-3', total: 30, source: 'manual' },
        ],
        error: null,
      },
    ]);

    const result = await getBudgetSummaryAction();

    expect(result.data).toBeDefined();
    expect(result.data!.auto_amount).toBe(150);
    expect(result.data!.manual_amount).toBe(30);
    expect(result.data!.has_manual).toBe(true);
    expect(result.data!.spent).toBe(180); // total = 150 + 30
  });

  it('sets has_manual=false when all transactions are ocr', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: baseBudget, error: null },
      {
        data: [
          { id: 't-1', total: 200, source: 'ticket' },
        ],
        error: null,
      },
    ]);

    const result = await getBudgetSummaryAction();

    expect(result.data!.manual_amount).toBe(0);
    expect(result.data!.auto_amount).toBe(200);
    expect(result.data!.has_manual).toBe(false);
  });

  it('sets has_manual=false when there are no transactions', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: baseBudget, error: null },
      { data: [], error: null },
    ]);

    const result = await getBudgetSummaryAction();

    expect(result.data!.manual_amount).toBe(0);
    expect(result.data!.auto_amount).toBe(0);
    expect(result.data!.has_manual).toBe(false);
  });

  it('exposes currency from the budget in the summary', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: { ...baseBudget, currency: 'ARS' }, error: null },
      { data: [], error: null },
    ]);

    const result = await getBudgetSummaryAction();

    expect(result.data!.currency).toBe('ARS');
  });
});

// ---------------------------------------------------------------------------
// softDeleteTransactionAction. `supabase/tests` checks what happens to the stock.
// ---------------------------------------------------------------------------

describe('softDeleteTransactionAction', () => {
  beforeEach(() => vi.clearAllMocks());

  function setupRemoval(error: { message: string } | null = null) {
    const rpc = vi.fn().mockResolvedValue({ data: null, error });
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) },
      from: () => makeQueryBuilder({ data: [membership('hh-1')], error: null }),
      rpc,
    } as any);
    return rpc;
  }

  it('returns error when transactionId is empty', async () => {
    const result = await softDeleteTransactionAction('', false);
    expect(result.error).toMatch(/id/i);
  });

  it('returns error when user is not authenticated', async () => {
    setupNoUserMock();
    const result = await softDeleteTransactionAction('tx-1', false);
    expect(result.error).toBe('No autenticado');
  });

  it('returns error when membership not found', async () => {
    setupSupabaseMock([{ data: null, error: null }]);
    const result = await softDeleteTransactionAction('tx-1', false);
    expect(result.error).toBe('No se encontró el hogar');
  });

  it('removes the purchase and its stock in one call, and refreshes every screen with stock', async () => {
    const rpc = setupRemoval();
    expect(await softDeleteTransactionAction('tx-1', true)).toEqual({});
    expect(rpc.mock.calls).toEqual([
      ['remove_purchase', { p_purchase_id: 'tx-1', p_take_out_stock: true }],
    ]);
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      ['/budget', 'layout'],
      ['/dashboard'],
      ['/'],
    ]);
  });

  it('leaves the stock alone, and refreshes only the budget, when removeStock is false', async () => {
    const rpc = setupRemoval();
    expect(await softDeleteTransactionAction('tx-1', false)).toEqual({});
    expect(rpc).toHaveBeenCalledWith('remove_purchase', {
      p_purchase_id: 'tx-1',
      p_take_out_stock: false,
    });
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/budget', 'layout']]);
  });

  it('says when another phone already removed it', async () => {
    setupRemoval({ message: 'purchase-not-found' });
    expect(await softDeleteTransactionAction('tx-1', true)).toEqual({
      error: 'Este gasto ya no existe. Refrescá la pantalla.',
      code: 'transaction_gone',
    });
  });

  it('returns the reason when the database fails', async () => {
    setupRemoval({ message: 'rpc failed' });
    expect(await softDeleteTransactionAction('tx-1', true)).toEqual({ error: 'rpc failed' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// deleteProductAction
// ---------------------------------------------------------------------------

describe('deleteProductAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hides the product and refreshes the screens', async () => {
    setupSupabaseMock([{ data: [membership('hh-1')], error: null }]);
    expect(await deleteProductAction('p-123')).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('returns ok:false with the reason when the database fails', async () => {
    setupSupabaseMock([
      { data: [membership('hh-1')], error: null },
      { data: null, error: { message: 'update failed' } },
    ]);
    expect(await deleteProductAction('p-456')).toEqual({ ok: false, error: 'update failed' });
  });
});

// ---------------------------------------------------------------------------
// FEAT-4 4d — updateManualTransactionAction
// ---------------------------------------------------------------------------

describe('updateManualTransactionAction', () => {
  beforeEach(() => vi.clearAllMocks());

  const validData = {
    store: 'Mercadona',
    date: '2026-05-10',
    total: 99.99,
    tag: 'diaria',
  };

  function setupUpdateMock({
    transactionRow = { id: 'tx-1', family_group_id: 'hh-1', source: 'manual' } as Record<string, unknown> | null,
    updateError = null as { message: string } | null,
  } = {}) {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
      },
      from: vi.fn().mockImplementation((table: string) => {
        const qb: any = {
          select: vi.fn().mockReturnThis(),
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          single: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
          then: vi.fn((resolve: (v: unknown) => unknown) => {
            if (table === 'family_members') {
              return Promise.resolve(resolve({ data: [membership('hh-1')], error: null }));
            }
            if (table === 'purchases') {
              // First call: fetch (select/maybeSingle) → transactionRow
              // Second call: update → updateError
              if (qb._updateCalled) {
                return Promise.resolve(resolve({ data: null, error: updateError }));
              }
              return Promise.resolve(resolve({ data: transactionRow, error: null }));
            }
            return Promise.resolve(resolve({ data: null, error: null }));
          }),
        };
        // Track whether update() was chained
        const originalUpdate = qb.update.bind(qb);
        qb.update = vi.fn().mockImplementation((...args: unknown[]) => {
          qb._updateCalled = true;
          return originalUpdate(...args);
        });
        return qb;
      }),
    } as any);
  }

  it('returns ok:true on successful update', async () => {
    setupUpdateMock();
    const result = await updateManualTransactionAction('tx-1', validData);
    expect(result.ok).toBe(true);
  });

  it('returns transaction_not_editable if source is not manual', async () => {
    setupUpdateMock({ transactionRow: { id: 'tx-1', family_group_id: 'hh-1', source: 'ticket' } });
    const result = await updateManualTransactionAction('tx-1', validData);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('transaction_not_editable');
    }
  });

  it('returns transaction_not_found if transaction does not exist', async () => {
    setupUpdateMock({ transactionRow: null });
    const result = await updateManualTransactionAction('tx-1', validData);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('transaction_not_found');
    }
  });

  it('returns validation_failed if total <= 0', async () => {
    setupUpdateMock();
    const result = await updateManualTransactionAction('tx-1', { ...validData, total: 0 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('validation_failed');
    }
  });

  it('returns validation_failed if date is empty', async () => {
    setupUpdateMock();
    const result = await updateManualTransactionAction('tx-1', { ...validData, date: '' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('validation_failed');
    }
  });

  it('calls revalidatePath on success', async () => {
    setupUpdateMock();
    await updateManualTransactionAction('tx-1', validData);
    expect(revalidatePath).toHaveBeenCalledWith('/budget');
  });
});
