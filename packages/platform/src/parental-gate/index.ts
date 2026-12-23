/** A multiplication a grown-up answers before anything that leaves the app opens. */
export type GateQuestion = { readonly a: number; readonly b: number };

/** `random` returns 0 to 1, like Math.random; both numbers are 6 to 9. */
export const askGateQuestion = (random: () => number = Math.random): GateQuestion => ({
  a: 6 + Math.floor(random() * 4),
  b: 6 + Math.floor(random() * 4),
});

export const passesGate = ({ a, b }: GateQuestion, answer: string): boolean =>
  answer.trim() !== "" && Number(answer) === a * b;
