'use client';
import { useId } from 'react';
import { useTranslate } from '@/i18n/client';
import { currencyStorageKey, currencyEvent, useCurrency } from '@/lib/useCurrency';
import type { BudgetCurrency } from '@/lib/types';
import { CURRENCY_OPTIONS } from '@/lib/currency';
export default function CurrencySelect(){
 const id=useId(); const t=useTranslate(); const currency=useCurrency();
 function change(next:BudgetCurrency){try{window.localStorage.setItem(currencyStorageKey,next);}catch{} window.dispatchEvent(new Event(currencyEvent));}
 return <div className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-[var(--color-brand)]">
  <label htmlFor={id}>{t('Moneda')}</label>
  <select id={id} value={currency} onChange={e=>change(e.target.value as BudgetCurrency)} className="min-h-[44px] flex-1 rounded-lg border border-[var(--color-brand)] bg-white px-2 py-1.5">
   {CURRENCY_OPTIONS.map(o=><option key={o.code} value={o.code}>{o.label}</option>)}
  </select></div>;
}
