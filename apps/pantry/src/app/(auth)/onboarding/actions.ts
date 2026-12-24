'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import type { Translate } from '@/i18n';
import { getTranslate } from '@/i18n/server';

export type OnboardingState = { error: string } | undefined;

const onboardingSchema = (t: Translate) => z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: t('Ponele un nombre a tu hogar.') })
    .max(80, { error: t('El nombre es demasiado largo (máximo 80 caracteres).') }),
});

export async function createHouseholdAction(
  _prevState: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const t = await getTranslate();
  const parsed = onboardingSchema(t).safeParse({
    name: formData.get('name'),
  });

  if (!parsed.success) {
    const firstError =
      parsed.error.flatten().fieldErrors.name?.[0] ?? t('Datos inválidos.');
    return { error: firstError };
  }

  // One database function creates the household and makes the signed-in person its owner. Someone who
  // already has a household gets that one back.
  const supabase = await createClient();
  const { error } = await supabase.rpc('create_family_group', { p_name: parsed.data.name });

  if (error?.message === 'email-not-allowed') return { error: t('Acceso no autorizado.') };
  if (error) {
    console.error('[onboarding] create_family_group failed', error);
    return { error: t('No se pudo crear el hogar. Intentá de nuevo.') };
  }

  redirect('/');
}
