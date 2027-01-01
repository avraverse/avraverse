import type { Metadata } from 'next';
import Link from 'next/link';
import { getBudgetSummaryAction } from '../actions';
import BudgetForm from '../_components/BudgetForm';
import { getTranslate } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Configurar presupuesto')} | Avra Pantry` };
}

export default async function BudgetSettingsPage() {
  const t = await getTranslate();
  const { data: summary } = await getBudgetSummaryAction();
  const activeBudget = summary?.budget;

  return (
    <main className="pb-8">
      <div className="mb-6">
        <div className="mb-1 flex items-center gap-2 text-xs text-gray-400">
          <Link href="/money#supermercado" className="hover:underline">
            {t('Presupuesto')}
          </Link>
          <span>/</span>
          <span>{t('Configurar')}</span>
        </div>
        <h2 className="text-2xl font-extrabold text-gray-800">
          {activeBudget ? t('Editar presupuesto') : t('Crear presupuesto')}
        </h2>
        <p className="text-sm text-gray-500">
          {activeBudget
            ? t('Actualizá el monto o período de tu presupuesto activo.')
            : t('Configurá tu presupuesto mensual para seguir tus gastos de supermercado.')}
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <BudgetForm initialBudget={activeBudget} />
      </div>
    </main>
  );
}
