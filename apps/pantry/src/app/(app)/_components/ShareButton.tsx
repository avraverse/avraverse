'use client';

import { useTranslate } from '@/i18n/client';
import { useShare } from '@/lib/use-share';

interface ShareButtonProps {
  text: string;
}

export default function ShareButton({ text }: ShareButtonProps) {
  const t = useTranslate();
  const { share, copied } = useShare();

  return (
    <button
      onClick={() => share(t('Lista de la Compra - Family Pantry'), text)}
      className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-button)] bg-white py-4 text-lg font-bold text-[var(--color-brand)] shadow-lg transition-transform active:scale-95"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <polyline points="16 6 12 2 8 6" />
        <line x1="12" y1="2" x2="12" y2="15" />
      </svg>
      {copied ? t('¡Copiado!') : t('Compartir Lista')}
    </button>
  );
}
