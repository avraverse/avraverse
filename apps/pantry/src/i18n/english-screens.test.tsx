import { cookies } from 'next/headers';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { loginAction } from '@/app/(auth)/login/actions';
import ProductList from '@/app/(app)/_components/ProductList';
import type { Product } from '@/lib/types';
import { LocaleProvider } from './client';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), redirect: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));

const product: Product = {
  id: 'p1',
  household_id: 'h1',
  name: 'Leche',
  brand: null,
  category: 'frescos',
  unit: null,
  current_stock: 1,
  min_stock: 3,
  price: 1,
  barcode: null,
  expires_at: '2020-01-02T12:00:00Z',
  created_at: '2026-12-24T12:00:00Z',
  updated_at: '2026-12-24T12:00:00Z',
};

describe('the app in English', () => {
  it('translates the texts of a product and keeps its saved name', () => {
    render(
      <LocaleProvider locale="en">
        <ProductList products={[product]} />
      </LocaleProvider>,
    );
    expect(screen.getByText('Leche')).toBeInTheDocument();
    expect(screen.getByText('Fresh food')).toBeInTheDocument();
    expect(screen.getByText('low stock')).toBeInTheDocument();
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Added on 24/12/2026')).toBeInTheDocument();
  });

  it('translates the errors that come from the server', async () => {
    vi.mocked(cookies).mockResolvedValueOnce({
      get: () => ({ name: 'avraverse.locale', value: 'en' }),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
    const form = new FormData();
    form.set('email', 'not an email');
    form.set('password', '123456');

    expect(await loginAction(undefined, form)).toEqual({ error: 'Enter a valid email.' });
  });
});
