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
  title: 'Avraverse Pantry',
  appleWebApp: { capable: true, title: 'Avraverse Pantry' },
  description: 'Home inventory and shopping list for the family',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8f1e5' },
    { media: '(prefers-color-scheme: dark)', color: '#0a1432' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

/* Resolve the theme before first paint, so a dark phone never flashes cream. */
const themeScript = `(function(){try{var c=localStorage.getItem('avraverse.theme');var d=c==='dark'||(c!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={nunito.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans bg-app text-foreground antialiased">
        <LocaleProvider locale={locale}>
          <SWRegistration />
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
