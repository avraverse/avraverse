# Learning — exam simulator

Single-file interactive exam simulator (`index.html`), a learning subproject inside Avraverse, alongside `apps/workout`.

## What it does
- Practice exams modelled on Santillana 2.º Primaria units 1–9 titles, with generic exercises (no copied textbook content).
- Sober exam sheet on screen; game layer outside it (nickname ranking, never a real name).
- Timer, self-correction flow, history.
- Print blank A4 sheet and correction version for paper practice.

## Languages
The exam itself is always in Spanish, because understanding the Spanish instructions is the exercise. The interface around it (timer, highlighter, marking, history, backup) is in Spanish and English. It starts in the device's language (English when the device uses another one), and **Idioma / Language** at the bottom of the page changes it. Saved exams, marks and the CSV file stay in Spanish, so they work in either language.

The app stays in a single file, with only its tab and home-screen icons in `icons/`. It includes a copy of `packages/platform/i18n/standalone/avra-i18n.js`. Tests there check that the copy is the same and that no interface text is missing.

## Inspiration
Antonio Margheriti's X article on building an AI tutor for his kids in 15 minutes: https://x.com/0xAMargheriti/status/2135676651614667105
Inspired by the idea only; no prompts or text copied.

## Roadmap
- Diagnostic mode: find weak units before practising.
- Progress tracking per unit over time.
- Weekly test mode with spaced repetition of mistakes.
- Kids question themselves first; the app never hands over the answer ready-made.

## Privacy
Generic kid/parent wording only. No family names, faces, voices or schoolwork in this subproject.
