import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import { PageHeader } from '../../_components/PageHeader';
import RecipeForm from '../RecipeForm';

export default async function NewRecipePage() {
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const products = await ports.food.list(familyGroupId);
  return (
    <main className="space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: t('Recetas'), href: '/recipes' }]}
        title={t('Nueva receta')}
      />
      <RecipeForm products={products} />
    </main>
  );
}
