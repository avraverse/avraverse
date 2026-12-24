'use client';

import { type MealIngredient, needsPackSize, packsFor, type ProductUse } from '@avraverse/cooking';
import type { FormEvent } from 'react';
import { useTranslate } from '@/i18n/client';
import { roundAmount } from '@/lib/round-amount';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../../_components/ActionError';
import { CARD, INPUT, PRIMARY_BUTTON } from '../../_components/form-styles';
import PackSizeForm from '../../_components/PackSizeForm';
import { confirmMealAction } from '../actions';
import { MEASURE_LABELS } from '../labels';

interface Props {
  mealId: string;
  ingredients: MealIngredient[];
  canSetPackSize: boolean;
}

/** Real cooking differs from the recipe, so a person checks the amounts before the stock goes down. */
export default function ConfirmMeal({ mealId, ingredients, canSetPackSize }: Props) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const uses = ingredients.flatMap(({ product, packs }, index): ProductUse[] => {
      const written = form.get(`used-${index}`);
      if (!product || written === null) return [];
      const amount = Number(written);
      const quantity = packs !== null && product.pack ? packsFor(amount, product.pack) : amount;
      return [{ pantryItemId: product.id, quantity }];
    });
    run(() => confirmMealAction(mealId, uses));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-sm text-gray-500">
        {t('Revisá lo que usaste de verdad. Al confirmar, la despensa baja esas cantidades.')}
      </p>
      {ingredients.length === 0 ? (
        <p className="text-gray-500">{t('Esta receta no tiene ingredientes.')}</p>
      ) : (
        <ul className={`${CARD} divide-y divide-gray-100`}>
          {ingredients.map((ingredient, index) => (
            // The unit changes once someone says how much is in a pack, and so does the amount.
            <li key={`${index}-${ingredient.packs === null}`} className="px-4 py-3">
              <IngredientRow
                ingredient={ingredient}
                field={`used-${index}`}
                canSetPackSize={canSetPackSize}
              />
            </li>
          ))}
        </ul>
      )}
      <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? t('Confirmando…') : t('Ya la cociné')}
      </button>
      <ActionError text={error} />
    </form>
  );
}

interface RowProps {
  ingredient: MealIngredient;
  field: string;
  canSetPackSize: boolean;
}

function IngredientRow({ ingredient, field, canSetPackSize }: RowProps) {
  const t = useTranslate();
  const { name, quantity, product, packs } = ingredient;
  const amount = quantity
    ? `${roundAmount(quantity.amount)} ${t(MEASURE_LABELS[quantity.measure])}`
    : t('a gusto');
  const unit = product?.unit || t('uds');
  const inPacks = packs === null;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-bold">{name}</p>
          <p className="text-sm text-gray-500">
            {amount}
            {' · '}
            {product
              ? t('En casa: {count} {unit}', { count: roundAmount(product.stock), unit })
              : t('No está en tu despensa')}
          </p>
        </div>
        {product && quantity && (
          <label className="flex shrink-0 items-center gap-2 text-sm">
            <span className="sr-only">{t('Cuánto usaste de {name}', { name })}</span>
            <span className="w-20">
              <input
                name={field}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                defaultValue={inPacks ? 0 : roundAmount(quantity.amount)}
                className={`${INPUT} h-11 text-right`}
              />
            </span>
            {inPacks ? unit : t(MEASURE_LABELS[quantity.measure])}
          </label>
        )}
      </div>
      {canSetPackSize && product && quantity && needsPackSize(ingredient, product) && (
        <PackSizeForm product={product} measure={quantity.measure} />
      )}
    </>
  );
}
