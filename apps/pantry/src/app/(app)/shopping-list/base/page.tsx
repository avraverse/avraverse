import { getBaseListSuggestions } from '@avraverse/shopping';
import type { Metadata } from 'next';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import AddMissingButton from '../../_components/AddMissingButton';
import { PageHeader } from '../../_components/PageHeader';
import { addBaseListAction } from '../actions';
import AddToBaseForm from './AddToBaseForm';
import BaseList from './BaseList';
import BaseSuggestions from './BaseSuggestions';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Lista base')} — Family Pantry` };
}

export default async function BaseListPage() {
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const [baseList, products, suggested] = await Promise.all([
    ports.baseList.list(familyGroupId),
    ports.items.list(familyGroupId),
    getBaseListSuggestions(
      { baseList: ports.baseList, history: ports.restocks },
      familyGroupId,
      new Date(),
    ),
  ]);

  const onTheList = new Set(baseList.map(({ pantryItemId }) => pantryItemId));
  const names = new Map(products.map(({ id, name, unit }) => [id, { name, unit }]));
  const suggestions = suggested.flatMap((item) => {
    const product = names.get(item.pantryItemId);
    return product ? [{ ...item, ...product }] : [];
  });

  return (
    <main className="space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[
          { label: 'Family Pantry', href: '/' },
          { label: t('Lista de Compra'), href: '/shopping-list' },
        ]}
        title={t('Lista base')}
      />
      <p className="text-sm text-gray-500">
        {t('Lo que tu hogar quiere tener cada mes. La app mira cuánto queda y agrega solo lo que falta.')}
      </p>
      {baseList.length === 0 ? (
        <p className="py-6 text-center text-gray-500">{t('Tu lista base está vacía.')}</p>
      ) : (
        <>
          <BaseList items={baseList} />
          <AddMissingButton action={addBaseListAction} nothing={t('No falta nada de tu lista base.')} />
        </>
      )}
      <BaseSuggestions suggestions={suggestions} />
      <AddToBaseForm
        products={products
          .filter(({ id }) => !onTheList.has(id))
          .map(({ id, name }) => ({ id, name }))}
      />
    </main>
  );
}
