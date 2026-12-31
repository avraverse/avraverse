import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cookies, headers } from 'next/headers';
import { describe, expect, it, vi } from 'vitest';
import deTexts from './locales/de.json';
import en from './locales/en.json';
import frTexts from './locales/fr.json';
import itTexts from './locales/it.json';
import ptTexts from './locales/pt.json';
import { createTranslate, matchLocale } from '.';
import { getLocale } from './server';

function requestWith({ cookie, acceptLanguage }: { cookie?: string; acceptLanguage?: string }) {
  vi.mocked(cookies).mockResolvedValueOnce({
    get: () => (cookie === undefined ? undefined : { name: 'avraverse.locale', value: cookie }),
  } as unknown as Awaited<ReturnType<typeof cookies>>);
  vi.mocked(headers).mockResolvedValueOnce(
    new Headers(acceptLanguage ? { 'accept-language': acceptLanguage } : {}) as Awaited<ReturnType<typeof headers>>,
  );
}

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}

describe('matchLocale', () => {
  it.each([
    ['es-AR,es;q=0.9,en;q=0.8', 'es'],
    ['en-GB,en;q=0.9,es;q=0.8', 'en'],
    ['fr-FR,fr;q=0.9,es;q=0.8,en;q=0.7', 'fr'],
    ['it-IT,it;q=0.9,en;q=0.8', 'it'],
    ['de-DE,de;q=0.9,en;q=0.8', 'de'],
    ['pt-PT,pt;q=0.9,en;q=0.8', 'pt'],
    ['en;q=0.5,es;q=0.9', 'es'],
    ['es;q=0,en;q=0.1', 'en'],
    ['nl', 'en'],
    ['', 'en'],
    [null, 'en'],
  ])('reads %s as %s', (header, locale) => {
    expect(matchLocale(header)).toBe(locale);
  });
});

describe('getLocale', () => {
  it('uses the language chosen in the app before the browser language', async () => {
    requestWith({ cookie: 'en', acceptLanguage: 'es' });
    expect(await getLocale()).toBe('en');
  });

  it('uses the browser language before any choice', async () => {
    requestWith({ acceptLanguage: 'es-ES' });
    expect(await getLocale()).toBe('es');
  });

  it('ignores a choice it does not know', async () => {
    requestWith({ cookie: 'xx', acceptLanguage: 'es-ES' });
    expect(await getLocale()).toBe('es');
  });
});

describe('createTranslate', () => {
  it('fills in the values in both languages', () => {
    expect(createTranslate('es')('Vence en {days}d', { days: 2 })).toBe('Vence en 2d');
    expect(createTranslate('en')('Vence en {days}d', { days: 2 })).toBe('Expires in 2d');
  });

  it('leaves braces inside a value alone', () => {
    expect(createTranslate('en')('¿Eliminar {name}?', { name: '{name}' })).toBe('Delete {name}?');
  });
});

describe('translated texts', () => {
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

  it.each([
    ['en', en],
    ['it', itTexts],
    ['fr', frTexts],
    ['de', deTexts],
    ['pt', ptTexts],
  ])('%s has every text, keeping the same values as the Spanish texts', (_locale, texts) => {
    expect(Object.keys(texts)).toEqual(Object.keys(en));
    for (const [spanish, translated] of Object.entries(texts)) {
      expect(translated.trim(), spanish).not.toBe('');
      expect(placeholders(translated), spanish).toEqual(placeholders(spanish));
    }
  });

  it('are all used', () => {
    const code = sourceFiles('src').map((path) => readFileSync(path, 'utf8')).join('\n');
    const unused = Object.keys(en).filter((text) => !code.includes(`'${text.replaceAll('\n', '\\n')}'`));
    expect(unused).toEqual([]);
  });
});
