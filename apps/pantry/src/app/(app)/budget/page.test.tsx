import { describe, it, expect, vi } from 'vitest';
vi.mock('next/navigation', () => ({ redirect: vi.fn((url:string)=>{ throw new Error('REDIRECT:'+url); }) }));
import BudgetPage from './page';
describe('BudgetPage unified', () => {
  it('redirects to the one money place', () => {
    expect(() => BudgetPage()).toThrow('REDIRECT:/money#supermercado');
  });
});
