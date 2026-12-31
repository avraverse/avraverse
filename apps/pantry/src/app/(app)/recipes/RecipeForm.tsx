'use client';

import { MEASURES, type Measure, type Product, productOf, type Recipe } from '@avraverse/cooking';
import { useRouter } from 'next/navigation';
import { type FormEvent, useRef, useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD, INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../_components/form-styles';
import { MEASURE_LABELS } from '../menu/labels';
import { saveRecipeAction } from './actions';

interface Props {
  /** Without one it is a new recipe. */
  recipe?: Recipe;
  products: Product[];
}

interface Line {
  key: number;
  name: string;
  /** Empty for "to taste". */
  amount: string;
  measure: Measure;
}

export default function RecipeForm({ recipe, products }: Props) {
  const t = useTranslate();
  const router = useRouter();
  const [name, setName] = useState(recipe?.name ?? '');
  const [servings, setServings] = useState(String(recipe?.servings ?? 4));
  const [lines, setLines] = useState<Line[]>(() =>
    recipe
      ? recipe.ingredients.map((ingredient, key) => ({
          key,
          name: ingredient.name,
          amount: String(ingredient.quantity?.amount ?? ''),
          measure: ingredient.quantity?.measure ?? 'g',
        }))
      : [{ key: 0, name: '', amount: '', measure: 'g' }],
  );
  const nextKey = useRef(lines.length);
  const [saved, setSaved] = useState(false);
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const { run, pending, error } = useFamilyAction();

  const change = (key: number, changes: Partial<Line>) =>
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...changes } : line)),
    );
  const addLine = () => {
    const key = nextKey.current++;
    setLines((current) => [...current, { key, name: '', amount: '', measure: 'g' }]);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const ingredients = lines
      .filter((line) => line.name.trim() || line.amount)
      .map((line) => ({
        pantryItemId: productOf({ pantryItemId: null, name: line.name.trim() }, products)?.id ?? null,
        name: line.name,
        quantity: line.amount ? { amount: Number(line.amount), measure: line.measure } : null,
      }));
    run(async () => {
      const result = await saveRecipeAction(
        { name, servings: Number(servings), ingredients },
        recipe?.id,
      );
      if (recipe) setSaved(!result.error);
      else if (result.id) router.replace(`/recipes/${result.id}`);
      return result;
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`${CARD} space-y-4 p-4`} noValidate>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="recipe-name" className={LABEL}>
            {t('Nombre de la receta')}
          </label>
          <input
            id="recipe-name"
            autoComplete="off"
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={INPUT}
          />
        </div>
        <div className="w-24">
          <label htmlFor="recipe-servings" className={LABEL}>
            {t('Porciones')}
          </label>
          <input
            id="recipe-servings"
            type="number"
            inputMode="numeric"
            min="1"
            max="100"
            value={servings}
            onChange={(event) => setServings(event.target.value)}
            className={INPUT}
          />
        </div>
      </div>

      <fieldset>
        <legend className={LABEL}>{t('Ingredientes')}</legend>
        <p className="mb-2 text-sm text-gray-500">
          {t('Elegí productos de tu despensa para que bajen solos. Sin cantidad es “a gusto”.')}
        </p>
        <ul className="space-y-3">
          {lines.map((line, index) => (
            <li key={line.key} className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-3">
              <div className="relative min-w-40 flex-1">
                <input
                  autoComplete="off"
                  maxLength={200}
                  placeholder={t('Buscar en tu despensa')}
                  aria-label={t('Ingrediente {number}', { number: index + 1 })}
                  aria-expanded={pickerFor === line.key}
                  value={line.name}
                  onFocus={() => setPickerFor(line.key)}
                  onBlur={() => setTimeout(() => setPickerFor(null), 150)}
                  onChange={(event) => {
                    change(line.key, { name: event.target.value });
                    setPickerFor(line.key);
                  }}
                  className={`${INPUT} h-11 w-full`}
                />
                {pickerFor === line.key && (
                  <div
                    role="listbox"
                    aria-label={t('Buscar en tu despensa')}
                    className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-xl border border-[var(--color-brand)]/20 bg-white shadow-lg"
                  >
                    {products.length === 0 ? (
                      <p className="px-3 py-2 text-sm text-gray-500">
                        {t('No hay productos en la despensa todavía.')}
                      </p>
                    ) : (
                      products
                        .filter((product) =>
                          product.name.toLowerCase().includes(line.name.trim().toLowerCase()),
                        )
                        .map((product) => (
                          <button
                            key={product.id}
                            type="button"
                            role="option"
                            aria-selected={line.name === product.name}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              change(line.key, { name: product.name });
                              setPickerFor(null);
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-[var(--color-brand)]/10"
                          >
                            <span className="font-semibold">{product.name}</span>
                            <span className="text-xs text-gray-500">
                              {t('Quedan {count}', { count: product.stock })}
                            </span>
                          </button>
                        ))
                    )}
                  </div>
                )}
              </div>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                aria-label={t('Cantidad del ingrediente {number}', { number: index + 1 })}
                value={line.amount}
                onChange={(event) => change(line.key, { amount: event.target.value })}
                className={`${INPUT} h-11 max-w-24`}
              />
              <select
                aria-label={t('Medida del ingrediente {number}', { number: index + 1 })}
                value={line.measure}
                onChange={(event) => change(line.key, { measure: event.target.value as Measure })}
                className={`${INPUT} h-11 max-w-36 bg-white`}
              >
                {MEASURES.map((measure) => (
                  <option key={measure} value={measure}>
                    {t(MEASURE_LABELS[measure])}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={t('Quitar el ingrediente {number}', { number: index + 1 })}
                onClick={() => setLines((current) => current.filter(({ key }) => key !== line.key))}
                className="ml-auto flex h-11 w-9 items-center justify-center rounded-lg text-xl text-gray-500"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={addLine} className={`${SECONDARY_BUTTON} mt-3`}>
          {t('Agregar ingrediente')}
        </button>
      </fieldset>

      <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? t('Guardando...') : t('Guardar receta')}
      </button>
      {saved && !pending && (
        <p role="status" className="text-center text-sm font-medium text-green-700">
          {t('Receta guardada.')}
        </p>
      )}
      <ActionError text={error} />
    </form>
  );
}
