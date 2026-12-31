import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import VersionFooter from './VersionFooter';

vi.mock('@/i18n/client', () => ({
  useLocale: () => 'en-US',
}));

describe('VersionFooter', () => {
  it('renders the shared Avraverse stamp in a footer', () => {
    render(<VersionFooter />);
    const stamp = screen.getByText(/^Avra Pantry v\d[^·]* · Version \S+ · Last updated /);
    expect(stamp.closest('footer')).not.toBeNull();
  });
});
