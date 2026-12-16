export class RoutineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnknownStepError extends RoutineError {
  constructor(stepId: string) {
    super(`Step "${stepId}" is not in this routine`);
  }
}

export class PositionOutOfRangeError extends RoutineError {
  constructor(position: number, stepCount: number) {
    super(
      `Position ${position} is out of range (must be an integer from 0 to ${stepCount - 1})`,
    );
  }
}

export class DuplicateStepError extends RoutineError {
  constructor(stepId: string) {
    super(`Step "${stepId}" is already in this routine`);
  }
}

export class PurposeNamesStepError extends RoutineError {
  constructor(stepId: string) {
    super(`The purpose of step "${stepId}" names the step itself`);
  }
}
