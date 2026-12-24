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

  const supabase = await createClient();

  // getUser() validates the JWT server-side via /auth/v1/user — secure.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: t('Tenés que iniciar sesión para continuar.') };
  }

  // Defense in depth: if the user already has a household, skip creation.
  // Uses the Supabase REST API for SELECT — returns empty when no membership exists,
  // which does not trigger a 403 (RLS SELECT policy on household_members simply
  // returns no rows when auth.uid() is absent or unmatched).
  const { data: existingMembership, error: membershipError } = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    console.error('[onboarding] failed to check existing membership', membershipError);
    return { error: t('No se pudo verificar tu hogar. Intentá de nuevo.') };
  }

  if (existingMembership) {
    redirect('/');
  }

  // One database function creates the household and its owner membership together.
  // The owner is the signed-in user (auth.uid()).
  const { data: householdId, error: rpcError } = await supabase.rpc(
    'create_household',
    {
      p_name: parsed.data.name,
    },
  );

  if (rpcError || !householdId) {
    console.error('[onboarding] RPC create_household failed', rpcError);
    return { error: t('No se pudo crear el hogar. Intentá de nuevo.') };
  }

  redirect('/');
}
