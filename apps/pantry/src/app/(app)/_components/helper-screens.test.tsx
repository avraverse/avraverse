import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@/lib/types';
import AppHeader from './AppHeader';
import ProductFilters from './ProductFilters';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('../actions', () => ({}));
vi.mock('@/components/NotificationPermission', () => ({ default: () => <p>notifications</p> }));

const rice: Product = {
  id: 'p1',
  name: 'Arroz',
  brand: null,
  category: 'despensa',
  unit: null,
  current_stock: 4,
  min_stock: 0,
  price: 0,
  barcode: null,
  expires_at: null,
  created_at: '2026-12-24T12:00:00Z',
};

describe('what a helper sees', () => {
  it('lets a helper change only how much there is', () => {
    render(<ProductFilters products={[rice]} isHelper />);
    expect(screen.getByText('Arroz')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Consumir una unidad' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Agregar una unidad' })).toBeEnabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /eliminar/i })).not.toBeInTheDocument();
  });

  // Links = app screens + beta mailto + 11 socials + Avraverse eyebrow + title (adult also recipe generator).
  it.each([
    [true, 3 + 12 + 2],
    [false, 5 + 12 + 3],
  ])('shows the budget and the statistics to adults only (helper: %s)', (isHelper, links) => {
    render(<AppHeader isHelper={isHelper} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    expect(screen.queryAllByRole('link')).toHaveLength(links);
    expect(screen.queryAllByRole('link', { name: 'Presupuesto' })).toHaveLength(isHelper ? 0 : 1);
    expect(screen.queryAllByText('notifications')).toHaveLength(isHelper ? 0 : 1);
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });

  it('shows the menu only to whoever cooks', () => {
    render(<AppHeader isHelper hasMenu={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    expect(screen.queryByRole('link', { name: 'Menú' })).not.toBeInTheDocument();
  });
});
