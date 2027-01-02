'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteProductAction } from '../actions';
import { useTranslate } from '@/i18n/client';

interface Props {
  productId: string;
  productName: string;
}

export default function DeleteProductButton({ productId, productName }: Props) {
  const t = useTranslate();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [, startTransition] = useTransition();

  async function handleConfirm() {
    setIsPending(true);
    try {
      const result = await deleteProductAction(productId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOpen(false);
      startTransition(() => {
        router.refresh();
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setOpen(true); }}
        className="flex min-h-[40px] min-w-[36px] items-center justify-center rounded-lg text-lg font-bold text-[var(--color-warn-text)] hover:bg-red-50"
        aria-label={`${t('Eliminar')} ${productName}`}
        title={t('Eliminar')}
      >
        \u00d7
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          aria-modal="true"
          role="dialog"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <p className="mb-2 text-base font-semibold">
              {t('¿Eliminar {name}?', { name: productName })}
            </p>
            <p className="mb-5 text-sm text-gray-500">{t('No se puede deshacer.')}</p>
            {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-xl border border-gray-300 py-3 font-medium text-gray-700"
              >
                {t('Cancelar')}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isPending}
                className="flex-1 rounded-xl bg-red-600 py-3 font-medium text-white disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <svg className="animate-spin h-4 w-4 inline mr-1" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    {t('Eliminando...')}
                  </>
                ) : t('Eliminar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
