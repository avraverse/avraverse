import type { Metadata, Viewport } from 'next';
import { Nunito } from 'next/font/google';
import './globals.css';
import { LocaleProvider } from '@/i18n/client';
import { getLocale } from '@/i18n/server';
import SWRegistration from './_components/SWRegistration';

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800', '900'],
  variable: '--font-nunito',
});

export const metadata: Metadata = {
  title: 'Family Pantry',
  description: 'Home inventory and shopping list for the family',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#FF6B35',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={nunito.variable}>
      <body className="font-sans bg-app text-foreground antialiased">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
        <SWRegistration />
      </body>
    </html>
  );
}
