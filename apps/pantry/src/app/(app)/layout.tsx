import { redirect } from 'next/navigation';
import { canSeeMenu } from '@avraverse/family';
import { findMembership } from '@/lib/pantry/session';
import { createClient } from '@/lib/supabase/server';
import AppHeader from './_components/AppHeader';
import VersionFooter from '@/components/VersionFooter';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const membership = await findMembership(supabase, user.id);
  if (!membership) {
    redirect('/onboarding');
  }

  return (
    <div className="relative mx-auto max-w-[480px] px-5 pt-8">
      <AppHeader isHelper={membership.role === 'helper'} hasMenu={canSeeMenu(membership)} />
      {children}
      <VersionFooter />
    </div>
  );
}
