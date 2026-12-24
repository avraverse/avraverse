import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { GET } from './route';

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/supabase/server');

const exchangeCodeForSession = vi.fn();
const comeBack = (query: string) =>
  GET(new Request(`https://pantry.example/auth/callback${query}`));

describe('GET /auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({ auth: { exchangeCodeForSession } } as never);
  });

  it('turns the code into a session and opens the app', async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    await expect(comeBack('?code=abc')).rejects.toThrow(/^NEXT_REDIRECT:\/$/);
    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });

  it('goes back to the login when the person said no to Google', async () => {
    await expect(comeBack('?error=access_denied')).rejects.toThrow('/login?error=google');
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('goes back to the login when the code is not accepted', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    exchangeCodeForSession.mockResolvedValue({ error: { message: 'expired' } });
    await expect(comeBack('?code=old')).rejects.toThrow('/login?error=google');
    consoleError.mockRestore();
  });

  it('never sends the person to an address from the link', async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    await expect(comeBack('?code=abc&next=https://evil.example')).rejects.toThrow(
      /^NEXT_REDIRECT:\/$/,
    );
  });
});
