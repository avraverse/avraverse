import { describe, it, expect } from 'vitest';
import type { Consumption } from './consumption';
import { PantryItem } from './pantry-item';
import { suggestShoppingList } from './shopping-list';

const item = (id: string, name: string, stock: number, minStock: number, price: number) =>
  new PantryItem({
    id,
    name,
    stock,
    minStock,
    price,
    category: 'despensa',
    brand: null,
    unit: 'uds',
    barcode: null,
    expiresAt: null,
    addedAt: '',
  });

describe('suggestShoppingList', () => {
  const mockNow = new Date('2024-05-10T12:00:00Z');

  const mockProducts = [
    item('p1', 'Milk', 2, 5, 1.5),
    item('p2', 'Bread', 1, 2, 1),
    item('p3', 'Coke', 10, 5, 2),
  ];

  const quantityOf = (id: string, logs: Consumption[]) =>
    suggestShoppingList(mockProducts, logs, mockNow).find(i => i.item.id === id)?.quantity;

  it('calculates based on the minimum stock if no history', () => {
    const items = suggestShoppingList(mockProducts, [], mockNow);
    
    // p1: current 2, min 5 -> to buy (5*2) - 2 = 8
    // p2: current 1, min 2 -> to buy (2*2) - 1 = 3
    // p3: current 10, min 5 -> to buy 0
    
    expect(items).toHaveLength(2);
    expect(items.find(i => i.item.id === 'p1')?.quantity).toBe(8);
    expect(items.find(i => i.item.id === 'p2')?.quantity).toBe(3);
    expect(items.find(i => i.item.id === 'p1')?.estimatedPrice).toBe(12);
  });

  it('buys for 30 days at the speed of the last weeks', () => {
    const logs: Consumption[] = [
      { itemId: 'p1', quantity: 10, date: '2024-04-20T12:00:00Z' },
      { itemId: 'p1', quantity: 10, date: '2024-05-06T12:00:00Z' },
    ];
    // 20 in 20 days is 30 in 30 days, and there are 2.
    expect(quantityOf('p1', logs)).toBe(28);
  });

  it('does not predict from the first two weeks of use', () => {
    // One use today would look like 30 a month.
    const oneUse = { quantity: 1, date: '2024-05-10T11:00:00Z' };
    expect(quantityOf('p3', [{ ...oneUse, itemId: 'p3' }])).toBeUndefined();
    // Until then, the minimum decides.
    expect(quantityOf('p1', [{ ...oneUse, itemId: 'p1' }])).toBe(8);
    const twoWeeks: Consumption[] = [{ itemId: 'p3', quantity: 7, date: '2024-04-26T12:00:00Z' }];
    expect(quantityOf('p3', twoWeeks)).toBe(5);
  });

  it('buys whole units when part of one is left', () => {
    const opened = [item('p4', 'Flour', 0.8, 1, 1)];
    expect(suggestShoppingList(opened, [], mockNow)[0]?.quantity).toBe(2);
  });
});
