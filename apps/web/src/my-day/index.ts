import { t } from "@avraverse/platform/i18n";
import {
  type Hint,
  HintLadder,
  localDate,
  type Routine,
  type Step,
  StepTimer,
  type TimeTaken,
} from "@avraverse/routines";
import { type ApplyEdit, renderEditRoutine } from "./edit-routine";
import { type Shuffle, shuffleRandomly } from "./shuffle";
import "@avraverse/platform/ui/theme.css";
import "@avraverse/platform/ui/parts.css";
import "./my-day.css";

let questionCount = 0;

/** "Not yet, think again" plus whatever the hint holds, in order. */
const hintText = (hint: Hint): string =>
  [
    t("myDay.notYet"),
    hint.justDid && t("myDay.justDid", { word: hint.justDid.word }),
    hint.purpose && t("myDay.whatFor", { purpose: hint.purpose }),
    hint.comesBefore && t("myDay.comesBefore", { word: hint.comesBefore.word }),
  ]
    .filter(Boolean)
    .join(" ");

/** "20 seconds", "1 minute": information only, never a race. */
const tookText = ({ amount, unit }: TimeTaken): string => {
  if (unit === "second") return amount === 1 ? t("myDay.tookOneSecond") : t("myDay.tookSeconds", { amount });
  return amount === 1 ? t("myDay.tookOneMinute") : t("myDay.tookMinutes", { amount });
};

/** "☀️ Wake up", with the emoji hidden from screen readers. */
const stepLabel = (step: Step): (Node | string)[] => {
  const emoji = document.createElement("span");
  emoji.className = "my-day__emoji";
  emoji.setAttribute("aria-hidden", "true");
  emoji.textContent = step.emoji;

  const word = document.createElement("span");
  word.textContent = step.word;
  return [emoji, " ", word];
};

/**
 * The kids' view: shows the steps done so far and asks "What comes next?" with the
 * steps left in mixed order. Which step is next comes from the routines domain
 * (`HintLadder`, which also builds the hint after a wrong pick), not from this screen.
 * `tap` completes a step and returns the routine. `StepTimer` (also from the domain) says how
 * long each step took; a new view never knows when its first question appeared, so that step
 * shows no time. `now` is the clock, in ms.
 * `startNewDayIfNeeded` runs before every tap; when it returns true the view was replaced
 * and the tap ticks nothing. No edit controls here, only a "For parents" link.
 */
const renderKidsView = (
  initial: Routine,
  tap: (stepId: string) => Routine,
  startNewDayIfNeeded: () => boolean,
  openEditor: () => void,
  shuffle: Shuffle,
  now: () => number,
): HTMLElement => {
  let routine = initial;
  let hints = HintLadder.start();
  let timer = StepTimer.unknownStart();
  const took = new Map<string, TimeTaken>();

  const title = document.createElement("h2");
  title.className = "my-day__title";
  title.textContent = routine.name;

  const doneList = document.createElement("ul");
  doneList.className = "my-day__done-steps";
  doneList.setAttribute("aria-label", t("myDay.doneSoFar"));

  const question = document.createElement("h3");
  question.className = "my-day__question";
  question.id = `my-day-question-${++questionCount}`;
  question.tabIndex = -1;
  question.textContent = t("myDay.whatComesNext");

  const choices = document.createElement("div");
  choices.className = "my-day__steps";
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-labelledby", question.id);

  const hint = document.createElement("p");
  hint.className = "my-day__hint";
  hint.setAttribute("aria-live", "polite");

  const quiz = document.createElement("div");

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

  const choose = (step: Step) => {
    if (startNewDayIfNeeded()) return;
    const timed = timer.afterGuess(routine, step.id, now());
    timer = timed.timer;
    if (timed.took) took.set(step.id, timed.took);
    const guess = hints.afterGuess(routine, step.id);
    hints = guess.ladder;
    if (guess.hint) {
      hint.textContent = hintText(guess.hint);
      return;
    }
    routine = tap(step.id);
    hint.textContent = "";
    update();
    question.focus();
  };

  const update = () => {
    doneList.replaceChildren(
      ...routine.steps
        .filter((step) => step.isCompleted)
        .map((step) => {
          const item = document.createElement("li");
          item.append(...stepLabel(step));
          const time = took.get(step.id);
          if (time) {
            const span = document.createElement("span");
            span.className = "my-day__took";
            span.textContent = tookText(time);
            item.append(" ", span);
          }
          return item;
        }),
    );

    const left = routine.steps.filter((step) => !step.isCompleted);
    choices.replaceChildren(
      ...shuffle(left).map((step) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "my-day__step";
        button.append(...stepLabel(step));
        button.addEventListener("click", () => choose(step));
        return button;
      }),
    );
    quiz.replaceChildren(...(routine.isDone ? [] : [question, choices, hint]));

    progress.textContent = t("myDay.progress", routine.progress);
    done.textContent = routine.isDone ? t("myDay.done") : "";
  };

  const view = document.createElement("div");
  view.append(title, doneList, quiz, progress, done, forParents);
  update();
  return view;
};

/**
 * My Day: the kids' view, and the parents' "Edit routine" view behind a link.
 * `completeStep` lets the composition root decide what a right pick does (e.g. save it for `date`).
 * `shuffle` mixes the choices; tests pass a fixed order.
 * `today` gives the local day ("YYYY-MM-DD"); tests pass a fixed one. When the day changes
 * (checked when the page becomes visible and before every tap), the ticks are cleared.
 * `applyEdit` runs every parent's edit, so the composition root can save it.
 * `now` is the clock in ms, used to say how long each step took; tests pass a fake one.
 */
export const mountMyDay = (
  container: HTMLElement,
  initial: Routine,
  completeStep: (routine: Routine, stepId: string, date: string) => Routine = (routine, stepId) =>
    routine.complete(stepId),
  shuffle: Shuffle = shuffleRandomly,
  today: () => string = () => localDate(new Date()),
  applyEdit: ApplyEdit = (routine, change) => change(routine),
  now: () => number = Date.now,
): void => {
  let routine = initial;
  let shownDay = today();
  let editing = false;

  /** Clears the ticks when the day has changed since they were shown. */
  const startNewDayIfNeeded = (): boolean => {
    const day = today();
    if (day === shownDay) return false;
    shownDay = day;
    routine = routine.startNewDay();
    return true;
  };

  const screen = document.createElement("section");
  screen.className = "my-day";
  container.append(screen);

  const showKids = () => {
    editing = false;
    screen.replaceChildren(
      renderKidsView(
        routine,
        (stepId) => {
          routine = completeStep(routine, stepId, shownDay);
          return routine;
        },
        () => {
          if (!startNewDayIfNeeded()) return false;
          showKids();
          return true;
        },
        showEditor,
        shuffle,
        now,
      ),
    );
  };

  const showEditor = () => {
    editing = true;
    screen.replaceChildren(
      renderEditRoutine(routine, (edited) => {
        routine = edited;
        startNewDayIfNeeded();
        showKids();
      }, applyEdit),
    );
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !editing && startNewDayIfNeeded()) showKids();
  });

  showKids();
};
