/**
 * Career · "Decide for me" (Cory, Dec 28: whoever only plays games gets through everything). For any stop that asks him to pick,
 * the sensible answer: what the screen would have him tap, in order. Offers and schools are listed best first by both sports.
 */
import type { Todo } from "./contract";

/** The answer wanted where the first one listed isn't the sensible one. */
const WANTED = [
  // (Visits: done looking. The draft question: he goes. Agent: the steady one. Camp over a trade.)
  "done", "declare", "steady", "family", "camp", "in",
];

/** The option ids to take, in order (one for most; as many as the page asks for). Empty: nothing to pick. */
export function decideFor(todo: Todo): string[] {
  const open = (todo.options ?? []).filter((o) => !o.locked);
  if (!open.length) return [];
  if (todo.many) return open.filter((o) => o.id !== todo.many!.also).slice(0, todo.many.n).map((o) => o.id);
  return [(open.find((o) => WANTED.includes(o.id)) ?? open[0]!).id];
}
