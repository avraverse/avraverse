'use client';

import { useRouter } from 'next/navigation';
import { useTranslate } from '@/i18n/client';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from '../_components/ActionError';
import { CARD, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../_components/form-styles';
import { finishShoppingAction } from './actions';

/** Two ways to end, so that a shopping with a ticket does not count twice. */
export default function FinishShopping() {
  const t = useTranslate();
  const router = useRouter();
  const { run, pending, error } = useFamilyAction();
  return (
    <section className={`${CARD} space-y-3 p-4`}>
      <h2 className="text-lg font-bold">{t('¿Terminaste de comprar?')}</h2>
      <p className="text-sm text-gray-500">
        {t('Lo marcado sale de la lista. Si vas a importar el ticket, elegí la segunda opción para no sumarlo dos veces.')}
      </p>
      <button
        type="button"
        disabled={pending}
        className={`${PRIMARY_BUTTON} w-full`}
        onClick={() => run(() => finishShoppingAction(true))}
      >
        {t('Sumar lo marcado a la despensa')}
      </button>
      <button
        type="button"
        disabled={pending}
        className={`${SECONDARY_BUTTON} w-full`}
        onClick={() =>
          run(() => finishShoppingAction(false), { onDone: () => router.push('/import-ticket') })
        }
      >
        {t('Voy a importar el ticket')}
      </button>
      <ActionError text={error} />
    </section>
  );
}
