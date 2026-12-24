import type { Metadata } from 'next';
import LoginForm from '@/app/(auth)/login/login-form';
import { getTranslate } from '@/i18n/server';
import { isInvitationId } from '@/lib/invitation-link';
import { findMembership } from '@/lib/pantry/session';
import { createClient } from '@/lib/supabase/server';
import AcceptInvitation from './accept-invitation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  // The address is the invitation, so it never goes to another site.
  return { title: `${t('Te invitaron a un hogar')} — Family Pantry`, referrer: 'no-referrer' };
}

/** The link that the owner shares. Only the owner can read an invitation, so it shows no details. */
export default async function InvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslate();
  if (!isInvitationId(id)) {
    return <p role="alert">{t('Esta invitación ya no sirve. Pedí una nueva.')}</p>;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return <LoginForm invitationId={id} />;

  const membership = await findMembership(supabase, user.id);
  return (
    <AcceptInvitation
      invitationId={id}
      email={user.email ?? ''}
      currentHome={membership?.familyGroupName}
    />
  );
}
