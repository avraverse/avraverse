'use client';

import type { PlannedMeal } from '@avraverse/cooking';
import Link from 'next/link';
import { useTranslate } from '@/i18n/client';
import ConfirmButton from '../_components/ConfirmButton';
import { CARD } from '../_components/form-styles';
import { removeMealAction } from './actions';
import { SLOT_LABELS } from './labels';

interface Props {
  name: string;
  isToday: boolean;
  canRemove: boolean;
  meals: PlannedMeal[];
}

export default function DayMeals({ name, isToday, canRemove, meals }: Props) {
  const t = useTranslate();
  return (
    <section>
      <h2 className="mb-1 font-bold first-letter:uppercase">
        {name}
        {isToday && <span className="text-[var(--color-brand)]"> · {t('Hoy')}</span>}
      </h2>
      {meals.length === 0 ? (
        <p className="text-sm text-gray-500">{t('Nada planeado')}</p>
      ) : (
        <ul className={`${CARD} divide-y divide-gray-100`}>
          {meals.map(({ id, slot, servings, recipe, confirmed }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-2">
              <Link href={`/menu/${id}`} className="min-w-0 flex-1 py-1">
                <span className="block break-words font-bold">{recipe.name}</span>
                <span className="text-sm text-gray-500">
                  {t(SLOT_LABELS[slot])} · {t('Porciones: {count}', { count: servings })}
                </span>
                {confirmed ? (
                  <span className="block text-sm font-semibold text-green-700">
                    ✓ {t('Cocinada')}
                  </span>
                ) : (
                  <span className="block text-sm font-semibold text-[var(--color-brand)]">
                    {t('Ver y confirmar')}
                  </span>
                )}
              </Link>
              {canRemove && !confirmed && (
                <ConfirmButton
                  label={t('Quitar')}
                  question={t('¿Quitar {name} del menú?', { name: recipe.name })}
                  action={() => removeMealAction(id)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
