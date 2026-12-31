import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '@/i18n/client';
import LanguageSelect from './LanguageSelect';

describe('LanguageSelect', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie = 'avraverse.locale=; path=/; max-age=0';
  });

  it('shows the current language, with each language in its own name', () => {
    render(
      <LocaleProvider locale="en-US">
        <LanguageSelect />
      </LocaleProvider>,
    );
    expect(screen.getByLabelText(/Language/)).toHaveValue('en-US');
    expect(document.querySelector('select')).toBeNull();
    fireEvent.click(screen.getByLabelText(/Language/));
    expect(document.querySelector('.avra-lang-list')).not.toBeNull();
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('data-value'))).toEqual(['en-US', 'en-GB', 'es', 'it', 'fr', 'de', 'pt', 'ko', 'ja']);
    expect(screen.getAllByRole('option').map((option) => option.textContent).join()).toContain('한국어');
    expect(screen.getAllByRole('option').map((option) => option.textContent).join()).toContain('日本語');
  });

  it('remembers the choice and loads the screen again', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
    render(<LanguageSelect />);

    fireEvent.click(screen.getByLabelText(/Idioma/));
    fireEvent.click(screen.getByRole('option', { name: /English \(UK\)/ }));

    await waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(document.cookie).toContain('avraverse.locale=en-GB');
  });
});
