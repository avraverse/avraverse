import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import ThemeSelect, { resolveTheme, themeStorageKey } from './ThemeSelect';

vi.mock('@/i18n/client', () => ({
  useTranslate: () => (text: string) => text,
}));

describe('resolveTheme', () => {
  it('follows the phone on auto', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
  });
  it('pins light and dark', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('ThemeSelect', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  it('applies dark from the phone on auto, and saves a pinned choice', () => {
    render(<ThemeSelect />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.change(screen.getByLabelText('Tema'), { target: { value: 'light' } });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(themeStorageKey)).toBe('light');
    fireEvent.change(screen.getByLabelText('Tema'), { target: { value: 'auto' } });
    expect(window.localStorage.getItem(themeStorageKey)).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
