/** Career — reads an offer out of what the world says about it ("4 years, $12M a year"), so the contract table can compare them. Pure. */
import type { Todo } from "./contract";

export interface DealLine {
  years: number;
  /** Thousands of dollars: a year, and all of it. */
  per: number;
  total: number;
  /** Whatever else the world said about it. */
  rest: string;
}
const amount = (n: string, u: string) => Number(n) * (u === "M" ? 1000 : 1);
export const dollars = (k: number) => (k >= 1000 ? `$${(k / 1000).toFixed(k >= 100_000 || k % 1000 < 50 ? 0 : 1)}M` : `$${Math.round(k)}K`);

export function dealOf(o: NonNullable<Todo["options"]>[number]): DealLine | null {
  const s = o.note ?? "";
  const y = /(\d+|One|Two-way deal)(?:[ -]years?)?/i.exec(s);
  const m = /\$([\d.]+)\s?([MK])( a year)?/.exec(s);
  if (!y || !m) return null;
  const years = Number(y[1]) || 1;
  const cash = amount(m[1]!, m[2]!);
  const each = !!m[3] || /a year/.test(s);
  const rest = s.replace(y[0], "").replace(m[0], "").replace(/a year|\babout\b/g, "").replace(/^[\s,.:]+|[\s,]+$/g, "").replace(/\s*,\s*,\s*/g, ", ").trim();
  return { years, per: each ? cash : cash / years, total: each ? cash * years : cash, rest: rest.length > 3 ? rest[0]!.toUpperCase() + rest.slice(1) : "" };
}
/** What his agent says about the table: only what the numbers show. */
export function agentSays(deals: { name: string; d: DealLine }[]): string {
  if (!deals.length) return "Nobody's called yet. That's not the same as nobody calling.";
  if (deals.length === 1) return "One offer. We can sign it, or we can see who else picks up the phone.";
  if (new Set(deals.map((x) => x.name)).size === 1) return "Same team, more than one way to do it. Long means safe. Short means we're back here sooner, for better or worse.";
  const total = [...deals].sort((a, b) => b.d.total - a.d.total)[0]!;
  const per = [...deals].sort((a, b) => b.d.per - a.d.per)[0]!;
  return total.name === per.name ? `The most money is with the ${total.name}, any way you count it. Money isn't the only thing on the table.` : `The most money in all is with the ${total.name}. The ${per.name} pay more each year, and you'd be back at this table sooner.`;
}
