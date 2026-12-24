import { describe, expect, it } from 'vitest';
import { categoriesFor } from './area-categories';

describe('categoriesFor', () => {
  it('gives adults every category, and helpers those of their areas', () => {
    expect(categoriesFor({ role: 'member', areas: [] })).toHaveLength(6);
    expect(categoriesFor({ role: 'helper', areas: ['cleaning'] })).toEqual(['limpieza']);
    expect(categoriesFor({ role: 'helper', areas: ['kitchen', 'cleaning'] })).toEqual([
      'despensa',
      'limpieza',
      'frescos',
    ]);
  });
});
