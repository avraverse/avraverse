import { appNames } from "@avraverse/platform/brand";
import { t } from "@avraverse/platform/i18n";
import { renderContact, renderLanguageChoice } from "@avraverse/platform/ui";
import {
  DuplicateStepError,
  PositionOutOfRangeError,
  PurposeNamesStepError,
  type Routine,
  UnknownStepError,
} from "@avraverse/routines";

/** Turns a step word into its id ("Brush teeth" → "brush-teeth"). */
const stepId = (word: string): string =>
  word
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

/** A clear message for an edit the routines domain rejected. Anything else is a bug and is re-thrown. */
const rejectionMessage = (error: unknown, word: string): string => {
  if (error instanceof DuplicateStepError) return t("editRoutine.errors.duplicateStep", { word });
  if (error instanceof UnknownStepError) return t("editRoutine.errors.unknownStep");
  if (error instanceof PositionOutOfRangeError) return t("editRoutine.errors.positionOutOfRange");
  if (error instanceof PurposeNamesStepError) return t("editRoutine.errors.purposeNamesStep", { word });
  throw error;
};

const iconButton = (text: string, name: string, onClick: () => void): HTMLButtonElement => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "edit-routine__action";
  button.textContent = text;
  button.setAttribute("aria-label", name);
  button.addEventListener("click", onClick);
  return button;
};

const labelledInput = (
  text: string,
  required = true,
): { label: HTMLLabelElement; input: HTMLInputElement } => {
  const input = document.createElement("input");
  input.required = required;
  const label = document.createElement("label");
  label.className = "edit-routine__field";
  label.append(text, input);
  return { label, input };
};

/** Runs an edit on the routine; the composition root decides what else happens (e.g. saving it). */
export type ApplyEdit = (routine: Routine, change: (current: Routine) => Routine) => Routine;

/**
 * The parent view: add, remove and move steps, and write what each step is for. Every rule comes from `Routine`;
 * this view only calls it and shows what it says. `onBack` gets the edited routine.
 * Every edit goes through `applyEdit`; a rejected edit throws and changes nothing.
 */
export const renderEditRoutine = (
  initial: Routine,
  onBack: (routine: Routine) => void,
  applyEdit: ApplyEdit = (routine, change) => change(routine),
): HTMLElement => {
  let routine = initial;

  const title = document.createElement("h2");
  title.className = "my-day__title";
  title.textContent = t("editRoutine.title");

  const list = document.createElement("ul");
  list.className = "edit-routine__steps";

  const message = document.createElement("p");
  message.className = "edit-routine__message";
  message.setAttribute("role", "alert");

  const edit = (change: (current: Routine) => Routine, word: string): boolean => {
    try {
      routine = applyEdit(routine, change);
    } catch (error) {
      message.textContent = rejectionMessage(error, word);
      return false;
    }
    message.textContent = "";
    renderList();
    return true;
  };

  const renderList = () => {
    const last = routine.steps.length - 1;
    list.replaceChildren(
      ...routine.steps.map((step, index) => {
        const label = document.createElement("span");
        label.className = "edit-routine__word";
        label.textContent = `${step.emoji} ${step.word}`;

        const up = iconButton("↑", t("editRoutine.moveUp", { word: step.word }), () =>
          edit((r) => r.moveStep(step.id, index - 1), step.word),
        );
        up.disabled = index === 0;

        const down = iconButton("↓", t("editRoutine.moveDown", { word: step.word }), () =>
          edit((r) => r.moveStep(step.id, index + 1), step.word),
        );
        down.disabled = index === last;

        const remove = iconButton("✕", t("editRoutine.remove", { word: step.word }), () =>
          edit((r) => r.removeStep(step.id), step.word),
        );

        const purpose = labelledInput(t("editRoutine.purposeOf", { word: step.word }), false);
        purpose.label.classList.add("edit-routine__purpose");
        purpose.input.value = step.purpose ?? "";
        purpose.input.addEventListener("change", () =>
          edit((r) => r.setPurpose(step.id, purpose.input.value), step.word),
        );

        const item = document.createElement("li");
        item.className = "edit-routine__step";
        item.append(label, up, down, remove, purpose.label);
        return item;
      }),
    );
  };

  const word = labelledInput(t("editRoutine.word"));
  const emoji = labelledInput(t("editRoutine.emoji"));
  const purpose = labelledInput(t("editRoutine.purpose"), false);

  const add = document.createElement("button");
  add.type = "button";
  add.textContent = t("editRoutine.add");

  const form = document.createElement("form");
  form.className = "edit-routine__add";
  form.append(word.label, emoji.label, purpose.label, add);
  add.addEventListener("click", () => {
    if (!form.reportValidity()) return;
    const text = word.input.value.trim();
    const added = edit(
      (r) =>
        r.addStep({
          id: stepId(text),
          word: text,
          emoji: emoji.input.value.trim(),
          purpose: purpose.input.value,
        }),
      text,
    );
    if (added) form.reset();
  });

  const back = document.createElement("button");
  back.type = "button";
  back.className = "edit-routine__back";
  back.textContent = t("editRoutine.back");
  back.addEventListener("click", () => onBack(routine));

  const view = document.createElement("div");
  view.className = "edit-routine";
  view.append(title, list, message, form, back, renderLanguageChoice(), renderContact(appNames.myDay));
  renderList();
  return view;
};
