import { headers } from 'next/headers';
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

describe('signInWithGoogleAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({ auth: { signInWithOAuth } } as never);
    vi.mocked(headers).mockResolvedValue(new Headers({ origin: 'https://pantry.example' }) as never);
  });

  it('sends the person to Google, and back to this address', async () => {
    const url = 'https://project.example/auth/v1/authorize';
    signInWithOAuth.mockResolvedValue({ data: { url }, error: null });
    await expect(signInWithGoogleAction()).rejects.toThrow(`NEXT_REDIRECT:${url}`);
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'https://pantry.example/auth/callback',
        queryParams: { prompt: 'select_account' },
      },
    });
  });

  it('says so when Google cannot be reached', async () => {
    signInWithOAuth.mockResolvedValue({ data: { url: null }, error: { message: 'no provider' } });
    expect(await signInWithGoogleAction()).toEqual({
      error: 'No se pudo ingresar con Google. Intentá de nuevo.',
    });
  });
});
