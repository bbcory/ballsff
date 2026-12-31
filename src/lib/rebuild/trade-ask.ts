/** The one question before a trade or a cut that can't be taken back (new look): it names the men. */
const list = (x: string[]) => (x.length <= 2 ? x.join(" and ") || "nothing" : `${x[0]}, ${x[1]} and ${x.length - 2} more`);
export const tradeAsk = (give: string[], get: string[]) => `Trade ${list(give)} for ${list(get)}?`;
export const cutAsk = (names: string[]) => `Cut ${list(names)}?`;
/** "a 2nd-rounder", and the year when it isn't this one's. */
export function pickWord(year: number, now: number, round: number): string {
  const nth = ["", "1st", "2nd", "3rd"][round] ?? `${round}th`;
  return `${year === now ? (round === 8 ? "an" : "a") : `a ${year}`} ${nth}-rounder`;
}
