/** City · whose night it is at the Cage: the man he meets next, from the row on this phone. Kept apart from the doors, so that asking costs nothing. */
import { oneMan } from "@/lib/park/game/one";
import { phone } from "@/lib/park/kept";
import { keptOne } from "@/lib/park/one-kept";
import { BOSS } from "./hoops-paint";

/** Whose team is on the wall: the man he meets next. */
export function cageBoss(): { name: string; a: string; b: string } {
  const t = nextMan().team;
  return { name: t.name.toUpperCase(), a: t.c, b: "#1b1b1b" };
}
export function nextMan() {
  const k = keptOne(phone());
  return oneMan(k.game?.number ?? (k.offer ?? k.row.won).length + 1);
}
/** Said to whatever is painted from now on. True = it is another team than before. */
export function tonight(): boolean {
  const was = BOSS.name;
  Object.assign(BOSS, cageBoss());
  return BOSS.name !== was;
}
