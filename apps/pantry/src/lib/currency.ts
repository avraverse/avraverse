import type { BudgetCurrency } from './types'

export const CURRENCY_OPTIONS: readonly { code: BudgetCurrency; label: string; locale: string }[] = [
  { code: 'EUR', label: '€ EUR — Euro', locale: 'es-ES' },
  { code: 'USD', label: '$ USD — US dollar', locale: 'en-US' },
  { code: 'GBP', label: '£ GBP — British pound', locale: 'en-GB' },
  { code: 'ARS', label: '$ ARS — Peso argentino', locale: 'es-AR' },
  { code: 'MXN', label: '$ MXN — Peso mexicano', locale: 'es-MX' },
  { code: 'BRL', label: 'R$ BRL — Real brasileiro', locale: 'pt-BR' },
  { code: 'CHF', label: 'CHF — Schweizer Franken', locale: 'de-CH' },
  { code: 'JPY', label: '¥ JPY — Japanese yen', locale: 'ja-JP' },
  { code: 'KRW', label: '₩ KRW — Korean won', locale: 'ko-KR' },
];

export function formatAmount(amount: number, currency: BudgetCurrency): string {
  const option = CURRENCY_OPTIONS.find((o) => o.code === currency) ?? CURRENCY_OPTIONS[0];
  return new Intl.NumberFormat(option.locale, { style: 'currency', currency: option.code }).format(amount)
}
