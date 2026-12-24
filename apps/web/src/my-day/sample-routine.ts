import { locales, t, textIn } from "@avraverse/platform/i18n";
import { Routine, type Step } from "@avraverse/routines";

const NAME_KEY = "sampleRoutine.name";

const sampleSteps = [
  { id: "wake-up", key: "sampleRoutine.wakeUp", emoji: "☀️" },
  { id: "brush-teeth", key: "sampleRoutine.brushTeeth", emoji: "🪥" },
  { id: "get-dressed", key: "sampleRoutine.getDressed", emoji: "👕" },
  { id: "breakfast", key: "sampleRoutine.breakfast", emoji: "🥣" },
] as const;

/** Sample data, in the current language, until routines come from parents. */
export const morningRoutine = (): Routine =>
  Routine.create({
    name: t(NAME_KEY),
    steps: sampleSteps.map(({ id, key, emoji }) => ({
      id,
      word: t(`${key}.word`),
      emoji,
      purpose: t(`${key}.purpose`),
    })),
  });

const isSampleText = (text: string, key: string): boolean =>
  locales.some((locale) => textIn(locale, key) === text);

/** A step nobody rewrote, in the current language. Any other step stays as the parent wrote it. */
const translated = (step: Step): Step => {
  const key = sampleSteps.find((sample) => sample.id === step.id)?.key;
  if (!key || !isSampleText(step.word, `${key}.word`)) return step;
  if (step.purpose === undefined) return { ...step, word: t(`${key}.word`) };
  if (!isSampleText(step.purpose, `${key}.purpose`)) return step;
  return { ...step, word: t(`${key}.word`), purpose: t(`${key}.purpose`) };
};

/**
 * A saved routine with its sample texts in the current language; what parents wrote is never
 * changed. The ticks start empty, as in every saved routine.
 */
export const inCurrentLanguage = (routine: Routine): Routine =>
  Routine.create({
    name: isSampleText(routine.name, NAME_KEY) ? t(NAME_KEY) : routine.name,
    steps: routine.steps.map(translated),
  });
