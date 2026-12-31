'use client';

import { baseUnits, packDelta, remainingAfter, type PackInfo } from '@avraverse/pantry';
import { useState, useTransition } from 'react';
import { useTranslate } from '@/i18n/client';
import { roundAmount } from '@/lib/round-amount';
import { consumeProductAction, restockProductAction } from '../actions';

interface Props {
  productId: string;
  /** Stock in packs (1 pack of 24 eggs is 1 here, 24 in base units). */
  currentStock: number;
  pack?: PackInfo | null;
  unit?: string | null;
}

/**
 * Spend in base units: tap −, pick 1 / 2 / 3 or a custom amount (eggs, grams,
 * ml). The toast says exactly how much is left and offers Undo of that amount.
 * Without a known pack, one tap still uses one unit.
 */
export default function ConsumeButton({ productId, currentStock, pack = null, unit }: Props) {
  const t = useTranslate();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const [used, setUsed] = useState<{ base: number; remaining: number } | null>(null);
  const available = baseUnits(currentStock, pack);
  const unitLabel = pack?.measure === 'piece' || !pack ? unit || t('uds') : pack.measure;

  const spend = (base: number) => {
    if (!(base > 0) || available <= 0) return;
    const amount = Math.min(base, available);
    setOpen(false);
    startTransition(async () => {
      const result = await consumeProductAction(productId, packDelta(amount, pack));
      if (result.error) {
        setErrorMsg(result.error ?? t('Error desconocido'));
        setTimeout(() => setErrorMsg(null), 3000);
      } else {
        setUsed({ base: amount, remaining: remainingAfter(currentStock, amount, pack) });
        setTimeout(() => setUsed(null), 6000);
      }
    });
  };

  const handleUndo = () => {
    if (!used) return;
    const { base } = used;
    setUsed(null);
    startTransition(async () => {
      await restockProductAction(productId, packDelta(base, pack));
    });
  };

  return (
    <div className="relative">
      <button
        onClick={() => (pack ? setOpen((v) => !v) : spend(1))}
        disabled={isPending || currentStock <= 0}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-brand)]/10 text-[var(--color-brand)] hover:bg-[var(--color-brand)]/20 disabled:opacity-50"
        aria-label={t('Consumir una unidad')}
        aria-expanded={pack ? open : undefined}
      >
        {isPending ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <span className="text-2xl font-bold leading-none">−</span>
        )}
      </button>
      {open && pack && (
        <div className="absolute left-0 top-full z-50 mt-1 w-56 rounded-xl bg-white p-3 shadow-lg ring-1 ring-black/10">
          <p className="mb-2 text-sm font-semibold">{t('¿Cuánto usaste?')}</p>
          <p className="mb-2 text-xs text-gray-500">
            {t('Quedan {count} {unit}', { count: roundAmount(available), unit: unitLabel })}
          </p>
          <div className="flex gap-2">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                onClick={() => spend(n)}
                disabled={n > available}
                className="h-11 flex-1 rounded-lg bg-[var(--color-brand)] font-bold text-white disabled:opacity-40"
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              type="number" inputMode="decimal" min="0" step="any" value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder={t('Otra cantidad')} aria-label={t('Otra cantidad')}
              className="h-11 w-full rounded-lg border px-2"
            />
            <button
              onClick={() => spend(Number(custom))}
              disabled={!(Number(custom) > 0)}
              className="h-11 shrink-0 rounded-lg bg-[var(--color-brand)] px-3 font-bold text-white disabled:opacity-40"
            >
              {t('Usar')}
            </button>
          </div>
        </div>
      )}
      {errorMsg && (
        <p className="absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-red-600 px-2 py-0.5 text-xs text-white shadow">
          {errorMsg}
        </p>
      )}
      {used && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white shadow-lg"
        >
          <span>
            {pack
              ? t('Consumido: {count} {unit}. Quedan {remaining} {unit}', {
                  count: roundAmount(used.base), unit: unitLabel, remaining: roundAmount(used.remaining),
                })
              : t('Producto consumido')}
          </span>
          <button onClick={handleUndo} className="font-extrabold underline">
            {t('Deshacer')}
          </button>
        </div>
      )}
    </div>
  );
}
