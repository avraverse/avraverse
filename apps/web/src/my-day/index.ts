import { t } from "@avraverse/platform/i18n";
import type { Routine } from "@avraverse/routines";
import { renderEditRoutine } from "./edit-routine";
import "./my-day.css";

/**
 * The kids' view: big step buttons. A tap completes the step; the rules
 * (progress, done) come from the routines domain, not from this screen.
 * `tap` returns the routine after the tap. No edit controls here, only a "For parents" link.
 */
const renderKidsView = (
  initial: Routine,
  tap: (stepId: string) => Routine,
  openEditor: () => void,
): HTMLElement => {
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
      routine = tap(step.id);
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

  const forParents = document.createElement("button");
  forParents.type = "button";
  forParents.className = "my-day__for-parents";
  forParents.textContent = t("myDay.forParents");
  forParents.addEventListener("click", openEditor);

  const update = () => {
    for (const { id, button } of buttons) {
      const isCompleted = routine.steps.find((step) => step.id === id)?.isCompleted ?? false;
      button.setAttribute("aria-pressed", String(isCompleted));
    }
    progress.textContent = t("myDay.progress", routine.progress);
    done.textContent = routine.isDone ? t("myDay.done") : "";
  };

  const view = document.createElement("div");
  view.append(title, list, progress, done, forParents);
  update();
  return view;
};

/**
 * My Day: the kids' view, and the parents' "Edit routine" view behind a link.
 * `completeStep` lets the composition root decide what a tap does (e.g. save it).
 */
export const mountMyDay = (
  container: HTMLElement,
  initial: Routine,
  completeStep: (routine: Routine, stepId: string) => Routine = (routine, stepId) =>
    routine.complete(stepId),
): void => {
  let routine = initial;

  const screen = document.createElement("section");
  screen.className = "my-day";
  container.append(screen);

  const showKids = () =>
    screen.replaceChildren(
      renderKidsView(
        routine,
        (stepId) => {
          routine = completeStep(routine, stepId);
          return routine;
        },
        showEditor,
      ),
    );

  const showEditor = () =>
    screen.replaceChildren(
      renderEditRoutine(routine, (edited) => {
        routine = edited;
        showKids();
      }),
    );

  showKids();
};
