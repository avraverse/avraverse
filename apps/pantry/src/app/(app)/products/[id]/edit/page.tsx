import { redirect } from 'next/navigation';
import { AccessError, openFamilyPantry } from '@/lib/pantry/session';
import { toPriceHistoryEntry, toProduct } from '@/lib/pantry/screen-data';
import EditForm from './edit-form';
import { PageHeader } from '@/app/(app)/_components/PageHeader';
import { getTranslate } from '@/i18n/server';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: Props) {
  const t = await getTranslate();
  const { id } = await params;

  const { familyGroupId, ports } = await openFamilyPantry().catch((error) => {
    if (!(error instanceof AccessError)) throw error;
    redirect(error.code === 'not-signed-in' ? '/login' : '/onboarding');
  });

  const item = await ports.items.find(familyGroupId, id);
  if (!item) {
    redirect('/');
  }

  const prices = await ports.prices.latest(id, 10);

  return (
    <div className="max-w-[480px] mx-auto px-5 py-8">
      <PageHeader
        breadcrumbs={[{ label: 'Family Pantry', href: '/' }]}
        title={t('Editar producto')}
      />
      <EditForm
        product={toProduct(item)}
        priceHistory={prices.map((price) => toPriceHistoryEntry(id, price))}
      />
    </div>
  );
}
