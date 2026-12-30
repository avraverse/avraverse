import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BetaSocials, { betaEmail, pantrySocialLinks } from './BetaSocials';

vi.mock('@/i18n/client', () => ({
  useTranslate: () => (text: string) => text,
}));

describe('BetaSocials', () => {
  it('shows the beta note with a mailto to the public address', () => {
    render(<BetaSocials />);
    expect(screen.getByText('Estamos en beta')).toBeTruthy();
    const mail = screen.getByRole('link', { name: betaEmail });
    expect(mail.getAttribute('href')).toContain(`mailto:${betaEmail}`);
  });

  it('links every canonical Avraverse profile plus dev.to, labelled, new tab', () => {
    render(<BetaSocials />);
    for (const link of pantrySocialLinks) {
      const anchor = screen.getByTitle(link.name);
      expect(anchor.getAttribute('href')).toBe(link.url);
      expect(anchor.getAttribute('target')).toBe('_blank');
      expect(anchor.getAttribute('rel')).toContain('noopener');
      expect(anchor.getAttribute('aria-label')).toContain(link.name);
    }
    expect(screen.getByTitle('dev.to').getAttribute('href')).toBe('https://dev.to/avraverse');
    expect(pantrySocialLinks.map((l) => l.id)).toEqual([
      'youtube',
      'instagram',
      'tiktok',
      'facebook',
      'x',
      'threads',
      'bluesky',
      'whatsapp',
      'github',
      'ai-lounge',
    ]);
  });
});
