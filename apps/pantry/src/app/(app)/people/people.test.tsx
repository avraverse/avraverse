import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FamilyPerson } from '@avraverse/family';
import {
  cancelInvitationAction,
  changeAreasAction,
  inviteAction,
  removePersonAction,
} from './actions';
import InviteForm from './InviteForm';
import PendingInvitations from './PendingInvitations';
import PeopleList from './PeopleList';

vi.mock('./actions', () => ({
  inviteAction: vi.fn(async () => ({})),
  cancelInvitationAction: vi.fn(async () => ({})),
  changeAreasAction: vi.fn(async () => ({})),
  removePersonAction: vi.fn(async () => ({})),
}));

const people: FamilyPerson[] = [
  { userId: 'u1', email: 'ana@example.com', role: 'owner', areas: [] },
  { userId: 'u2', email: 'bo@example.com', role: 'member', areas: [] },
  { userId: 'u3', email: 'helper@example.com', role: 'helper', areas: ['cleaning'] },
];

beforeEach(() => vi.clearAllMocks());

describe('PeopleList', () => {
  it('lets the owner change the areas of a helper, but not take the last one away', async () => {
    render(<PeopleList people={people} userId="u1" isOwner />);
    expect(screen.getByRole('checkbox', { name: 'Limpieza' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Cocina' }));
    await waitFor(() =>
      expect(changeAreasAction).toHaveBeenCalledWith('u3', ['cleaning', 'kitchen']),
    );
  });

  it('asks once more before it removes someone, and never offers to remove the owner', async () => {
    render(<PeopleList people={people} userId="u1" isOwner />);
    const remove = screen.getAllByRole('button', { name: 'Quitar' });
    expect(remove).toHaveLength(2);
    fireEvent.click(remove[0]);
    expect(removePersonAction).not.toHaveBeenCalled();
    expect(screen.getByText('¿Quitar a bo@example.com de tu hogar?')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Quitar' })[0]);
    await waitFor(() => expect(removePersonAction).toHaveBeenCalledWith('u2'));
  });

  it('shows another adult who is there, and nothing to change', () => {
    render(<PeopleList people={people} userId="u2" isOwner={false} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    for (const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled();
  });
});

describe('InviteForm', () => {
  it('asks for areas only for a helper', async () => {
    render(<InviteForm />);
    fireEvent.change(screen.getByLabelText('Correo de su cuenta de Google'), {
      target: { value: 'helper@example.com' },
    });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Ayudante/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Cocina' }));
    fireEvent.click(screen.getByRole('button', { name: 'Crear invitación' }));
    await waitFor(() => expect(inviteAction).toHaveBeenCalled());
    const sent = vi.mocked(inviteAction).mock.calls[0][0];
    expect([...sent]).toEqual([
      ['email', 'helper@example.com'],
      ['role', 'helper'],
      ['areas', 'kitchen'],
    ]);
  });

  it('keeps what was written when it is not accepted', async () => {
    vi.mocked(inviteAction).mockResolvedValueOnce({ error: 'Ese correo no parece válido.' });
    render(<InviteForm />);
    const email = screen.getByLabelText('Correo de su cuenta de Google');
    fireEvent.change(email, { target: { value: 'ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear invitación' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ese correo no parece válido.');
    expect(email).toHaveValue('ana');
  });

  it('says so when there is no connection', async () => {
    vi.mocked(inviteAction).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<InviteForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Crear invitación' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Error al contactar el servidor');
  });
});

describe('PendingInvitations', () => {
  const invitation = {
    id: 'invitation-1',
    details: { email: 'helper@example.com', role: 'helper' as const, areas: ['kitchen' as const] },
    expiresAt: '2026-12-31T12:00:00Z',
  };

  it('shares the link and cancels the invitation', async () => {
    const share = vi.fn();
    vi.stubGlobal('navigator', { share });
    render(<PendingInvitations invitations={[invitation]} />);
    expect(screen.getByText(/Ayudante: Cocina/)).toHaveTextContent('Vence 31/12');
    fireEvent.click(screen.getByRole('button', { name: 'Compartir enlace' }));
    expect(share).toHaveBeenCalledWith({
      title: 'Invitación a Family Pantry',
      text: `${window.location.origin}/invitation/invitation-1`,
    });
    vi.unstubAllGlobals();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar invitación' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar invitación' }));
    await waitFor(() => expect(cancelInvitationAction).toHaveBeenCalledWith('invitation-1'));
  });
});
