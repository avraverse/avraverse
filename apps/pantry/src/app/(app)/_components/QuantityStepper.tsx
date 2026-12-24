'use client';

import { useTranslate } from '@/i18n/client';

interface Props {
  name: string;
  quantity: number;
  unit: string | null;
  disabled?: boolean;
  onChange: (quantity: number) => void;
}

const BUTTON =
  'flex h-11 w-9 items-center justify-center rounded-lg text-xl font-bold text-[var(--color-brand)] disabled:opacity-30';

/** One less or one more, never below one. */
export default function QuantityStepper({ name, quantity, unit, disabled, onChange }: Props) {
  const t = useTranslate();
  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        className={BUTTON}
        disabled={disabled || quantity <= 1}
        aria-label={t('Menos {name}', { name })}
        onClick={() => onChange(Math.max(1, quantity - 1))}
      >
        −
      </button>
      <span className="min-w-12 text-center text-sm font-bold">
        {quantity} {unit || t('uds')}
      </span>
      <button
        type="button"
        className={BUTTON}
        disabled={disabled}
        aria-label={t('Más {name}', { name })}
        onClick={() => onChange(quantity + 1)}
      >
        +
      </button>
    </div>
  );
}
