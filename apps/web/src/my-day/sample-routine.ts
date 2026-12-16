import { Routine } from "@avraverse/routines";

/** Sample data until routines come from parents. */
export const morningRoutine = Routine.create({
  name: "Morning",
  steps: [
    { id: "wake-up", word: "Wake up", emoji: "☀️", purpose: "open your eyes and start the day" },
    { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose: "keep your smile clean" },
    { id: "get-dressed", word: "Get dressed", emoji: "👕", purpose: "be ready to go outside" },
    { id: "breakfast", word: "Breakfast", emoji: "🥣", purpose: "have energy for school" },
  ],
});
