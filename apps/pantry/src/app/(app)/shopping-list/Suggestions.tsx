'use client';

import type { NewShoppingItem } from '@avraverse/shopping';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD, SECONDARY_BUTTON } from '../_components/form-styles';
import { addToShoppingListAction } from './actions';

/** What is running out, for a person to add. Nothing goes on the list by itself. */
export default function Suggestions({ suggestions }: { suggestions: NewShoppingItem[] }) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  if (suggestions.length === 0) return null;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('Se está por acabar')}</h2>
        {suggestions.length > 1 && (
          <button
            type="button"
            disabled={pending}
            className={SECONDARY_BUTTON}
            onClick={() => run(() => addToShoppingListAction(suggestions))}
          >
            {t('Agregar todo')}
          </button>
        )}
      </div>
      <ul className={`${CARD} divide-y divide-gray-100`}>
        {suggestions.map((item) => (
          <li key={item.pantryItemId} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="min-w-0 break-words">
              <span className="font-bold">{item.name}</span>{' '}
              <span className="text-sm text-gray-500">
                {item.quantity} {item.unit || t('uds')}
              </span>
            </span>
            <button
              type="button"
              disabled={pending}
              className={SECONDARY_BUTTON}
              aria-label={t('Agregar {name}', { name: item.name })}
              onClick={() => run(() => addToShoppingListAction([item]))}
            >
              {t('Agregar')}
            </button>
          </li>
        ))}
      </ul>
      <ActionError text={error} />
    </section>
  );
}
