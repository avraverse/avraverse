import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('@/i18n/client',()=>({useTranslate:()=>(t:string)=>t}));
vi.mock('./actions',()=>({saveMoneyAction:vi.fn(),closeMonthAction:vi.fn(),reopenMonthAction:vi.fn()}));
import { parseAmount, sanitizeAmount } from './MoneyEditor';
describe('amount typing',()=>{
 it('empty stays empty, comma and dot decimals parse',()=>{
  expect(sanitizeAmount('')).toBe('');
  expect(sanitizeAmount('120,50')).toBe('120,50');
  expect(parseAmount('120,50')).toBe(120.5);
  expect(parseAmount('120.50')).toBe(120.5);
  expect(sanitizeAmount('1.2,3')).toBe('1.23');
 });
});
