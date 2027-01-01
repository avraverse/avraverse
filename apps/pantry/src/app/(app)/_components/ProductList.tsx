'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { categoryLabel, isLowStock } from '@/lib/types';
import type { Product } from '@/lib/types';
import DeleteProductButton from './DeleteProductButton';
import ConsumeButton from './ConsumeButton';
import RestockButton from './RestockButton';
import { bulkDeleteProductsAction } from '../actions';
import { baseUnits } from '@avraverse/pantry';
import { roundAmount } from '@/lib/round-amount';
import { dateLocales, type Locale, type Translate } from '@/i18n';
import { useLocale, useTranslate } from '@/i18n/client';

interface Props {
  products: Product[];
  /** A helper only changes how much there is. */
  isHelper?: boolean;
  view?: 'compact' | 'grid';
}

function getExpiryStatus(expiresAt: string | null, t: Translate, locale: Locale) {
  if (!expiresAt) return null;
  const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: t('Vencido'), color: 'text-red-600 bg-red-50' };
  if (days <= 3) return { label: t('Vence en {days}d', { days }), color: 'text-orange-600 bg-orange-50' };
  if (days <= 7) return { label: t('Vence en {days}d', { days }), color: 'text-yellow-600 bg-yellow-50' };
  return { label: t('Vence {date}', { date: new Date(expiresAt).toLocaleDateString(dateLocales[locale], { day: '2-digit', month: '2-digit' }) }), color: 'text-green-600 bg-green-50' };
}

export default function ProductList({ products, isHelper = false, view = 'compact' }: Props) {
  const t = useTranslate();
  const router = useRouter();
  const locale = useLocale();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const [bulkError, setBulkError] = useState<string | null>(null);

  if (products.length === 0) {
    return (
      <p className="mt-6 text-center text-sm text-gray-400">{t('Sin productos')}</p>
    );
  }

  const allSelected = selectedIds.size === products.length;

  function toggleProduct(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  }

  async function handleBulkDelete() {
    setBulkError(null);
    const ids = [...selectedIds];
    const result = await bulkDeleteProductsAction(ids);
    if (result.error) {
      setBulkError(result.error);
      return;
    }
    setSelectedIds(new Set());
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <>
      {selectedIds.size > 0 && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3">
          <span className="text-sm font-medium text-red-700">
            {t(selectedIds.size === 1 ? '{count} producto seleccionado' : '{count} productos seleccionados', {
              count: selectedIds.size,
            })}
          </span>
          <div className="flex items-center gap-2">
            {bulkError && <span className="text-xs text-red-600">{bulkError}</span>}
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={isPending}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {isPending ? t('Eliminando...') : t('Eliminar seleccionados ({count})', { count: selectedIds.size })}
            </button>
          </div>
        </div>
      )}

      {!isHelper && (
        <div className="mb-2 flex items-center gap-2">
          <input
            type="checkbox"
            id="select-all"
            checked={allSelected}
            onChange={toggleAll}
            className="h-4 w-4 rounded border-gray-300 text-[var(--color-brand)]"
          />
          <label htmlFor="select-all" className="text-xs text-gray-500 select-none cursor-pointer">
            {allSelected ? t('Deseleccionar todos') : t('Seleccionar todos')}
          </label>
        </div>
      )}

      <ul className={view==='grid' ? 'mt-2 grid grid-cols-2 gap-2' : 'mt-2 space-y-1'}>
        {products.map((product) => (
          <li
            key={product.id}
            id={'letter-' + product.name.trim().charAt(0).toUpperCase()}
            className={view==='grid' ? 'flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl bg-white px-2 py-2 shadow-sm' : 'flex min-w-0 flex-wrap items-center justify-between gap-1 overflow-hidden rounded-lg bg-white px-2 py-1.5 shadow-sm'}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {!isHelper && (
                <input
                  type="checkbox"
                  data-product-id={product.id}
                  checked={selectedIds.has(product.id)}
                  onChange={() => toggleProduct(product.id)}
                  className="h-4 w-4 rounded border-gray-300 text-[var(--color-brand)]"
                  aria-label={t('Seleccionar {name}', { name: product.name })}
                />
              )}
              <div className="min-w-0">
                <p className={view==='grid' ? 'break-words text-sm font-medium' : 'truncate text-sm font-medium'}>{product.name}</p>
                {view==='grid' && product.brand && (
                  <p className="text-xs text-gray-400">{product.brand}</p>
                )}
                {view==='grid' && <p className="text-xs text-gray-500">{t(categoryLabel(product.category))}</p>}
                <p className={view==='grid' ? 'text-xs text-gray-400' : 'hidden'}>
                  {t('Agregado el {date}', {
                    date: new Date(product.created_at).toLocaleDateString(dateLocales[locale], {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    }),
                  })}
                </p>
                {(() => {
                  const expiry = getExpiryStatus(product.expires_at, t, locale);
                  return expiry ? (
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${expiry.color}`}>
                      {expiry.label}
                    </span>
                  ) : null;
                })()}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <ConsumeButton
                productId={product.id}
                currentStock={product.current_stock}
                pack={product.pack_amount && product.pack_measure ? { amount: product.pack_amount, measure: product.pack_measure } : null}
                unit={product.unit}
              />
              <span className="text-sm font-semibold">
                {roundAmount(baseUnits(product.current_stock, product.pack_amount && product.pack_measure ? { amount: product.pack_amount, measure: product.pack_measure } : null))}
                {' '}
                <span className="text-xs font-normal text-gray-500">
                  {product.pack_measure && product.pack_measure !== 'piece' ? product.pack_measure : product.unit || t('uds')}
                </span>
              </span>
              <RestockButton productId={product.id} quantity={product.pack_amount ? 1 / product.pack_amount : 1} />
              {isLowStock(product) && (
                <span className="inline-flex items-center rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium leading-none text-orange-600">
                  {t('stock bajo')}
                </span>
              )}
              {!isHelper && (
                <>
                  <Link
                    href={`/products/${product.id}/edit`}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-brand)] hover:bg-blue-50"
                    aria-label={t('Editar {name}', { name: product.name })}
                  >
                    {t('Editar')}
                  </Link>
                  <DeleteProductButton productId={product.id} productName={product.name} />
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
