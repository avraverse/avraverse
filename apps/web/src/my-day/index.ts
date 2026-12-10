import { t } from "@avraverse/platform/i18n";
import type { Routine } from "@avraverse/routines";
import "./my-day.css";

/**
 * Shows a routine as big step buttons. A tap completes the step; the rules
 * (progress, done) come from the routines domain, not from this screen.
 * `completeStep` lets the composition root decide what a tap does (e.g. save it).
 */
export const mountMyDay = (
  container: HTMLElement,
  initial: Routine,
  completeStep: (routine: Routine, stepId: string) => Routine = (routine, stepId) =>
    routine.complete(stepId),
): void => {
  let routine = initial;

  const title = document.createElement("h2");
  title.className = "my-day__title";
  title.textContent = routine.name;

  const list = document.createElement("ul");
  list.className = "my-day__steps";

  const buttons = routine.steps.map((step) => {
    const emoji = document.createElement("span");
    emoji.className = "my-day__emoji";
    emoji.setAttribute("aria-hidden", "true");
    emoji.textContent = step.emoji;

    const word = document.createElement("span");
    word.textContent = step.word;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "my-day__step";
    button.append(emoji, " ", word);
    button.addEventListener("click", () => {
      routine = completeStep(routine, step.id);
      update();
    });

    const item = document.createElement("li");
    item.append(button);
    list.append(item);
    return { id: step.id, button };
  });

  const progress = document.createElement("p");
  progress.className = "my-day__progress";
  progress.setAttribute("role", "status");

  const done = document.createElement("p");
  done.className = "my-day__done";
  done.setAttribute("aria-live", "polite");

  const update = () => {
    for (const { id, button } of buttons) {
      const isCompleted = routine.steps.find((step) => step.id === id)?.isCompleted ?? false;
      button.setAttribute("aria-pressed", String(isCompleted));
    }
    progress.textContent = t("myDay.progress", routine.progress);
    done.textContent = routine.isDone ? t("myDay.done") : "";
  };

  const screen = document.createElement("section");
  screen.className = "my-day";
  screen.append(title, list, progress, done);
  container.append(screen);
  update();
};
