'use client';

import type { ShoppingItem } from '@avraverse/shopping';
import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic } from 'react';
import { useTranslate } from '@/i18n/client';
import { CATEGORIES } from '@/lib/types';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD } from '../_components/form-styles';
import QuantityStepper from '../_components/QuantityStepper';
import { changeQuantityAction, removeFromShoppingListAction, tickAction } from './actions';

/** The list that everyone in the home shares. It reloads when the person comes back to it. */
export default function ShoppingList({ items }: { items: ShoppingItem[] }) {
  const t = useTranslate();
  const router = useRouter();
  useEffect(() => {
    const reload = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', reload);
    return () => document.removeEventListener('visibilitychange', reload);
  }, [router]);

  if (items.length === 0) {
    return <p className="py-6 text-center text-gray-500">{t('La lista está vacía.')}</p>;
  }
  return (
    <>
      {CATEGORIES.map(({ key, label, emoji }) => {
        const group = items.filter(({ category }) => category === key);
        if (group.length === 0) return null;
        return (
          <section key={key}>
            <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
              <span aria-hidden="true">{emoji}</span> {t(label)}
            </h2>
            <ul className={`${CARD} divide-y divide-gray-100`}>
              {group.map((item) => (
                <Row key={item.id} item={item} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Row({ item }: { item: ShoppingItem }) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  // Shown at once, because the connection in a supermarket is slow.
  const [{ ticked, quantity }, change] = useOptimistic(
    item,
    (current, next: Partial<ShoppingItem>) => ({ ...current, ...next }),
  );

  return (
    <li className="px-3 py-1">
      <div className="flex items-center gap-1">
        <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
          <input
            type="checkbox"
            className="h-6 w-6 shrink-0 accent-[var(--color-brand)]"
            checked={ticked}
            disabled={pending}
            onChange={() =>
              run(() => tickAction(item.id, !ticked), { before: () => change({ ticked: !ticked }) })
            }
          />
          <span
            className={`min-w-0 break-words font-bold ${ticked ? 'text-gray-500 line-through' : ''}`}
          >
            {item.name}
          </span>
        </label>
        <QuantityStepper
          name={item.name}
          quantity={quantity}
          unit={item.unit}
          disabled={pending}
          onChange={(next) =>
            run(() => changeQuantityAction(item.id, next), {
              before: () => change({ quantity: next }),
            })
          }
        />
        <button
          type="button"
          disabled={pending}
          aria-label={t('Sacar {name} de la lista', { name: item.name })}
          onClick={() => run(() => removeFromShoppingListAction(item.id))}
          className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-gray-500 disabled:opacity-30"
        >
          ×
        </button>
      </div>
      <ActionError text={error} />
    </li>
  );
}
