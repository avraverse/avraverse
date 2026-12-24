/** A day with no time, written "YYYY-MM-DD". */
export type CalendarDate = string;

export const isCalendarDate = (value: string): value is CalendarDate =>
  /^\d{4}-\d{2}-\d{2}$/.test(value);

/** The day in UTC, the time zone in which the saved dates are compared. */
export const calendarDate = (date: Date): CalendarDate => date.toISOString().slice(0, 10);
