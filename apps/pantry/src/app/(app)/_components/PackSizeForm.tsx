'use client';

import type { Measure, Product } from '@avraverse/cooking';
import { useId, useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import { savePackSizeAction } from '../menu/actions';
import { MEASURE_LABELS } from '../menu/labels';
import ActionError from './ActionError';
import { INPUT, SECONDARY_BUTTON } from './form-styles';

interface Props {
  product: Pick<Product, 'id' | 'name'>;
  measure: Measure;
}

/** Asked once for each product. Not a form, because it also goes inside one. */
export default function PackSizeForm({ product, measure }: Props) {
  const t = useTranslate();
  const id = useId();
  const [amount, setAmount] = useState('');
  const { run, pending, error } = useFamilyAction();
  return (
    <div className="mt-2 rounded-lg bg-[var(--color-app-to)] p-3">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {t('¿Cuánto trae una unidad de {name}? La app lo recuerda.', { name: product.name })}
      </label>
      <div className="flex items-center gap-2 text-sm">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className={`${INPUT} h-11 w-24 bg-white`}
        />
        <span className="flex-1">{t(MEASURE_LABELS[measure])}</span>
        <button
          type="button"
          disabled={pending || !amount}
          className={SECONDARY_BUTTON}
          onClick={() => run(() => savePackSizeAction(product.id, { amount: Number(amount), measure }))}
        >
          {t('Guardar')}
        </button>
      </div>
      <ActionError text={error} />
    </div>
  );
}
