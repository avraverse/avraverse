'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import type { Translate } from '@/i18n';
import { isEmailAllowed } from '@/lib/auth/whitelist';
import { getTranslate } from '@/i18n/server';

export type SignupState = { error: string } | undefined;

const signupSchema = (t: Translate) => z.object({
  email: z.email({ error: t('Ingresá un email válido.') }),
  password: z.string().min(6, { error: t('La contraseña debe tener al menos 6 caracteres.') }),
});

export async function signupAction(
  _prevState: SignupState,
  formData: FormData,
): Promise<SignupState> {
  const t = await getTranslate();
  const parsed = signupSchema(t).safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    const firstError =
      parsed.error.flatten().fieldErrors.email?.[0] ??
      parsed.error.flatten().fieldErrors.password?.[0] ??
      t('Datos inválidos.');
    return { error: firstError };
  }

  if (!isEmailAllowed(parsed.data.email)) {
    return { error: t('Acceso no autorizado.') };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    // Handle common Supabase signup errors with user-friendly messages
    if (error.message.includes('already registered')) {
      return { error: t('Ya existe una cuenta con ese email.') };
    }
    return { error: t('No se pudo crear la cuenta. Intentá de nuevo.') };
  }

  // Email confirmation is disabled in Supabase config; signUp establishes a session immediately. Redirect to onboarding so the user can create their household.
  redirect('/onboarding');
}
