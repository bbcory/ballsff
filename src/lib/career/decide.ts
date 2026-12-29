/**
 * Career · "Decide for me" (Cory, Dec 28: whoever only plays games gets through everything). For any stop that asks him to pick,
 * what the screen would have him tap, in order.
 *
 * The rule it holds: it never ends or gives up anything for good. As long as he can play, he plays on; people are kept; he stays
 * with his team until he has to move; a contract goes to the most money; from college it goes on to the draft. "Retire" and the rest of
 * LEAVES are otherwise taken only when the page offers nothing else, and whatever is here can still be tapped by hand.
 */
import type { Todo } from "./contract";
import { dealOf } from "./deal";

/** The answer wanted on a page, by the page: never left to the order the options come in. */
const WANTED: Record<string, string> = {
  // (Retiring can't be undone, whatever he said last year: both sports.)
  retire: "play",
  "p:retire": "play",
  // (After a college season: see NEXT below.)
  decide: "stay",
  "c:next": "stay",
  portal: "back",
  "c:portal-pick": "stay",
  stayin: "in",
  "c:redshirt": "no",
  // (Looking at schools: done looking.)
  visit: "done",
  agent: "family",
  "pre:agent": "steady",
  "p:camp": "camp",
};

/** What gives something up: never taken while anything else is open. ("done" elsewhere is leaving a teammate behind.) */
export const LEAVES: readonly string[] = ["retire", "done", "trade", "portal", "declare"];

/** After a college season. Where the draft is the story's way on, the world lists it first (school is a small part, Cory, Dec 27): then he goes. */
const NEXT: readonly string[] = ["decide", "c:next"];
export const goesOn = (todo: Todo): boolean => NEXT.includes(todo.id) && todo.options?.[0]?.id === "declare" && !todo.options[0].locked;

/** The option ids to take, in order (one for most; as many as the page asks for). Empty: nothing to pick. */
export function decideFor(todo: Todo): string[] {
  const open = (todo.options ?? []).filter((o) => !o.locked);
  if (!open.length) return [];
  if (todo.many) return open.filter((o) => o.id !== todo.many!.also).slice(0, todo.many.n).map((o) => o.id);
  if (goesOn(todo)) return ["declare"];
  const wanted = open.find((o) => o.id === WANTED[todo.id]);
  if (wanted) return [wanted.id];
  const kept = open.filter((o) => !LEAVES.includes(o.id));
  if (todo.kind === "contract") {
    const most = kept.map((o) => ({ id: o.id, total: dealOf(o)?.total ?? 0 })).sort((a, b) => b.total - a.total)[0];
    if (most?.total) return [most.id];
  }
  return [(kept[0] ?? open[0]!).id];
}
