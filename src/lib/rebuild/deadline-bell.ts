/** The trade deadline just passed: your deals, and the league's biggest one. Null outside the few days after it. */
import type { RebuildSave } from "./season";
import { phaseOf } from "./phase";
import { DAY } from "./nba/cba";
import type { NbaSave } from "./nba/save";

export type Bell = { mine: string[]; biggest?: string };
const bell = (mine: string[], biggest: string | undefined): Bell => ({ mine: mine.length ? mine.slice(0, 3) : ["You stood pat."], ...(biggest ? { biggest: `Biggest deal: ${biggest}` } : {}) });

export function footballBell(save: RebuildSave): Bell | null {
  if (["offseason", "wrapup"].includes(phaseOf(save).kind) || save.week <= save.deadline || save.week > save.deadline + 2) return null;
  const deals = save.tx.filter((x) => x.k === "trade" && x.s === save.season && x.w >= 1 && x.w <= save.deadline);
  const best = (ids: string[] = []) => Math.max(0, ...ids.map((id) => save.players.find((p) => p.id === id)?.ovr ?? 0));
  const other = deals.filter((x) => !x.t.includes(save.team)).sort((a, b) => best(b.ids) - best(a.ids))[0];
  return bell(deals.filter((x) => x.t.includes(save.team)).map((x) => x.txt), other?.txt);
}

export function basketballBell(save: NbaSave): Bell | null {
  if (save.league || save.watch || save.phase !== "reg" || save.day <= DAY.deadline || save.day > DAY.deadline + 7) return null;
  const deals = save.news.filter((n) => n.k === "trade" && n.s === save.season && n.d <= DAY.deadline);
  const other = deals.filter((n) => n.tm !== save.team).sort((a, b) => (b.big ?? 0) - (a.big ?? 0))[0];
  return bell(deals.filter((n) => n.tm === save.team).map((n) => n.x ?? n.t), other?.x);
}
