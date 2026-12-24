'use client';

import { useEffect, useState } from 'react';
import { useTranslate } from '@/i18n/client';

type State = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on';

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    buffer[i] = rawData.charCodeAt(i);
  }
  return buffer.buffer as ArrayBuffer;
}

/** On means that this browser is subscribed: the permission stays granted after turning them off. */
async function currentState(): Promise<State> {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  // `ready` would wait for ever in a browser with no service worker yet.
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ? 'on' : 'off';
}

const post = async (path: string, body: unknown): Promise<void> => {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
};

export default function NotificationPermission() {
  const t = useTranslate();
  const [state, setState] = useState<State>('checking');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    currentState()
      .catch((): State => 'off')
      .then(setState);
  }, []);

  const handleEnable = async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'blocked' : 'off');
        return;
      }

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        console.error('NEXT_PUBLIC_VAPID_PUBLIC_KEY no está configurado');
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToArrayBuffer(vapidKey),
      });
      try {
        await post('/api/push/subscribe', subscription.toJSON());
      } catch (err) {
        // Without the server's copy nothing would arrive, so the browser must not look subscribed.
        await subscription.unsubscribe();
        throw err;
      }
      setState('on');
    } catch (err) {
      console.error('Error al activar notificaciones:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      await subscription?.unsubscribe();
      setState('off');
      // If this fails, the server forgets the browser the next time it tries to send to it.
      if (subscription) await post('/api/push/unsubscribe', { endpoint: subscription.endpoint });
    } catch (err) {
      console.error('Error al desactivar notificaciones:', err);
    } finally {
      setLoading(false);
    }
  };

  if (state === 'checking' || state === 'unsupported') return null;

  if (state === 'on') {
    return (
      <button
        onClick={handleDisable}
        disabled={loading}
        title={t('Las notificaciones están activas. Hacé clic para desactivarlas.')}
        className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-500 hover:border-red-300 hover:text-red-500 disabled:opacity-50 transition-colors"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          <path d="M18.63 13A17.89 17.89 0 0 1 18 8" />
          <path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" />
          <path d="M18 8a6 6 0 0 0-9.33-5" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
        <span>{loading ? t('Desactivando...') : t('Notificaciones activas')}</span>
      </button>
    );
  }

  if (state === 'blocked') {
    return (
      <button
        disabled
        title={t('Notificaciones bloqueadas. Para activarlas, habilitá los permisos en la configuración de tu navegador.')}
        className="flex items-center gap-2 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-400 opacity-60 cursor-not-allowed"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
        </svg>
        <span>{t('Notificaciones bloqueadas')}</span>
      </button>
    );
  }

  return (
    <button
      onClick={handleEnable}
      disabled={loading}
      className="flex items-center gap-2 rounded-lg border border-[var(--color-brand)] px-3 py-1.5 text-sm font-semibold text-[var(--color-brand)] hover:bg-[var(--color-brand)] hover:text-white disabled:opacity-50 transition-colors"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      <span>{loading ? t('Activando...') : t('Activar notificaciones')}</span>
    </button>
  );
}
