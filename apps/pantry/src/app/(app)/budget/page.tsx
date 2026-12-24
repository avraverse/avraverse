import type { Metadata } from 'next';
import Link from 'next/link';
import { getBudgetSummaryAction } from './actions';
import BudgetWidget from '../_components/BudgetWidget';
import BudgetClientWrapper from './_components/BudgetClientWrapper';
import StatCard from '@/components/StatCard';
import { formatAmount } from '@/lib/currency';
import type { ShoppingTransactionTag } from '@/lib/types';
import { averageByTag } from '@avraverse/pantry';
import type { MessageKey } from '@/i18n';
import { getTranslate } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Presupuesto')} | Family Pantry` };
}

const TAG_LABELS: Record<ShoppingTransactionTag, MessageKey> = {
  mensual: 'Mensual',
  semanal: 'Semanal',
  diaria: 'Diaria',
  imprevisto: 'Imprevisto',
};

export default async function BudgetPage() {
  const t = await getTranslate();
  const { data: summary } = await getBudgetSummaryAction();

  if (!summary) {
    return (
      <main className="pb-8">
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold text-gray-800">{t('Presupuesto')}</h2>
          <p className="text-sm text-gray-500">{t('Seguí tus gastos de supermercado')}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <p className="mb-4 text-gray-500">{t('No tenés ningún presupuesto activo.')}</p>
          <Link
            href="/budget/settings"
            className="inline-block rounded-lg bg-[var(--color-brand)] px-6 py-2 text-sm font-semibold text-white"
          >
            {t('Crear presupuesto')}
          </Link>
        </div>
      </main>
    );
  }

  const transactions = summary.transactions;

  const avgTicket =
    transactions.length > 0
      ? transactions.reduce((acc, t) => acc + Number(t.total_amount), 0) / transactions.length
      : 0;

  const maxTransaction = transactions.reduce(
    (max, t) => (Number(t.total_amount) > Number(max?.total_amount ?? 0) ? t : max),
    transactions[0],
  );

  const totalItems = transactions.reduce((acc, t) => acc + t.item_count, 0);

  const tagAverages = averageByTag(
    transactions.map(({ tag, total_amount }) => ({ tag, total: total_amount })),
  );
  const showAggregatedAverage = tagAverages.length === 0;

  return (
    <main className="pb-8">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-800">{t('Presupuesto')}</h2>
          <p className="text-sm text-gray-500">{t('Período activo')}</p>
        </div>
        <Link
          href="/budget/settings"
          className="rounded-lg border border-[var(--color-brand)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand)]"
        >
          {t('Editar presupuesto')}
        </Link>
      </div>

      {/* Budget Summary Widget */}
      <div className="mb-4">
        <BudgetWidget summary={summary} showDetailButton={false} />
      </div>

      {/* Stats row — header */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
          <p className="text-lg font-bold text-gray-800">{transactions.length}</p>
          <p className="text-xs text-gray-500">{t('Compras')}</p>
        </div>
        {showAggregatedAverage && (
          <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
            <p className="text-lg font-bold text-gray-800">
              {formatAmount(Math.round(avgTicket), summary.currency)}
            </p>
            <p className="text-xs text-gray-500">{t('Ticket promedio')}</p>
          </div>
        )}
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
          <p className="text-lg font-bold text-gray-800">
            {formatAmount(Number(maxTransaction?.total_amount ?? 0), summary.currency)}
          </p>
          <p className="text-xs text-gray-500">{t('Compra más cara')}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
          <p className="text-lg font-bold text-gray-800">{totalItems}</p>
          <p className="text-xs text-gray-500">{t('Items totales')}</p>
        </div>
      </div>

      {/* Per-tag averages */}
      {tagAverages.length > 0 && (
        <section className="mb-4">
          <h3 className="mb-2 text-sm font-semibold text-gray-600">{t('Por tipo de compra')}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tagAverages.map((row) => (
              <StatCard
                key={row.tag}
                label={t(row.count === 1 ? '{tag} · {count} ticket' : '{tag} · {count} tickets', {
                  tag: t(TAG_LABELS[row.tag]),
                  count: row.count,
                })}
                value={formatAmount(row.average, summary.currency)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Transaction List + FAB + Edit Modal — client wrapper owns interactive state */}
      <BudgetClientWrapper transactions={transactions} currency={summary.currency} />
    </main>
  );
}
