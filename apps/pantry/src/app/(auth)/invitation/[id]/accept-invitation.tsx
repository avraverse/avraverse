'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { useTranslate } from '@/i18n/client';
import { acceptInvitationAction, changeAccountAction } from './actions';

interface Props {
  invitationId: string;
  /** Of the Google account the person is using. */
  email: string;
  /** The app opens one home for each person, so a second one could never be seen. */
  currentHome?: string;
}

export default function AcceptInvitation({ invitationId, email, currentHome }: Props) {
  const t = useTranslate();
  const [state, formAction, pending] = useActionState(acceptInvitationAction, {});

  return (
    <div className="rounded-[var(--radius-card)] bg-white p-8 shadow-[var(--shadow-card)]">
      <h1 className="mb-2 text-2xl font-bold text-[var(--color-foreground)]">
        {t('Te invitaron a un hogar')}
      </h1>
      <p className="mb-6 break-words text-sm text-gray-500">
        {t('Estás usando la cuenta {email}.', { email })}
      </p>

      {currentHome === undefined ? (
        <form action={formAction}>
          <input type="hidden" name="invitation" value={invitationId} />
          {state.error && (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-[var(--color-warn-border)] bg-red-50 px-4 py-2 text-sm text-[var(--color-warn-text)]"
            >
              {state.error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-[var(--radius-button)] bg-[var(--color-brand)] px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {pending ? t('Aceptando…') : t('Aceptar invitación')}
          </button>
        </form>
      ) : (
        <>
          <p className="mb-4 text-sm">
            {t('Esta cuenta ya está en {home}, y por ahora la app abre un solo hogar por persona. Para aceptar la invitación, usá la cuenta que invitaron o salí primero de ese hogar.', {
              home: currentHome,
            })}
          </p>
          <Link
            href="/"
            className="block w-full rounded-[var(--radius-button)] bg-[var(--color-brand)] px-4 py-3 text-center text-sm font-semibold text-white"
          >
            {t('Ir a {home}', { home: currentHome })}
          </Link>
        </>
      )}

      <form action={changeAccountAction} className="mt-4 text-center">
        <input type="hidden" name="invitation" value={invitationId} />
        <button type="submit" className="px-4 py-3 text-sm text-gray-500 hover:underline">
          {t('Usar otra cuenta de Google')}
        </button>
      </form>
    </div>
  );
}
