import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { findMembership } from '@/lib/pantry/session';
import { createClient } from '@/lib/supabase/server';
import OnboardingForm from './onboarding-form';
import { getTranslate } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Configurá tu hogar')} — Family Pantry` };
}

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  if (await findMembership(supabase, user.id)) {
    redirect('/');
  }

  return <OnboardingForm />;
}
