import { getShoppingList } from '@avraverse/pantry';
import { openFamilyPantry } from '@/lib/pantry/session';
import { CATEGORIES } from '@/lib/types';
import ShareButton from '../_components/ShareButton';
import { PageHeader } from '@/app/(app)/_components/PageHeader';
import { getTranslate } from '@/i18n/server';

export const dynamic = 'force-dynamic';

export default async function ShoppingListPage() {
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const toBuy = await getShoppingList(ports, familyGroupId, new Date());

  const grouped = CATEGORIES.map((cat) => ({
    ...cat,
    purchases: toBuy.filter(({ item }) => item.category === cat.key),
  })).filter((g) => g.purchases.length > 0);

  const totalEstimated = toBuy.reduce((sum, { estimatedPrice }) => sum + estimatedPrice, 0);

  // Prepare plain text for sharing
  const shareText = grouped
    .map((g) => {
      const lines = g.purchases
        .map(({ item, quantity }) => `- ${item.name}: ${quantity} ${item.unit || t('uds')}`)
        .join('\n');
      return `${g.emoji} ${t(g.label)}\n${lines}`;
    })
    .join('\n\n');

  return (
    <main className="mx-auto max-w-[480px] px-5 py-8 pb-32">
      <PageHeader
        breadcrumbs={[{ label: 'Family Pantry', href: '/' }]}
        title={t('Lista de Compra')}
      />

      {grouped.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-gray-500">{t('¡Tu despensa está al día! No necesitas comprar nada.')}</p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map((group) => (
            <section key={group.key}>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
                <span>{group.emoji}</span> {t(group.label)}
              </h2>
              <div className="overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)]">
                {group.purchases.map(({ item, quantity, estimatedPrice }, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between p-4 ${
                      idx !== group.purchases.length - 1 ? 'border-b border-gray-100' : ''
                    }`}
                  >
                    <div>
                      <div className="font-bold">{item.name}</div>
                      <div className="text-sm text-gray-500">{item.brand || ''}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[var(--color-brand)]">
                        {quantity} {item.unit || t('uds')}
                      </div>
                      <div className="text-xs text-gray-400">~{estimatedPrice.toFixed(2)}€</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          <div className="rounded-[var(--radius-card)] bg-[var(--color-brand)] p-6 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium">{t('Total Estimado')}</span>
              <span className="text-2xl font-extrabold">{totalEstimated.toFixed(2)}€</span>
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-8 left-1/2 w-full max-w-[440px] -translate-x-1/2 px-5">
        <ShareButton text={shareText} />
      </div>
    </main>
  );
}
