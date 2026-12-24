'use client';

import { useState, useTransition } from 'react';
import { useTranslate } from '@/i18n/client';
import type { ActionResult } from '@/lib/pantry/run-family-action';

/** Runs a server action from a button, and keeps its error. */
export function useFamilyAction() {
  const t = useTranslate();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  /** `before` runs at once, for what the screen can already show. */
  const run = (
    action: () => Promise<ActionResult>,
    { before, onDone }: { before?: () => void; onDone?: () => void } = {},
  ) =>
    startTransition(async () => {
      before?.();
      setError(undefined);
      try {
        const result = await action();
        if (result.error) setError(result.error);
        else onDone?.();
      } catch {
        // The phone has no connection, which is common in a supermarket.
        setError(t('Error al contactar el servidor. Intentá de nuevo.'));
      }
    });

  return { run, pending, error };
}
