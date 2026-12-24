import { needsPackSize, productOf } from '@avraverse/cooking';
import { notFound } from 'next/navigation';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import { CARD } from '../../_components/form-styles';
import PackSizeForm from '../../_components/PackSizeForm';
import { PageHeader } from '../../_components/PageHeader';
import RecipeForm from '../RecipeForm';
import RemoveRecipe from './RemoveRecipe';

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslate();
  const { familyGroupId, ports } = await openFamilyPantry();
  const [recipe, products] = await Promise.all([
    ports.recipes.find(familyGroupId, id),
    ports.food.list(familyGroupId),
  ]);
  if (!recipe) notFound();

  const unknown = recipe.ingredients.flatMap((ingredient) => {
    const product = productOf(ingredient, products);
    return product && ingredient.quantity && needsPackSize(ingredient, product)
      ? [{ product, measure: ingredient.quantity.measure }]
      : [];
  });

  return (
    <main className="space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: t('Recetas'), href: '/recipes' }]}
        title={recipe.name}
      />
      {unknown.length > 0 && (
        <section className={`${CARD} p-4`}>
          <h2 className="font-bold">{t('Para que la despensa baje sola')}</h2>
          {unknown.map(({ product, measure }) => (
            <PackSizeForm key={`${product.id}-${measure}`} product={product} measure={measure} />
          ))}
        </section>
      )}
      <RecipeForm recipe={recipe} products={products} />
      <RemoveRecipe id={id} name={recipe.name} />
    </main>
  );
}
