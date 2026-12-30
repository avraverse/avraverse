import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LoginForm from './login-form';

vi.mock('./actions', () => ({ signInWithGoogleAction: vi.fn() }));

describe('LoginForm', () => {
  it('has one way in, and no password', () => {
    const { container } = render(<LoginForm />);
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    expect(container.querySelector('input')).toBeNull();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the Family Pantry brand logo', () => {
    render(<LoginForm />);
    expect(screen.getByRole('img', { name: 'Family Pantry' })).toHaveAttribute('src', '/icons/icon.svg');
    expect(screen.getByText('Avraverse')).toBeInTheDocument();
  });

  it('keeps the invitation of someone who opened its link', () => {
    const { container } = render(<LoginForm invitationId="invitation-1" />);
    expect(screen.getByRole('heading')).toHaveTextContent('Te invitaron a un hogar');
    expect(container.querySelector('input')).toHaveValue('invitation-1');
  });

  it('says so when the person comes back from Google without a session', () => {
    render(<LoginForm failed />);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo ingresar con Google');
  });
});
