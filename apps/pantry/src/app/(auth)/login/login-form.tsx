'use client';

import { useActionState } from 'react';
import { useTranslate } from '@/i18n/client';
import { type LoginState, signInWithGoogleAction } from './actions';

/** `failed`: the person came back from Google without a session. */
export default function LoginForm({ failed = false }: { failed?: boolean }) {
  const t = useTranslate();
  const [state, formAction, pending] = useActionState<LoginState>(
    signInWithGoogleAction,
    failed ? { error: t('No se pudo ingresar con Google. Intentá de nuevo.') } : undefined,
  );

  return (
    <div className="rounded-[var(--radius-card)] bg-white p-8 shadow-[var(--shadow-card)]">
      <h1 className="mb-2 text-2xl font-bold text-[var(--color-foreground)]">
        {t('Bienvenido')}
      </h1>
      <p className="mb-6 text-sm text-gray-500">
        {t('Ingresá a tu cuenta para continuar.')}
      </p>

      <form action={formAction}>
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
          className="w-full rounded-[var(--radius-button)] bg-[var(--color-brand)] px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {pending ? t('Ingresando…') : t('Continuar con Google')}
        </button>
      </form>
    </div>
  );
}
