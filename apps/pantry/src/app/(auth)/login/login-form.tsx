'use client';

import { useActionState } from 'react';
import { useTranslate } from '@/i18n/client';
import { type LoginState, signInWithGoogleAction } from './actions';

interface Props {
  /** The person came back from Google without a session. */
  failed?: boolean;
  /** The invitation to come back to after Google. */
  invitationId?: string;
}

export default function LoginForm({ failed = false, invitationId }: Props) {
  const t = useTranslate();
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    signInWithGoogleAction,
    failed ? { error: t('No se pudo ingresar con Google. Intentá de nuevo.') } : undefined,
  );

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border-2 border-[var(--color-brand-2)] bg-white shadow-[var(--shadow-card)]">
      <div className="flex flex-col items-center bg-[#0a1432] px-8 pb-6 pt-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand icon, no optimizer needed */}
        <img src="/icons/icon.svg" alt="Family Pantry" width={96} height={96} className="h-24 w-24 rounded-3xl" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-brand-2)]">Avraverse</p>
        <p className="text-2xl font-extrabold text-[#f8f1e5]">Family Pantry</p>
      </div>
      <div className="p-8">
        <h1 className="mb-2 text-center text-2xl font-bold text-[var(--color-foreground)]">
          {invitationId ? t('Te invitaron a un hogar') : t('Bienvenido')}
        </h1>
        <p className="mb-6 text-center text-sm text-gray-600">
          {invitationId
            ? t('Ingresá con la cuenta de Google que invitaron.')
            : t('Ingresá a tu cuenta para continuar.')}
        </p>

        <form action={formAction}>
          {invitationId && <input type="hidden" name="invitation" value={invitationId} />}
          {state?.error && (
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
            className="w-full rounded-[var(--radius-button)] border-2 border-[var(--color-brand-2)] bg-[var(--color-brand)] px-4 py-3 text-sm font-semibold text-[var(--color-on-brand)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {pending ? t('Ingresando…') : t('Continuar con Google')}
          </button>
        </form>
      </div>
    </div>
  );
}
