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
    expect(screen.getByLabelText('Language')).toHaveValue('en-US');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['English (US)', 'English (UK)', 'Español', 'Italiano', 'Français', 'Deutsch', 'Português', '한국어', '日本語']);
  });

  it('remembers the choice and loads the screen again', async () => {
    const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {});
    render(<LanguageSelect />);

    fireEvent.change(screen.getByLabelText('Idioma'), { target: { value: 'en-GB' } });

    await waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(document.cookie).toContain('avraverse.locale=en-GB');
  });
});
