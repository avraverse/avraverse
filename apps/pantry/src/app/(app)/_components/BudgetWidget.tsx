'use client';

import Link from 'next/link';
import type { BudgetSummary } from '@/lib/types';
import { formatAmount } from '@/lib/currency';
import { useCurrency } from '@/lib/useCurrency';
import { dateLocales } from '@/i18n';
import { useLocale, useTranslate } from '@/i18n/client';

interface BudgetWidgetProps {
  summary: BudgetSummary | null;
  showDetailButton?: boolean;
}

function getBarColor(percentage: number): string {
  if (percentage >= 90) return 'bg-red-500';
  if (percentage >= 70) return 'bg-yellow-500';
  return 'bg-green-500';
}

export default function BudgetWidget({ summary, showDetailButton = true }: BudgetWidgetProps) {
  const t = useTranslate();
  const locale = useLocale();
  const settingCurrency = useCurrency();

  if (!summary) {
    return (
      <div className="rounded-xl border border-[var(--color-brand)]/20 bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold text-gray-700">{t('Configurá tu presupuesto mensual')}</p>
        <p className="mt-1 text-xs text-gray-500">{t('Empezá a trackear tus gastos de supermercado')}</p>
        <Link
          href="/budget/settings"
          className="mt-3 inline-block rounded-lg bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white"
        >
          {t('Crear presupuesto')}
        </Link>
      </div>
    );
  }

  const { spent, budget, percentage, remaining, manual_amount, auto_amount, has_manual } = summary;
  const currency = settingCurrency;
  const clampedPercentage = Math.min(100, percentage);
  const barColor = getBarColor(clampedPercentage);

  const monthName = new Date(budget.start_date + 'T12:00:00').toLocaleString(dateLocales[locale], {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="rounded-xl border border-[var(--color-brand)]/20 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 capitalize">
          {t('Presupuesto {month}', { month: monthName })}
        </h3>
        <span className="text-xs font-medium text-gray-500">{clampedPercentage}%</span>
      </div>

      {/* Progress bar */}
      <div className="mb-3 h-3 w-full overflow-hidden rounded-full bg-gray-200">
        <div
          data-testid="budget-bar"
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clampedPercentage}%` }}
          aria-valuenow={clampedPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
          role="progressbar"
          aria-label={t('{percentage}% del presupuesto gastado', { percentage: clampedPercentage })}
        />
      </div>

      <p className="mb-1 text-xs text-gray-500">
        {t('Del {start} al {end}', {
          start: new Date(budget.start_date + 'T12:00:00').toLocaleDateString(dateLocales[locale], { day: 'numeric', month: 'short' }),
          end: new Date(budget.end_date + 'T12:00:00').toLocaleDateString(dateLocales[locale], { day: 'numeric', month: 'short' }),
        })}
        {' · '}
        {t('En tickets {tickets} · A mano {manual}', {
          tickets: formatAmount(auto_amount, currency),
          manual: formatAmount(manual_amount, currency),
        })}
      </p>
      <p className="mb-2 text-xs text-gray-400">{t('Se actualiza solo con cada compra e importación.')}</p>

      {/* Manual badge */}
      {has_manual && (
        <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
          {t('⚠ Incluye {amount} ingresado manualmente', { amount: formatAmount(manual_amount, currency) })}
        </p>
      )}

      <div className="flex items-center justify-between text-sm">
        <div>
          <p className="font-medium text-gray-800">
            {t('Gastaste {spent} de {total}', {
              spent: formatAmount(spent, currency),
              total: formatAmount(Number(budget.amount), currency),
            })}
          </p>
          <p className="text-xs text-gray-500">{t('Te quedan {amount}', { amount: formatAmount(remaining, currency) })}</p>
        </div>
        {showDetailButton && (
          <Link
            href="/money"
            className="text-xs font-semibold text-[var(--color-brand)] hover:underline"
          >
            {t('Ver detalle')}
          </Link>
        )}
      </div>
    </div>
  );
}
