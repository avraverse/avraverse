'use client';

import { useState } from 'react';
import { useTranslate } from '@/i18n/client';
import type { ActionResult } from '@/lib/pantry/run-family-action';
import { useFamilyAction } from '@/lib/use-family-action';
import ActionError from './ActionError';
import { DANGER_BUTTON, SECONDARY_BUTTON } from './form-styles';

interface Props {
  label: string;
  question: string;
  action: () => Promise<ActionResult>;
}

/** A button that asks once more before it takes something away. */
export default function ConfirmButton({ label, question, action }: Props) {
  const t = useTranslate();
  const [asking, setAsking] = useState(false);
  const { run, pending, error } = useFamilyAction();

  if (!asking) {
    return (
      <button type="button" className={DANGER_BUTTON} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div role="group" aria-label={question} className="w-full">
      <p className="mb-2 text-sm font-medium">{question}</p>
      <div className="flex gap-2">
        <button
          type="button"
          className={DANGER_BUTTON}
          disabled={pending}
          onClick={() => run(action, { onDone: () => setAsking(false) })}
        >
          {label}
        </button>
        <button
          type="button"
          className={SECONDARY_BUTTON}
          disabled={pending}
          onClick={() => setAsking(false)}
        >
          {t('Cancelar')}
        </button>
      </div>
      <ActionError text={error} />
    </div>
  );
}
