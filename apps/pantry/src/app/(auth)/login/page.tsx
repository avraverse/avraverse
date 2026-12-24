import type { Metadata } from 'next';
import LoginForm from './login-form';
import { getTranslate } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: `${t('Ingresar')} — Family Pantry` };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <LoginForm failed={(await searchParams).error !== undefined} />;
}
