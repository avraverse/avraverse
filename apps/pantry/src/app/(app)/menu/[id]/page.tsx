import { mealIngredients } from '@avraverse/cooking';
import { canSeeMoney } from '@avraverse/family';
import { notFound } from 'next/navigation';
import { getTranslate } from '@/i18n/server';
import { openFamilyPantry } from '@/lib/pantry/session';
import ConfirmButton from '../../_components/ConfirmButton';
import { CARD } from '../../_components/form-styles';
import { PageHeader } from '../../_components/PageHeader';
import { undoMealAction } from '../actions';
import { SLOT_LABELS } from '../labels';
import ConfirmMeal from './ConfirmMeal';

export const dynamic = 'force-dynamic';

export default async function MealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslate();
  const { membership, familyGroupId, ports } = await openFamilyPantry();
  const [meal, products] = await Promise.all([
    ports.menu.find(familyGroupId, id),
    ports.food.list(familyGroupId),
  ]);
  if (!meal) notFound();

  return (
    <main className="space-y-4 pb-16">
      <PageHeader
        breadcrumbs={[
          { label: 'Family Pantry', href: '/' },
          { label: t('Menú'), href: `/menu?week=${meal.day}` },
        ]}
        title={meal.recipe.name}
      />
      <p className="text-sm text-gray-500">
        {t(SLOT_LABELS[meal.slot])} · {t('Porciones: {count}', { count: meal.servings })}
      </p>
      {meal.confirmed ? (
        <section className={`${CARD} space-y-2 p-4`}>
          <p className="font-bold text-green-700">✓ {t('Cocinada')}</p>
          <p className="text-sm text-gray-500">{t('Lo que usó ya salió de la despensa.')}</p>
          <ConfirmButton
            label={t('Deshacer')}
            question={t('¿Devolver a la despensa lo que usó esta comida?')}
            action={undoMealAction.bind(null, id)}
          />
        </section>
      ) : (
        <ConfirmMeal
          mealId={id}
          ingredients={mealIngredients(meal, products)}
          canSetPackSize={canSeeMoney(membership)}
        />
      )}
    </main>
  );
}
