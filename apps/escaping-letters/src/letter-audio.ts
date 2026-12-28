// Recorded letter clips for every app language, one lazy chunk per
// language so a phone only downloads the language it uses. Heard even
// with 0 device TTS voices (Fabio's phone), no lang/voice mismatch.
export async function loadLetterAudio(lang: string): Promise<Record<string, string>> {
  switch (lang) {
    case 'en': return (await import('./audio/en')).LETTER_AUDIO;
    case 'it': return (await import('./audio/it')).LETTER_AUDIO;
    case 'fr': return (await import('./audio/fr')).LETTER_AUDIO;
    case 'de': return (await import('./audio/de')).LETTER_AUDIO;
    case 'pt': return (await import('./audio/pt')).LETTER_AUDIO;
    default: return (await import('./audio/es')).LETTER_AUDIO;
  }
}
