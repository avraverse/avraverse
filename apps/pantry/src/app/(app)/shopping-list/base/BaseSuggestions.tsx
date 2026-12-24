'use client';

import type { SuggestedBaseItem } from '@avraverse/shopping';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../../_components/ActionError';
import { CARD, SECONDARY_BUTTON } from '../../_components/form-styles';
import { saveBaseListItemAction } from '../actions';

interface Props {
  suggestions: (SuggestedBaseItem & { name: string; unit: string | null })[];
}

/** Bought almost every month. A person confirms each one. */
export default function BaseSuggestions({ suggestions }: Props) {
  const t = useTranslate();
  const { run, pending, error } = useFamilyAction();
  if (suggestions.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">{t('Lo comprás casi todos los meses')}</h2>
      <ul className={`${CARD} divide-y divide-gray-100`}>
        {suggestions.map(({ pantryItemId, name, unit, quantity }) => (
          <li key={pantryItemId} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="min-w-0 break-words">
              <span className="font-bold">{name}</span>{' '}
              <span className="text-sm text-gray-500">
                {t('{count} {unit} al mes', { count: quantity, unit: unit || t('uds') })}
              </span>
            </span>
            <button
              type="button"
              disabled={pending}
              className={SECONDARY_BUTTON}
              aria-label={t('Agregar {name}', { name })}
              onClick={() => run(() => saveBaseListItemAction({ pantryItemId, quantity }))}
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
