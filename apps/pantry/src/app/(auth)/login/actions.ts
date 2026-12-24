'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import type { Translate } from '@/i18n';
import { isEmailAllowed } from '@/lib/auth/whitelist';
import { getTranslate } from '@/i18n/server';

export type LoginState = { error: string } | undefined;

const loginSchema = (t: Translate) => z.object({
  email: z.email({ error: t('Ingresá un email válido.') }),
  password: z.string().min(6, { error: t('La contraseña debe tener al menos 6 caracteres.') }),
});

export async function loginAction(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const t = await getTranslate();
  const parsed = loginSchema(t).safeParse({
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
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: t('Email o contraseña incorrectos.') };
  }

  // Onboarding page redirects to '/' if user already has a household.
  redirect('/onboarding');
}
