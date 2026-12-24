import { canSeeMoney } from '@avraverse/family';
import { getShoppingList } from '@avraverse/pantry';
import { notOnTheList } from '@avraverse/shopping';
import Link from 'next/link';
import { getTranslate } from '@/i18n/server';
import { categoriesFor } from '@/lib/pantry/area-categories';
import { openFamilyPantry } from '@/lib/pantry/session';
import { SECONDARY_BUTTON } from '../_components/form-styles';
import { PageHeader } from '../_components/PageHeader';
import ShareButton from '../_components/ShareButton';
import AddItemForm from './AddItemForm';
import FinishShopping from './FinishShopping';
import ShoppingList from './ShoppingList';
import Suggestions from './Suggestions';

export const dynamic = 'force-dynamic';

export default async function ShoppingListPage() {
  const t = await getTranslate();
  const { membership, familyGroupId, ports } = await openFamilyPantry();
  const isAdult = canSeeMoney(membership);
  const [list, products, purchases] = await Promise.all([
    ports.shoppingList.list(familyGroupId),
    ports.items.list(familyGroupId),
    isAdult ? getShoppingList(ports, familyGroupId, new Date()) : [],
  ]);

  const suggestions = notOnTheList(
    purchases.map(({ item, quantity }) => ({
      pantryItemId: item.id,
      name: item.name,
      category: item.category,
      unit: item.unit,
      quantity,
    })),
    list,
  );
  const prices = new Map(products.map(({ id, price }) => [id, price]));
  const estimated = list.reduce(
    (sum, { pantryItemId, quantity }) =>
      sum + quantity * ((pantryItemId && prices.get(pantryItemId)) || 0),
    0,
  );
  const shareText = list
    .filter(({ ticked }) => !ticked)
    .map(({ name, quantity, unit }) => `- ${name}: ${quantity} ${unit || t('uds')}`)
    .join('\n');

  return (
    <main className="space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: 'Family Pantry', href: '/' }]}
        title={t('Lista de Compra')}
      />
      <AddItemForm
        categories={categoriesFor(membership)}
        products={products.map(({ id, name, category, unit }) => ({ id, name, category, unit }))}
      />
      <ShoppingList items={list} />
      {isAdult && estimated > 0 && (
        <p className="flex items-center justify-between rounded-[var(--radius-card)] bg-[var(--color-brand)] p-4 font-bold text-white">
          <span>{t('Total Estimado')}</span>
          <span>{estimated.toFixed(2)}€</span>
        </p>
      )}
      {list.some(({ ticked }) => ticked) &&
        (isAdult ? (
          <FinishShopping />
        ) : (
          <p className="text-sm text-gray-500">
            {t('Un adulto del hogar termina la compra y suma lo marcado a la despensa.')}
          </p>
        ))}
      {shareText && <ShareButton text={shareText} />}
      {isAdult && (
        <>
          <Suggestions suggestions={suggestions} />
          <Link href="/shopping-list/base" className={`${SECONDARY_BUTTON} flex items-center justify-center`}>
            {t('Lista base: lo que comprás todos los meses')}
          </Link>
        </>
      )}
    </main>
  );
}
