import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import CurrencySelect from './CurrencySelect';
import { currencyStorageKey } from '@/lib/useCurrency';
vi.mock('@/i18n/client',()=>({useTranslate:()=>(t:string)=>t}));
describe('CurrencySelect',()=>{
 beforeEach(()=>window.localStorage.clear());
 it('defaults EUR and saves choice',()=>{
  render(<CurrencySelect/>);
  const s=screen.getByLabelText('Moneda') as HTMLSelectElement;
  expect(s.value).toBe('EUR');
  fireEvent.change(s,{target:{value:'USD'}});
  expect(window.localStorage.getItem(currencyStorageKey)).toBe('USD');
  expect(s.value).toBe('USD');
  expect([...s.options].map(o=>o.value)).toEqual(['EUR','USD','GBP','ARS','MXN','BRL','CHF','JPY','KRW']);
  fireEvent.change(s,{target:{value:'JPY'}});
  expect(window.localStorage.getItem(currencyStorageKey)).toBe('JPY');
 });
});
