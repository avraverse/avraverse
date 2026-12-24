'use client';

import { type FormEvent, useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../../_components/ActionError';
import { CARD, INPUT, LABEL, SECONDARY_BUTTON } from '../../_components/form-styles';
import { saveBaseListItemAction } from '../actions';

/** Only products of the pantry, because the base list compares with what is left at home. */
export default function AddToBaseForm({ products }: { products: { id: string; name: string }[] }) {
  const t = useTranslate();
  const [pantryItemId, setPantryItemId] = useState('');
  const { run, pending, error } = useFamilyAction();
  if (products.length === 0) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(() => saveBaseListItemAction({ pantryItemId, quantity: 1 }), {
      onDone: () => setPantryItemId(''),
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`${CARD} p-4`}>
      <label htmlFor="base-product" className={LABEL}>
        {t('Agregar un producto de tu despensa')}
      </label>
      <div className="flex gap-2">
        <select
          id="base-product"
          value={pantryItemId}
          onChange={(event) => setPantryItemId(event.target.value)}
          className={`${INPUT} h-11 min-w-0 flex-1 bg-white`}
        >
          <option value="">{t('Elegí un producto')}</option>
          {products.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button type="submit" disabled={pending || !pantryItemId} className={SECONDARY_BUTTON}>
          {t('Agregar')}
        </button>
      </div>
      <ActionError text={error} />
    </form>
  );
}
