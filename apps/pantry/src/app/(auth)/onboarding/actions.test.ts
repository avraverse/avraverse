import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('next/navigation', () => ({
  redirect: vi.fn().mockImplementation((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

import { createHouseholdAction } from './actions';
import { createClient } from '@/lib/supabase/server';

// ---------- mock primitives ----------

const mockRpc = vi.fn();

function setupSupabaseMock(rpcError: object | null = null) {
  mockRpc.mockResolvedValue({ data: rpcError ? null : 'family-1', error: rpcError });
  vi.mocked(createClient).mockResolvedValue({ rpc: mockRpc } as never);
}

function makeFormData(name: string): FormData {
  const fd = new FormData();
  fd.append('name', name);
  return fd;
}

// ---------- helpers ----------

afterEach(() => {
  vi.clearAllMocks();
});

// ---------- tests ----------

describe('createHouseholdAction — validation', () => {
  it('returns error when name is empty', async () => {
    const result = await createHouseholdAction(undefined, makeFormData(''));
    expect(result).toEqual({ error: 'Ponele un nombre a tu hogar.' });
  });

  it('returns error when name is only whitespace', async () => {
    const result = await createHouseholdAction(undefined, makeFormData('   '));
    expect(result).toEqual({ error: 'Ponele un nombre a tu hogar.' });
  });

  it('returns error when name exceeds 80 characters', async () => {
    const longName = 'a'.repeat(81);
    const result = await createHouseholdAction(undefined, makeFormData(longName));
    expect(result).toEqual({
      error: 'El nombre es demasiado largo (máximo 80 caracteres).',
    });
  });

  it('does NOT call Supabase when validation fails', async () => {
    setupSupabaseMock();
    await createHouseholdAction(undefined, makeFormData(''));
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe('createHouseholdAction — creating the household', () => {
  it('sends the trimmed name to the database and opens the app', async () => {
    setupSupabaseMock();
    await expect(
      createHouseholdAction(undefined, makeFormData('  Mi Casa  ')),
    ).rejects.toThrow('NEXT_REDIRECT:/');
    expect(mockRpc).toHaveBeenCalledWith('create_family_group', { p_name: 'Mi Casa' });
  });

  it('accepts a name exactly 80 characters long (boundary)', async () => {
    setupSupabaseMock();
    await expect(
      createHouseholdAction(undefined, makeFormData('a'.repeat(80))),
    ).rejects.toThrow('NEXT_REDIRECT:/');
  });

  it('says when the email may not start a household', async () => {
    setupSupabaseMock({ message: 'email-not-allowed' });
    const result = await createHouseholdAction(undefined, makeFormData('Mi Casa'));
    expect(result).toEqual({ error: 'Acceso no autorizado.' });
  });

  it('returns error when the database fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    setupSupabaseMock({ message: 'rpc failed' });
    const result = await createHouseholdAction(undefined, makeFormData('Mi Casa'));
    expect(result).toEqual({ error: 'No se pudo crear el hogar. Intentá de nuevo.' });
    consoleError.mockRestore();
  });
});
