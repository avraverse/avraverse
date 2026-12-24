'use client';

import type { Category } from '@avraverse/pantry';
import { type FormEvent, useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { categoryEmoji, categoryLabel } from '@/lib/types';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD, INPUT, LABEL, PRIMARY_BUTTON } from '../_components/form-styles';
import { addToShoppingListAction } from './actions';

interface Props {
  /** The ones this person can use. */
  categories: Category[];
  /** What the family has had at home, to fill in the category and the unit. */
  products: { id: string; name: string; category: Category; unit: string | null }[];
}

export default function AddItemForm({ categories, products }: Props) {
  const t = useTranslate();
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<Category>(categories[0]);
  const [quantity, setQuantity] = useState('1');
  const { run, pending, error } = useFamilyAction();

  const typed = name.trim().toLowerCase();
  const known = products.find((product) => product.name.toLowerCase() === typed);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const item = {
      pantryItemId: known?.id ?? null,
      name,
      category: known?.category ?? chosen,
      unit: known?.unit ?? null,
      quantity: Number(quantity),
    };
    run(() => addToShoppingListAction([item]), {
      onDone: () => {
        setName('');
        setQuantity('1');
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`${CARD} space-y-3 p-4`} noValidate>
      <div>
        <label htmlFor="shopping-name" className={LABEL}>
          {t('¿Qué falta?')}
        </label>
        <input
          id="shopping-name"
          list="known-products"
          autoComplete="off"
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={INPUT}
        />
        <datalist id="known-products">
          {products.map((product) => (
            <option key={product.id} value={product.name} />
          ))}
        </datalist>
      </div>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="shopping-category" className={LABEL}>
            {t('Categoría')}
          </label>
          <select
            id="shopping-category"
            value={known?.category ?? chosen}
            disabled={known !== undefined}
            onChange={(event) => setChosen(event.target.value as Category)}
            className={`${INPUT} h-11 bg-white`}
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {categoryEmoji(category)} {t(categoryLabel(category))}
              </option>
            ))}
          </select>
        </div>
        <div className="w-24">
          <label htmlFor="shopping-quantity" className={LABEL}>
            {t('Cantidad')}
          </label>
          <input
            id="shopping-quantity"
            type="number"
            inputMode="decimal"
            min="1"
            step="any"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className={`${INPUT} h-11`}
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {t('Agregar a la lista')}
      </button>
      <ActionError text={error} />
    </form>
  );
}
