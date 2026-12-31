'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslate } from '@/i18n/client';

/**
 * The shared Avraverse new-version banner (see
 * packages/platform/src/ui/update-banner.ts): in-app only, never a native
 * popup, and nothing reloads until "Update now" is tapped.
 */
export default function SWRegistration() {
  const t = useTranslate();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const updating = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || window.location.hostname === 'localhost') return;
    const show = (worker: ServiceWorker | null) => {
      if (worker && navigator.serviceWorker.controller) setWaiting(worker);
    };
    const onControllerChange = () => {
      if (updating.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    let registration: ServiceWorkerRegistration | null = null;
    let lastCheck = 0;
    const check = () => {
      if (!registration || document.visibilityState === 'hidden' || Date.now() - lastCheck < 60000) return;
      lastCheck = Date.now();
      registration.update().then(() => show(registration?.waiting ?? null)).catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    window.addEventListener('pageshow', check);
    const timer = window.setInterval(check, 5 * 60 * 1000);
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        show(reg.waiting);
        check();
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed') show(reg.waiting ?? installing);
          });
        });
      })
      .catch(() => {});
    return () => { navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); window.removeEventListener('online', check); window.removeEventListener('pageshow', check); window.clearInterval(timer); };
  }, []);

  if (!waiting || dismissed) return null;
  return (
    <div
      role="status"
      style={{
        position: 'fixed', inset: '0 0 auto 0', zIndex: 60, display: 'flex',
        alignItems: 'center', gap: 8, padding: '8px 12px',
        background: '#1f2933', color: '#fff', fontFamily: 'system-ui, sans-serif',
      }}
    >
      <p style={{ flex: 1, margin: 0, fontWeight: 700 }}>{t('Hay una versión nueva.')}</p>
      <button
        type="button"
        style={{ minHeight: 48, padding: '8px 14px', border: 0, borderRadius: 16, background: '#fff', color: '#1f2933', fontWeight: 700, cursor: 'pointer' }}
        onClick={() => {
          updating.current = true;
          waiting.postMessage({ type: 'SKIP_WAITING' });
        }}
      >
        {t('Actualizar ahora')}
      </button>
      <button
        type="button"
        aria-label={t('Cerrar')}
        style={{ width: 48, minHeight: 48, border: 0, background: 'transparent', color: 'inherit', fontSize: 22, cursor: 'pointer' }}
        onClick={() => setDismissed(true)}
      >
        ×
      </button>
    </div>
  );
}
