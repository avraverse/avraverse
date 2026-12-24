'use client';

import StatCard from '@/components/StatCard';
import { useTranslate } from '@/i18n/client';

interface Props {
  total: number;
  lowStock: number;
  categories: number;
}

export default function DashboardStats({ total, lowStock, categories }: Props) {
  const t = useTranslate();
  return (
    <div className="grid grid-cols-3 gap-3">
      <StatCard label={t('Total productos')} value={total} />
      <StatCard label={t('Stock bajo')} value={lowStock} emphasis="orange" />
      <StatCard label={t('Categorías activas')} value={categories} />
    </div>
  );
}
