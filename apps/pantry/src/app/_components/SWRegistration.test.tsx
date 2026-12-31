import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SWRegistration from './SWRegistration';
import { LocaleProvider } from '@/i18n/client';

describe('SWRegistration new-version banner', () => {
  const waiting = { postMessage: vi.fn() };
  const registration = {
    waiting,
    installing: null,
    update: vi.fn().mockResolvedValue(undefined),
    addEventListener: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.lang = 'en';
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { hostname: 'pantry.avraverse.app', reload: vi.fn() },
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: {},
        register: vi.fn().mockResolvedValue(registration),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
  });

  afterEach(() => {
    document.documentElement.lang = '';
  });

  it('shows the in-app banner when a worker is waiting and updates only on tap', async () => {
    render(<LocaleProvider locale="en-US"><SWRegistration /></LocaleProvider>);
    expect(await screen.findByText('A new version is available.')).toBeInTheDocument();
    expect(waiting.postMessage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Update now' }));
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });

  it('dismiss hides the banner without updating', async () => {
    render(<LocaleProvider locale="en-US"><SWRegistration /></LocaleProvider>);
    await screen.findByText('A new version is available.');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('A new version is available.')).not.toBeInTheDocument();
    expect(waiting.postMessage).not.toHaveBeenCalled();
  });

  it('no banner on first install (no controller yet)', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: null,
        register: vi.fn().mockResolvedValue(registration),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    render(<LocaleProvider locale="en-US"><SWRegistration /></LocaleProvider>);
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalled());
    expect(screen.queryByText('A new version is available.')).not.toBeInTheDocument();
  });
});
