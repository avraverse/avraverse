'use client';

import { MEAL_SLOTS, type MealSlot } from '@avraverse/cooking';
import { type FormEvent, useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD, INPUT, LABEL, PRIMARY_BUTTON } from '../_components/form-styles';
import { planMealAction } from './actions';
import { SLOT_LABELS } from './labels';

interface Props {
  days: { day: string; name: string }[];
  initialDay: string;
  recipes: { id: string; name: string; servings: number }[];
}

export default function PlanMealForm({ days, initialDay, recipes }: Props) {
  const t = useTranslate();
  const [day, setDay] = useState(initialDay);
  const [slot, setSlot] = useState<MealSlot>('dinner');
  const [recipeId, setRecipeId] = useState(recipes[0].id);
  const [servings, setServings] = useState(String(recipes[0].servings));
  const { run, pending, error } = useFamilyAction();

  const chooseRecipe = (id: string) => {
    setRecipeId(id);
    const recipe = recipes.find((each) => each.id === id);
    if (recipe) setServings(String(recipe.servings));
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(() => planMealAction({ day, slot, recipeId, servings: Number(servings) }));
  };

  return (
    <form onSubmit={handleSubmit} className={`${CARD} space-y-3 p-4`} noValidate>
      <h2 className="text-lg font-bold">{t('Agregar una comida')}</h2>
      <div>
        <label htmlFor="meal-recipe" className={LABEL}>
          {t('Receta')}
        </label>
        <select
          id="meal-recipe"
          value={recipeId}
          onChange={(event) => chooseRecipe(event.target.value)}
          className={`${INPUT} h-11 bg-white`}
        >
          {recipes.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="meal-day" className={LABEL}>
          {t('Día')}
        </label>
        <select
          id="meal-day"
          value={day}
          onChange={(event) => setDay(event.target.value)}
          className={`${INPUT} h-11 bg-white`}
        >
          {days.map((each) => (
            <option key={each.day} value={each.day}>
              {each.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="meal-slot" className={LABEL}>
            {t('Comida')}
          </label>
          <select
            id="meal-slot"
            value={slot}
            onChange={(event) => setSlot(event.target.value as MealSlot)}
            className={`${INPUT} h-11 bg-white`}
          >
            {MEAL_SLOTS.map((each) => (
              <option key={each} value={each}>
                {t(SLOT_LABELS[each])}
              </option>
            ))}
          </select>
        </div>
        <div className="w-24">
          <label htmlFor="meal-servings" className={LABEL}>
            {t('Porciones')}
          </label>
          <input
            id="meal-servings"
            type="number"
            inputMode="numeric"
            min="1"
            max="100"
            value={servings}
            onChange={(event) => setServings(event.target.value)}
            className={`${INPUT} h-11`}
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {t('Agregar al menú')}
      </button>
      <ActionError text={error} />
    </form>
  );
}
