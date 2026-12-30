import type { ReactNode } from 'react';
import LanguageSelect from '@/components/LanguageSelect';
import ThemeSelect from '@/components/ThemeSelect';
import BetaSocials from '@/components/BetaSocials';
import VersionFooter from '@/components/VersionFooter';

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {children}
        <div className="mt-4 flex flex-wrap justify-center">
          <LanguageSelect />
          <ThemeSelect />
        </div>
        <BetaSocials />
        <VersionFooter />
      </div>
    </div>
  );
}
