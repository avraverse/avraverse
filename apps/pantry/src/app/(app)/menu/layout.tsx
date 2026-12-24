import { canSeeMenu } from '@avraverse/family';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { openFamilyPantry } from '@/lib/pantry/session';

/** For the adults and for who helps in the kitchen. The database is what protects the data. */
export default async function MenuLayout({ children }: { children: ReactNode }) {
  const { membership } = await openFamilyPantry();
  if (!canSeeMenu(membership)) redirect('/');
  return children;
}
