'use client';

import { useTransition, useState } from 'react';
import { consumeProductAction, restockProductAction } from '../actions';
import { useTranslate } from '@/i18n/client';

interface Props {
  productId: string;
  currentStock: number;
}

/** One tap consumes one unit; an in-app toast offers Undo for a few seconds. */
export default function ConsumeButton({ productId, currentStock }: Props) {
  const t = useTranslate();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showUndo, setShowUndo] = useState(false);

  const handleConsume = () => {
    if (currentStock <= 0) return;
    startTransition(async () => {
      const result = await consumeProductAction(productId);
      if (result.error) {
        setErrorMsg(result.error ?? t('Error desconocido'));
        setTimeout(() => setErrorMsg(null), 3000);
      } else {
        setShowUndo(true);
        setTimeout(() => setShowUndo(false), 6000);
      }
    });
  };

  const handleUndo = () => {
    setShowUndo(false);
    startTransition(async () => {
      await restockProductAction(productId);
    });
  };

  return (
    <div className="relative">
      <button
        onClick={handleConsume}
        disabled={isPending || currentStock <= 0}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-brand)]/10 text-[var(--color-brand)] hover:bg-[var(--color-brand)]/20 disabled:opacity-50"
        aria-label={t('Consumir una unidad')}
      >
        {isPending ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <span className="text-2xl font-bold leading-none">−</span>
        )}
      </button>
      {errorMsg && (
        <p className="absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-red-600 px-2 py-0.5 text-xs text-white shadow">
          {errorMsg}
        </p>
      )}
      {showUndo && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white shadow-lg"
        >
          <span>{t('Producto consumido')}</span>
          <button onClick={handleUndo} className="font-extrabold underline">
            {t('Deshacer')}
          </button>
        </div>
      )}
    </div>
  );
}
