import type { Metadata } from 'next';
import SignupForm from './signup-form';
import { getTranslate } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Crear cuenta')} — Family Pantry` };
}

export default function SignupPage() {
  return <SignupForm />;
}
