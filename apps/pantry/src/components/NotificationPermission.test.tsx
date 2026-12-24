import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import NotificationPermission from './NotificationPermission';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function setNotificationPermission(
  permission: NotificationPermission,
  requestPermission = vi.fn().mockResolvedValue('granted'),
) {
  Object.defineProperty(window, 'Notification', {
    value: { permission, requestPermission },
    writable: true,
    configurable: true,
  });
  return requestPermission;
}

/** A browser that remembers whether it is subscribed, as a real one does between page loads. */
function setServiceWorker({ subscribed = false } = {}) {
  const subscription = {
    endpoint: 'https://example.com/push',
    toJSON: () => ({ endpoint: 'https://example.com/push' }),
    unsubscribe: vi.fn(async () => {
      subscribed = false;
      return true;
    }),
  };
  const registration = {
    pushManager: {
      getSubscription: vi.fn(async () => (subscribed ? subscription : null)),
      subscribe: vi.fn(async () => {
        subscribed = true;
        return subscription;
      }),
    },
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { ready: Promise.resolve(registration), getRegistration: async () => registration },
    writable: true,
    configurable: true,
  });
  return { subscription, isSubscribed: () => subscribed };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('NotificationPermission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    // Restore serviceWorker support by default
    setServiceWorker();
    // Restore Notification support by default
    setNotificationPermission('default');
  });

  // -------------------------------------------------------------------------
  // 1. Unsupported — component returns null
  // -------------------------------------------------------------------------
  it('renders nothing when Notification API is not available', async () => {
    // `'Notification' in window` is the actual guard in the component.
    // Setting the value to undefined leaves the key present, so we must
    // delete the property entirely to make the `in` check return false.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (window as any).Notification;

    const { container } = render(<NotificationPermission />);

    // Wait for the useEffect to run and set state to 'unsupported'
    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // 2. Default state — "Activar notificaciones" button is enabled
  // -------------------------------------------------------------------------
  it('shows enabled "Activar notificaciones" button when permission is default', async () => {
    setNotificationPermission('default');
    render(<NotificationPermission />);

    const button = await screen.findByRole('button', { name: /activar notificaciones/i });

    expect(button).toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });

  // -------------------------------------------------------------------------
  // 3. On — "Notificaciones activas" button turns them off, also after a reload
  // -------------------------------------------------------------------------
  it('turns notifications off, and still shows them off after a reload', async () => {
    setNotificationPermission('granted');
    setServiceWorker({ subscribed: true });

    const { unmount } = render(<NotificationPermission />);
    fireEvent.click(await screen.findByRole('button', { name: /notificaciones activas/i }));

    expect(await screen.findByRole('button', { name: /activar notificaciones/i })).toBeEnabled();
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/push/unsubscribe',
      expect.objectContaining({ method: 'POST' }),
    );

    unmount();
    render(<NotificationPermission />);
    expect(await screen.findByRole('button', { name: /activar notificaciones/i })).toBeEnabled();
  });

  // -------------------------------------------------------------------------
  // 4. Denied state — disabled "Notificaciones bloqueadas" button
  // -------------------------------------------------------------------------
  it('shows disabled "Notificaciones bloqueadas" button when permission is denied', async () => {
    setNotificationPermission('denied');
    render(<NotificationPermission />);

    const button = await screen.findByRole('button', { name: /notificaciones bloqueadas/i });

    expect(button).toBeInTheDocument();
    expect(button).toBeDisabled();
  });

  // -------------------------------------------------------------------------
  // 5. Click "Activar" — calls Notification.requestPermission()
  // -------------------------------------------------------------------------
  it('calls Notification.requestPermission() when "Activar notificaciones" is clicked', async () => {
    // requestPermission stays pending so we can observe the call without racing
    const mockRequestPermission = vi.fn().mockReturnValue(new Promise(() => {}));
    setNotificationPermission('default', mockRequestPermission);

    render(<NotificationPermission />);

    const button = await screen.findByRole('button', { name: /activar notificaciones/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    });
  });

  // -------------------------------------------------------------------------
  // 6. Turning on — only counts once the server has saved the browser
  // -------------------------------------------------------------------------
  describe('when the person allows notifications', () => {
    beforeEach(() => vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'dGVzdA==')); // base64 "test"
    afterEach(() => vi.unstubAllEnvs());

    it('shows them on', async () => {
      const browser = setServiceWorker();
      render(<NotificationPermission />);
      fireEvent.click(await screen.findByRole('button', { name: /activar notificaciones/i }));

      expect(
        await screen.findByRole('button', { name: /notificaciones activas/i }),
      ).toBeInTheDocument();
      expect(browser.isSubscribed()).toBe(true);
    });

    it('stays off when the server cannot save the browser', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
      const browser = setServiceWorker();
      render(<NotificationPermission />);
      fireEvent.click(await screen.findByRole('button', { name: /activar notificaciones/i }));

      await waitFor(() => expect(browser.subscription.unsubscribe).toHaveBeenCalled());
      expect(await screen.findByRole('button', { name: /activar notificaciones/i })).toBeEnabled();
      expect(browser.isSubscribed()).toBe(false);
      consoleError.mockRestore();
    });
  });
});
