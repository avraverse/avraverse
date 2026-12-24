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

  it('calculates based on consumption history', () => {
    const logs: Consumption[] = [
      { itemId: 'p1', quantity: 10, date: '2024-05-01T12:00:00Z' },
      { itemId: 'p1', quantity: 10, date: '2024-05-06T12:00:00Z' },
    ];
    
    // p1: 
    // Earliest log: May 1st
    // Now: May 10th
    // Days: 9 (ceil(diff / 24h)) -> Wait, the logic used diffTime / (1000*60*60*24)
    // May 10th 12:00 - May 1st 12:00 = 9.0 days. Ceil = 9.
    // Total consumed: 20
    // Avg diario: 20 / 9 = 2.22
    // Qty to buy: ceil(2.22 * 30) - 2 = 67 - 2 = 65.
    
    const items = suggestShoppingList(mockProducts, logs, mockNow);
    const p1 = items.find(i => i.item.id === 'p1');
    expect(p1?.quantity).toBe(65);
  });

  it('handles min 1 day for consumption history', () => {
    const logs: Consumption[] = [
      { itemId: 'p1', quantity: 5, date: '2024-05-10T11:00:00Z' },
    ];
    
    // p1: 
    // Earliest log: May 10th 11:00
    // Now: May 10th 12:00
    // Diff: 1h. Days: ceil(1/24) = 1.
    // Total: 5. Avg: 5/1 = 5.
    // Qty to buy: ceil(5 * 30) - 2 = 150 - 2 = 148.
    
    const items = suggestShoppingList(mockProducts, logs, mockNow);
    const p1 = items.find(i => i.item.id === 'p1');
    expect(p1?.quantity).toBe(148);
  });
});
