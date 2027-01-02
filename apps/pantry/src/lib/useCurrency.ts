'use client';
import { useEffect, useState } from 'react';
import type { BudgetCurrency } from './types';
export const currencyStorageKey='avraverse.currency';
export const currencyEvent='avraverse-currency';
export function readCurrency():BudgetCurrency{try{const v=window.localStorage.getItem(currencyStorageKey);return ['EUR','USD','GBP','ARS','MXN','BRL','CHF','JPY','KRW'].includes(v??'')?(v as BudgetCurrency):'EUR';}catch{return 'EUR';}}
export function useCurrency():BudgetCurrency{const[c,setC]=useState<BudgetCurrency>('EUR');useEffect(()=>{const sync=()=>setC(readCurrency());sync();window.addEventListener(currencyEvent,sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener(currencyEvent,sync);window.removeEventListener('storage',sync);};},[]);return c;}
