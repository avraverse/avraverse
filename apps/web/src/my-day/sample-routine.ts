import { Routine } from "@avraverse/routines";

/** Sample data until routines come from parents (no storage yet). */
export const morningRoutine = Routine.create({
  name: "Morning",
  steps: [
    { id: "wake-up", word: "Wake up", emoji: "☀️" },
    { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
    { id: "get-dressed", word: "Get dressed", emoji: "👕" },
    { id: "breakfast", word: "Breakfast", emoji: "🥣" },
  ],
});
