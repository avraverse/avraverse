'use client';

import type { BaseListItem } from '@avraverse/shopping';
import { useOptimistic } from 'react';
import { useTranslate } from '@/i18n/client';
import { roundAmount } from '@/lib/round-amount';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../../_components/ActionError';
import { CARD } from '../../_components/form-styles';
import QuantityStepper from '../../_components/QuantityStepper';
import { removeBaseListItemAction, saveBaseListItemAction } from '../actions';

export default function BaseList({ items }: { items: BaseListItem[] }) {
  return (
    <ul className={`${CARD} divide-y divide-gray-100`}>
      {items.map((item) => (
        <Row key={item.pantryItemId} item={item} />
      ))}
    </ul>
  );
}

function Row({ item: { pantryItemId, name, unit, quantity: saved, stock } }: { item: BaseListItem }) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  const [quantity, setQuantity] = useOptimistic(saved);
  return (
    <li className="px-4 py-2">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1 break-words">
          <p className="font-bold">{name}</p>
          <p className="text-sm text-gray-500">
            {t('En casa: {count} {unit}', { count: roundAmount(stock), unit: unit || t('uds') })}
          </p>
        </div>
        <QuantityStepper
          name={name}
          quantity={quantity}
          unit={unit}
          disabled={pending}
          onChange={(next) =>
            run(() => saveBaseListItemAction({ pantryItemId, quantity: next }), {
              before: () => setQuantity(next),
            })
          }
        />
        <button
          type="button"
          disabled={pending}
          aria-label={t('Sacar {name} de la lista', { name })}
          onClick={() => run(() => removeBaseListItemAction(pantryItemId))}
          className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-gray-500 disabled:opacity-30"
        >
          ×
        </button>
      </div>
      <ActionError text={error} />
    </li>
  );
}
