'use client';

import { useState } from 'react';
import { useTranslate } from '@/i18n/client';
import { createClient } from '@/lib/supabase/client';

/* Logout must never hang on the network: the old server action awaited a
   global Supabase signOut with no timeout, so a stalled request left the
   button on "Logging out..." forever. Sign out locally, bounded, clear the
   session cookies ourselves, and always land on /login. */
export const LOGOUT_TIMEOUT_MS = 3000;

function clearSessionCookies() {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim();
    if (name?.startsWith('sb-')) {
      document.cookie = `${name}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/`;
    }
  }
}

export async function signOutAndGoToLogin() {
  try {
    await Promise.race([
      createClient().auth.signOut({ scope: 'local' }),
      new Promise((resolve) => setTimeout(resolve, LOGOUT_TIMEOUT_MS)),
    ]);
  } catch {
    // Offline or stalled: the cookie clear below still ends this device's session.
  }
  clearSessionCookies();
  window.location.assign('/login');
}

export default function LogoutButton() {
  const t = useTranslate();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    await signOutAndGoToLogin();
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="flex items-center gap-2 min-h-[44px] min-w-[44px] rounded-lg px-4 py-2 text-sm font-medium text-[var(--color-brand)] transition-opacity disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      <span>{loading ? t('Saliendo...') : t('Cerrar sesión')}</span>
    </button>
  );
}
