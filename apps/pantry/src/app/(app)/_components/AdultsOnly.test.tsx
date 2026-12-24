import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { membership } from '@/test/membership';
import AdultsOnly from './AdultsOnly';

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/supabase/server');

const signedInWith = (...memberships: ReturnType<typeof membership>[]) => {
  const query = {
    select: () => query,
    eq: () => query,
    order: async () => ({ data: memberships, error: null }),
  };
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: { id: 'user-1' } } }) },
    from: () => query,
  } as never);
};

describe('AdultsOnly', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the screen to the adults of the family', async () => {
    signedInWith(membership('home', 'member'));
    expect(await AdultsOnly({ children: 'budget' })).toBe('budget');
  });

  it('sends a helper back to the list', async () => {
    signedInWith(membership('work', 'helper'));
    await expect(AdultsOnly({ children: 'budget' })).rejects.toThrow('NEXT_REDIRECT:/');
  });

  it('opens the own home of someone who also helps in another', async () => {
    signedInWith(membership('work', 'helper'), membership('mine'));
    expect(await AdultsOnly({ children: 'budget' })).toBe('budget');
  });
});
