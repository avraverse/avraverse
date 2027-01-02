'use client';

import { useState, useMemo } from 'react';
import { CATEGORIES, categoryEmoji, isLowStock } from '@/lib/types';
import type { Product, Category } from '@/lib/types';
import ProductList from './ProductList';
import { useTranslate } from '@/i18n/client';

interface Props {
  products: Product[];
  isHelper?: boolean;
}

export default function ProductFilters({ products, isHelper }: Props) {
  const t = useTranslate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<Category | 'all'>('all');
  const [lowOnly, setLowOnly] = useState(false);
  const [view, setView] = useState<'compact'|'grid'>(() => typeof localStorage !== 'undefined' && localStorage.getItem('pantry-view') === 'grid' ? 'grid' : 'compact');

  const filtered = useMemo(() => {
    let result = products;

    if (activeCategory !== 'all') {
      result = result.filter((p) => p.category === activeCategory);
    }

    if (lowOnly) result = result.filter(isLowStock);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter((p) => p.name.toLowerCase().includes(q));
    }

    return [...result].sort((a,b)=>a.name.localeCompare(b.name));
  }, [products, searchQuery, activeCategory, lowOnly]);
  const letters=[...new Set(filtered.map(p=>p.name.trim().charAt(0).toUpperCase()).filter(Boolean))];
  const lowCount=products.filter(isLowStock).length;

  return (
    <div className="mt-4">
      <div className="sticky top-0 z-20 -mx-1 bg-[var(--color-app-from)]/95 px-1 pb-2 pt-1 backdrop-blur">
      {/* Search input */}
      <div className="relative mb-3">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"
            />
          </svg>
        </span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('Buscar producto...')}
          className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm text-[var(--color-foreground)] shadow-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand)]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={t('Limpiar búsqueda')}
            className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Category chips */}
      <div className="mb-1 flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            activeCategory === 'all'
              ? 'bg-[var(--color-brand)] text-[var(--color-on-brand)]'
              : 'bg-white text-gray-600 shadow-sm'
          }`}
        >
          {t('Todos')} <span aria-label="count">({products.length})</span>
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setActiveCategory(cat.key as Category)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeCategory === cat.key
                ? 'bg-[var(--color-brand)] text-[var(--color-on-brand)]'
                : 'bg-white text-gray-600 shadow-sm'
            }`}
          >
            {categoryEmoji(cat.key as Category)} {t(cat.label)} <span>({products.filter((p) => p.category === cat.key).length})</span>
          </button>
        ))}
      </div>

      <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
        <button type="button" onClick={()=>setLowOnly(v=>!v)} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${lowOnly?'bg-orange-500 text-white':'bg-white text-gray-600 shadow-sm'}`}>⚠ {t('stock bajo')} ({lowCount})</button>
        <button type="button" aria-label="Compact list" onClick={()=>{setView('compact');localStorage.setItem('pantry-view','compact');}} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${view==='compact'?'bg-[var(--color-brand)] text-[var(--color-on-brand)]':'bg-white text-gray-600 shadow-sm'}`}>☰</button>
        <button type="button" aria-label="Grid" onClick={()=>{setView('grid');localStorage.setItem('pantry-view','grid');}} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${view==='grid'?'bg-[var(--color-brand)] text-[var(--color-on-brand)]':'bg-white text-gray-600 shadow-sm'}`}>▦</button>
        <span className="shrink-0 text-xs text-gray-400">{filtered.length}</span>
        {letters.map(l=><button key={l} type="button" onClick={()=>document.getElementById('letter-'+l)?.scrollIntoView({behavior:'smooth',block:'start'})} className="shrink-0 rounded-full bg-white px-2 py-1 text-xs font-bold text-gray-600 shadow-sm">{l}</button>)}
      </div>
      </div>
      <ProductList products={filtered} isHelper={isHelper} view={view} />
    </div>
  );
}
