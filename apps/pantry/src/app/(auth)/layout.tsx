import type { ReactNode } from 'react';
import LanguageSelect from '@/components/LanguageSelect';
import ThemeSelect from '@/components/ThemeSelect';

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
      </div>
    </div>
  );
}
