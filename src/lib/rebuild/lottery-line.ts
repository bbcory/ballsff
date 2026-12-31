/** What lottery night meant for you, in one line. */
const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth"];
const nth = (n: number) => NTH[n - 1] ?? `number ${n}`;

export function lotteryLine(pick: number, before: number, top?: string): string {
  if (pick === 1) return `You're picking first.${top ? ` ${top} is waiting.` : ""}`;
  if (pick === before) return `No move. You're picking ${nth(pick)}.`;
  return `${pick < before ? `Up ${before - pick}` : `Down ${pick - before}`}. You're picking ${nth(pick)}.`;
}
