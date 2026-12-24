import { Suspense } from 'react';
import { openFamilyPantry } from '@/lib/pantry/session';
import { toProduct } from '@/lib/pantry/screen-data';
import DashboardStats from './_components/DashboardStats';
import ProductFilters from './_components/ProductFilters';
import FabSpeedDial from './_components/FabSpeedDial';
import { ImportSuccessToast } from './_components/ImportSuccessToast';
import BudgetWidget from './_components/BudgetWidget';
import { getBudgetSummaryAction } from './budget/actions';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ imported?: string }>;
}) {
  const { imported } = await searchParams;
  const importedCount = imported ? Number(imported) : 0;

  const { familyGroupId, membership, ports } = await openFamilyPantry();
  const isHelper = membership.role === 'helper';
  const [items, { data: budgetSummary }] = await Promise.all([
    ports.items.list(familyGroupId),
    isHelper ? { data: undefined } : getBudgetSummaryAction(),
  ]);

  const list = items.map(toProduct);

  const total = list.length;
  const lowStock = items.filter((item) => item.isLowStock).length;
  const categories = new Set(list.map((p) => p.category)).size;

  return (
    <>
      {importedCount > 0 && (
        <Suspense fallback={null}>
          <ImportSuccessToast count={importedCount} />
        </Suspense>
      )}
      <main className="pb-28">
        <DashboardStats total={total} lowStock={lowStock} categories={categories} />
        {!isHelper && (
          <div className="mt-4 mb-4">
            <BudgetWidget summary={budgetSummary ?? null} />
          </div>
        )}
        <ProductFilters products={list} isHelper={isHelper} />
      </main>
      {!isHelper && <FabSpeedDial />}
    </>
  );
}
