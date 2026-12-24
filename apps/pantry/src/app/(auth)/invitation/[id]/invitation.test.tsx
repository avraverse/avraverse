import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { membership } from '@/test/membership';
import { calls, signOut, supabaseWith } from '@/test/supabase';
import { acceptInvitationAction, changeAccountAction } from './actions';
import InvitationPage from './page';

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/supabase/server');

const ID = '00000000-0000-4000-8000-000000000001';
const open = async (id = ID) =>
  render(await InvitationPage({ params: Promise.resolve({ id }) }));
const formWith = (invitation: string) => {
  const form = new FormData();
  form.set('invitation', invitation);
  return form;
};
const accept = () => acceptInvitationAction({}, formWith(ID));

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
});

describe('the page of an invitation', () => {
  it('asks someone without a session to sign in', async () => {
    supabaseWith([], null);
    await open();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });

  it('shows the account before accepting', async () => {
    supabaseWith([{ data: [] }], { id: 'user-1', email: 'ana@example.com' });
    await open();
    expect(screen.getByText('Estás usando la cuenta ana@example.com.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aceptar invitación' })).toBeEnabled();
    expect(calls.some(([method]) => method === 'rpc')).toBe(false);
  });

  it('does not let someone accept a second home that the app cannot open', async () => {
    supabaseWith([{ data: [membership('family-1')] }]);
    await open();
    expect(screen.queryByRole('button', { name: 'Aceptar invitación' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('button', { name: 'Usar otra cuenta de Google' })).toBeEnabled();
  });

  it('says so when the link is broken', async () => {
    await open('nope');
    expect(screen.getByRole('alert')).toHaveTextContent('Esta invitación ya no sirve.');
  });
});

describe('acceptInvitationAction', () => {
  it('joins the home and opens it', async () => {
    supabaseWith([{ data: 'family-1' }]);
    await expect(accept()).rejects.toThrow(/^NEXT_REDIRECT:\/$/);
    expect(calls).toEqual([['rpc', 'accept_invitation', { p_invitation_id: ID }]]);
  });

  it('explains why an invitation does not work', async () => {
    supabaseWith([{ error: { message: 'invitation-other-email' } }]);
    expect((await accept()).error).toContain('Esta invitación es para otro correo.');
    supabaseWith([], null);
    expect(await accept()).toEqual({ error: 'No autenticado' });
  });
});

describe('changeAccountAction', () => {
  it('signs out and comes back to the invitation', async () => {
    supabaseWith([]);
    await expect(changeAccountAction(formWith(ID))).rejects.toThrow(
      `NEXT_REDIRECT:/invitation/${ID}`,
    );
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('never goes to an address from the form', async () => {
    supabaseWith([]);
    await expect(changeAccountAction(formWith('/evil.example'))).rejects.toThrow(
      /^NEXT_REDIRECT:\/$/,
    );
  });
});
