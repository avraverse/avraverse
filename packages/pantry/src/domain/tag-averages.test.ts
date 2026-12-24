import { describe, it, expect } from 'vitest';
import type { Purchase } from './purchase';
import { averageByTag } from './tag-averages';

function purchase(partial: Partial<Purchase>): Purchase {
  return {
    id: 'purchase',
    storeName: null,
    total: 0,
    itemCount: 0,
    date: '2026-05-04',
    source: 'manual',
    tag: null,
    ...partial,
  };
}

describe('averageByTag', () => {
  it('returns empty array when no transactions', () => {
    expect(averageByTag([])).toEqual([]);
  });

  it('returns empty array when all transactions have null tag', () => {
    const transactions = [
      purchase({ id: '1', total: 100, tag: null }),
      purchase({ id: '2', total: 50, tag: null }),
    ];
    expect(averageByTag(transactions)).toEqual([]);
  });

  it('groups one tag with one transaction', () => {
    const transactions = [purchase({ id: '1', total: 200, tag: 'mensual' })];
    expect(averageByTag(transactions)).toEqual([
      { tag: 'mensual', average: 200, count: 1 },
    ]);
  });

  it('computes average for multiple transactions of the same tag', () => {
    const transactions = [
      purchase({ id: '1', total: 100, tag: 'diaria' }),
      purchase({ id: '2', total: 20, tag: 'diaria' }),
      purchase({ id: '3', total: 30, tag: 'diaria' }),
    ];
    // (100 + 20 + 30) / 3 = 50
    expect(averageByTag(transactions)).toEqual([
      { tag: 'diaria', average: 50, count: 3 },
    ]);
  });

  it('returns one entry per tag with separate averages', () => {
    const transactions = [
      purchase({ id: '1', total: 300, tag: 'mensual' }),
      purchase({ id: '2', total: 100, tag: 'semanal' }),
      purchase({ id: '3', total: 50, tag: 'semanal' }),
      purchase({ id: '4', total: 15, tag: 'diaria' }),
    ];

    const result = averageByTag(transactions);
    const byTag = Object.fromEntries(result.map((r) => [r.tag, r]));

    expect(byTag.mensual).toEqual({ tag: 'mensual', average: 300, count: 1 });
    expect(byTag.semanal).toEqual({ tag: 'semanal', average: 75, count: 2 });
    expect(byTag.diaria).toEqual({ tag: 'diaria', average: 15, count: 1 });
    expect(byTag.imprevisto).toBeUndefined();
  });

  it('ignores transactions with null tag while computing averages for tagged ones', () => {
    const transactions = [
      purchase({ id: '1', total: 9999, tag: null }), // ignored
      purchase({ id: '2', total: 100, tag: 'mensual' }),
      purchase({ id: '3', total: 200, tag: 'mensual' }),
    ];
    expect(averageByTag(transactions)).toEqual([
      { tag: 'mensual', average: 150, count: 2 },
    ]);
  });

  it('returns tags in canonical order: mensual, semanal, diaria, imprevisto', () => {
    const transactions = [
      purchase({ id: '1', total: 5, tag: 'imprevisto' }),
      purchase({ id: '2', total: 5, tag: 'diaria' }),
      purchase({ id: '3', total: 5, tag: 'semanal' }),
      purchase({ id: '4', total: 5, tag: 'mensual' }),
    ];
    const tags = averageByTag(transactions).map((r) => r.tag);
    expect(tags).toEqual(['mensual', 'semanal', 'diaria', 'imprevisto']);
  });
});
