import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('@/i18n/client',()=>({useTranslate:()=>(t:string)=>t}));
vi.mock('./actions',()=>({saveMoneyAction:vi.fn(),closeMonthAction:vi.fn(),reopenMonthAction:vi.fn()}));
import { parseAmount, sanitizeAmount, dedupeSampleTwins } from './MoneyEditor';
describe('amount typing',()=>{
 it('empty stays empty, comma and dot decimals parse',()=>{
  expect(sanitizeAmount('')).toBe('');
  expect(sanitizeAmount('120,50')).toBe('120,50');
  expect(parseAmount('120,50')).toBe(120.5);
  expect(parseAmount('120.50')).toBe(120.5);
  expect(sanitizeAmount('1.2,3')).toBe('1.23');
 });
});
describe('sample twins',()=>{
 it('drops English sample rows duplicated by localized rows',()=>{
  const rows=[{kind:'expense',section:'mandatory',category:'alquiler',plan:1300,paid:1300},{kind:'expense',section:'mandatory',category:'supermarket',plan:485,paid:62.98},{kind:'expense',section:'mandatory',category:'rent',plan:1000,paid:1000},{kind:'expense',section:'mandatory',category:'supermercado',plan:485,paid:62.98}];
  expect(dedupeSampleTwins(rows).map(r=>r.category)).toEqual(['alquiler','supermercado']);
 });
});
