import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import LogoutButton, { LOGOUT_TIMEOUT_MS } from './LogoutButton';

const signOut = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signOut } }),
}));

describe('LogoutButton', () => {
  let assign: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    signOut.mockResolvedValue({ error: null });
    assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    document.cookie = 'sb-test-auth-token=secret; Path=/';
  });

  afterEach(() => {
    assign.mockRestore();
    vi.useRealTimers();
  });

  it('renders with "Cerrar sesión" text', () => {
    render(<LogoutButton />);
    expect(screen.getByRole('button', { name: /cerrar sesión/i })).toBeInTheDocument();
  });

  it('signs out locally, clears session cookies and goes to login', async () => {
    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/login'));
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(document.cookie).not.toContain('sb-test-auth-token=secret');
  });

  it('never hangs: a stalled signOut still lands on login after the timeout', async () => {
    vi.useFakeTimers();
    signOut.mockReturnValue(new Promise(() => {}));
    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }));
    expect(screen.getByRole('button', { name: /saliendo/i })).toBeDisabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOGOUT_TIMEOUT_MS);
    });
    expect(assign).toHaveBeenCalledWith('/login');
    expect(document.cookie).not.toContain('sb-test-auth-token=secret');
  });
});
