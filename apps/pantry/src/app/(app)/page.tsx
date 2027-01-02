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

  const { supabase, familyGroupId, membership, ports } = await openFamilyPantry();
  const isHelper = membership.role === 'helper';
  const [items, { data: budgetSummary }] = await Promise.all([
    ports.items.list(familyGroupId),
    isHelper ? { data: undefined } : getBudgetSummaryAction(),
  ]);

  // Presupuesto on the product list comes from the supermarket row in Dinero de casa.
  let summary = budgetSummary ?? null;
  if (!isHelper) { try {
    const month = new Date().toISOString().slice(0,7)+'-01';
    const { data } = await supabase.from('household_money_entries').select('category,plan_cents,paid_cents').eq('family_group_id',familyGroupId).eq('month',month);
    const row = (data??[]).find((r:any)=>['supermarket','supermercado','supermercato','supermarche','supermarkt'].includes(String(r.category).split('--').pop()??''));
    if (row) { const plan=row.plan_cents/100, paid=row.paid_cents/100;
      const end=new Date(month+'T12:00:00Z'); end.setUTCMonth(end.getUTCMonth()+1); end.setUTCDate(0);
      // The supermarket row is the budget: its month and amounts, never the
      // old standalone budget period/amount mixed in.
      summary = { budget:{id:'supermarket',amount:plan,period_type:'monthly' as const,start_date:month,end_date:end.toISOString().slice(0,10),currency:'EUR' as const}, spent:paid, remaining:plan-paid, percentage:plan?Math.round(paid/plan*100):0, transactionCount:0, currency:'EUR' as const, manual_amount:0, auto_amount:paid, has_manual:false, transactions:[] };
    }
  } catch {} }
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
            <BudgetWidget summary={summary} />
          </div>
        )}
        <ProductFilters products={list} isHelper={isHelper} />
      </main>
      {!isHelper && <FabSpeedDial />}
    </>
  );
}
