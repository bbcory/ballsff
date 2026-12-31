/** The one sentence on the MVP card that knows the history: first, in a row, his again, or your third different one. */
const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const ord = (n: number) => ORD[n] ?? `${n}th`;

export interface Win {
  id: string;
  s: number;
}

/** `wins`: every one your team (or you, `you`) has had, this season's included. */
export function mvpLine(wins: readonly Win[], now: Win, what = "MVP", you = false): string {
  const past = wins.filter((w) => w.s <= now.s);
  if (past.length <= 1) return `Your first ${what}.`;
  const his = new Set(past.filter((w) => w.id === now.id).map((w) => w.s));
  let row = 0;
  while (his.has(now.s - row)) row++;
  if (row > 1) return you ? `${COUNT[row] ?? row} in a row.` : `His ${ord(row)} in a row.`;
  if (his.size > 1) return you ? `Your ${ord(his.size)} ${what}.` : `His ${ord(his.size)}.`;
  return `Your ${ord(new Set(past.map((w) => w.id)).size)} different ${what}.`;
}
