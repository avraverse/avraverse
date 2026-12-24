'use server';

import { redirect } from 'next/navigation';
import { getTranslate } from '@/i18n/server';
import { invitationPath, isInvitationId } from '@/lib/invitation-link';
import { errorMessage } from '@/lib/pantry/error-message';
import type { ActionResult } from '@/lib/pantry/run-family-action';
import { openUserPantry } from '@/lib/pantry/session';
import { createClient } from '@/lib/supabase/server';

const invitationIn = (formData: FormData): string => {
  const id = formData.get('invitation');
  if (!isInvitationId(id)) redirect('/');
  return id;
};

export async function acceptInvitationAction(
  _state: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const id = invitationIn(formData);
  try {
    const { ports } = await openUserPantry();
    await ports.invitations.accept(id);
  } catch (error) {
    return { error: errorMessage(error, await getTranslate()) };
  }
  redirect('/');
}

/** Signs out and comes back to the invitation, to choose another Google account. */
export async function changeAccountAction(formData: FormData): Promise<void> {
  const id = invitationIn(formData);
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(invitationPath(id));
}
