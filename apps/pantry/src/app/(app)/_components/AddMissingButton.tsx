'use client';

import { useState } from 'react';
import { useTranslate } from '@/i18n/client';
import type { ActionResult } from '@/lib/pantry/run-family-action';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from './ActionError';
import { PRIMARY_BUTTON } from './form-styles';

interface Props {
  /** Says how many products were missing. */
  action: () => Promise<ActionResult & { added?: number }>;
  /** For when nothing is missing. */
  nothing: string;
}

/** Puts on the shopping list what is missing at home. */
export default function AddMissingButton({ action, nothing }: Props) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  const [added, setAdded] = useState<number>();

  const handleClick = () =>
    run(async () => {
      setAdded(undefined);
      const result = await action();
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
            ? nothing
            : t('Productos agregados o actualizados en la lista: {count}', { count: added })}
        </p>
      )}
      <ActionError text={error} />
    </div>
  );
}
