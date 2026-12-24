import { getPantryStats } from '@avraverse/pantry';
import { openFamilyPantry } from '@/lib/pantry/session';
import { categoryLabel } from '@/lib/types';
import StatsCharts from './_components/StatsCharts';
import { PageHeader } from '@/app/(app)/_components/PageHeader';
import StatCard from '@/components/StatCard';
import { getTranslate } from '@/i18n/server';

export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const stats = await getPantryStats(ports, familyGroupId, new Date());

  const byCategory = stats.byCategory.map(({ category, total }) => ({
    category: t(categoryLabel(category)),
    total,
  }));

  return (
    <main className="mx-auto max-w-[480px] px-5 py-8">
      <PageHeader
        breadcrumbs={[{ label: 'Family Pantry', href: '/' }]}
        title={t('Estadísticas')}
      />

      {/* Summary cards */}
      <div className="mb-8 grid grid-cols-3 gap-3">
        <StatCard label={t('Total productos')} value={stats.itemCount} />
        <StatCard label={t('Stock bajo')} value={stats.lowStockCount} emphasis="orange" />
        <StatCard label={t('Consumos este mes')} value={stats.consumptionsThisMonth} />
      </div>

      {/* Charts (client component) */}
      <StatsCharts topProducts={[...stats.mostConsumed]} byCategory={byCategory} />
    </main>
  );
}
