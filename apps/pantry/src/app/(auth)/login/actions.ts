'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslate } from '@/i18n/server';
import { INVITATION_COOKIE, isInvitationId } from '@/lib/invitation-link';
import { createClient } from '@/lib/supabase/server';

export type LoginState = { error: string } | undefined;

/** Sends the person to Google, which sends them back to `/auth/callback`. */
export async function signInWithGoogleAction(
  _state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const t = await getTranslate();
  const supabase = await createClient();
  const origin = (await headers()).get('origin');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      // Supabase only goes back to the addresses on its own list.
      redirectTo: `${origin}/auth/callback`,
      // Family devices often have more than one account.
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error || !data.url) return { error: t('No se pudo ingresar con Google. Intentá de nuevo.') };
  const invitationId = formData.get('invitation');
  if (isInvitationId(invitationId)) {
    (await cookies()).set(INVITATION_COOKIE, invitationId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 10 * 60,
    });
  }
  redirect(data.url);
}
