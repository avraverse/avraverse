import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { openFamilyPantry } from '@/lib/pantry/session';

/**
 * The layout of the screens with money, or that change the products. It sends a helper back to the
 * list. The privacy rules of the database are what protects the data.
 */
export default async function AdultsOnly({ children }: { children: ReactNode }) {
  const { membership } = await openFamilyPantry();
  if (membership.role === 'helper') redirect('/');
  return children;
}
