'use client';

import { useState, useTransition } from 'react';
import type { RecipeIdea } from '@avraverse/cooking';
import type { MessageKey } from '@/i18n';
import { useTranslate } from '@/i18n/client';
import { CARD, SECONDARY_BUTTON } from '../../_components/form-styles';
import { addMissingToShoppingAction } from './actions';

const TITLES: Record<string, MessageKey> = {
  omelette: 'Tortilla de huevos y queso',
  'pasta-tomato': 'Pasta con tomate y queso',
  'fried-rice': 'Arroz salteado',
  'chicken-potatoes': 'Pollo con papas',
  'tuna-salad': 'Ensalada de atún',
  'cheese-sandwich': 'Sándwich de queso',
  'banana-smoothie': 'Batido de banana',
  'quick-pizza': 'Pizza casera rápida',
  'veg-soup': 'Sopa de verduras',
  'scrambled-eggs': 'Huevos revueltos con pan',
};

const INGREDIENTS: Record<string, MessageKey> = {
  huevos: 'huevos', queso: 'queso', pasta: 'pasta', tomate: 'tomate', arroz: 'arroz',
  pollo: 'pollo', papas: 'papas', 'atún': 'atún', pan: 'pan', banana: 'banana',
  leche: 'leche', verduras: 'verduras', harina: 'harina',
};

export default function RecipeIdeas({
  all,
  vegetarian,
}: {
  all: RecipeIdea[];
  vegetarian: RecipeIdea[];
}) {
  const t = useTranslate();
  const [vegOnly, setVegOnly] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const ideas = vegOnly ? vegetarian : all;

  if (all.length === 0) {
    return <p className="py-6 text-center text-gray-500">{t('No hay productos en la despensa todavía.')}</p>;
  }

  return (
    <div className="space-y-4">
      <label className="flex min-h-[44px] items-center gap-3 font-semibold">
        <input
          type="checkbox"
          checked={vegOnly}
          onChange={(event) => setVegOnly(event.target.checked)}
          className="h-5 w-5 accent-[var(--color-brand)]"
        />
        {t('Vegetariano')}
      </label>
      {ideas.map((idea) => (
        <article key={idea.id} className={`${CARD} space-y-2 p-4`}>
          <h2 className="flex flex-wrap items-center gap-2 font-extrabold">
            {t(TITLES[idea.id])}
            {idea.usesExpiringSoon && (
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700">
                {t('Vence pronto')}
              </span>
            )}
          </h2>
          <p className="text-sm">
            <span className="font-semibold">{t('Usa de tu despensa')}:</span> {idea.uses.join(', ')}
          </p>
          {idea.missing.length === 0 ? (
            <p className="text-sm font-semibold text-green-700">✓ {t('Tenés todo')}</p>
          ) : (
            <>
              <p className="text-sm">
                <span className="font-semibold">{t('Te falta')}:</span>{' '}
                {idea.missing.map((name) => t(INGREDIENTS[name])).join(', ')}
              </p>
              <button
                disabled={isPending || addedId === idea.id}
                onClick={() =>
                  startTransition(async () => {
                    const result = await addMissingToShoppingAction(
                      idea.missing.map((name) => t(INGREDIENTS[name])),
                    );
                    if (!result.error) setAddedId(idea.id);
                  })
                }
                className={`${SECONDARY_BUTTON} disabled:opacity-50`}
              >
                {addedId === idea.id ? `✓ ${t('Agregado a la lista de compra')}` : t('Agregar lo que falta a la lista')}
              </button>
            </>
          )}
        </article>
      ))}
    </div>
  );
}
