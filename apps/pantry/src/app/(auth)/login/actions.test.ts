import { cookies, headers } from 'next/headers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { signInWithGoogleAction } from './actions';

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/supabase/server');

const signInWithOAuth = vi.fn();
const setCookie = vi.fn();
const INVITATION = '00000000-0000-4000-8000-000000000001';

function signIn(invitation?: string) {
  const form = new FormData();
  if (invitation) form.set('invitation', invitation);
  return signInWithGoogleAction(undefined, form);
}

describe('signInWithGoogleAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({ auth: { signInWithOAuth } } as never);
    vi.mocked(headers).mockResolvedValue(new Headers({ origin: 'https://pantry.example' }) as never);
    vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: 'es' }), set: setCookie } as never);
  });

  it('sends the person to Google, and back to this address', async () => {
    const url = 'https://project.example/auth/v1/authorize';
    signInWithOAuth.mockResolvedValue({ data: { url }, error: null });
    await expect(signIn()).rejects.toThrow(`NEXT_REDIRECT:${url}`);
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'https://pantry.example/auth/callback',
        queryParams: { prompt: 'select_account' },
      },
    });
    expect(setCookie).not.toHaveBeenCalled();
  });

  it('remembers the invitation until the person is back, and nothing that is not one', async () => {
    signInWithOAuth.mockResolvedValue({ data: { url: 'https://project.example' }, error: null });
    await expect(signIn('//evil.example')).rejects.toThrow('NEXT_REDIRECT');
    expect(setCookie).not.toHaveBeenCalled();
    await expect(signIn(INVITATION)).rejects.toThrow('NEXT_REDIRECT');
    expect(setCookie).toHaveBeenCalledWith(
      'avraverse.invitation',
      INVITATION,
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', maxAge: 600 }),
    );
  });

  it('says so when Google cannot be reached', async () => {
    signInWithOAuth.mockResolvedValue({ data: { url: null }, error: { message: 'no provider' } });
    expect(await signIn()).toEqual({
      error: 'No se pudo ingresar con Google. Intentá de nuevo.',
    });
  });
});
