'use client';

import { useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../../_components/ActionError';
import { PRIMARY_BUTTON } from '../../_components/form-styles';
import { addBaseListAction } from '../actions';

/** Puts on the shopping list what is missing at home. */
export default function AddMissingButton() {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  const [added, setAdded] = useState<number>();

  const handleClick = () =>
    run(async () => {
      setAdded(undefined);
      const result = await addBaseListAction();
      setAdded(result.added);
      return result;
    });

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        className={`${PRIMARY_BUTTON} w-full`}
        onClick={handleClick}
      >
        {t('Agregar lo que falta a la lista de compra')}
      </button>
      {added !== undefined && (
        <p role="status" className="mt-2 text-center text-sm font-medium">
          {added === 0
            ? t('No falta nada de tu lista base.')
            : t('Productos agregados o actualizados en la lista: {count}', { count: added })}
        </p>
      )}
      <ActionError text={error} />
    </div>
  );
}
