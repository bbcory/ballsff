/**
 * Whose sideline is happy about what just happened, and whose isn't (arcade look). Until Dec 30, 2026 both benches jumped for everything: the defense's own coaches threw their arms up when they
 * were scored on. The offense's bench is always on the left (arcade-people.ts `sidelines`). Pictures only.
 */
import type { PlayResult, PlaySim } from "@/lib/rebuild/play/sim";

/** 1 = the offense's bench is glad and the other isn't, -1 = the other way round, null = this says nothing about it. */
export function joyOf(ev: string, sim: Pick<PlaySim, "byId" | "result">): 1 | -1 | null {
  const [word = "", by = ""] = ev.split(":");
  if (word === "td") return sim.result?.defTd ? -1 : 1;
  if (word === "pick" || word === "fumble" || word === "sack") return -1;
  if (word === "catch" || word === "broken" || word === "truck") return 1;
  if (word === "ko") {
    // ("ko:<how>:<who hit>:<who was hit>")
    const side = sim.byId.get(ev.split(":")[2] ?? by)?.side;
    return side === "o" ? 1 : side === "d" ? -1 : null;
  }
  return null;
}

/** How loud a catch is by how far down the field it was made (yards past the line): a short one hardly moves anybody. (Until Dec 31, 2026 a catch for one yard had two thirds of the bench jumping.) */
export const caughtAt = (past: number): number => (past >= 25 ? 1 : past >= 15 ? 0.6 : past >= 5 ? 0.2 : 0);

/**
 * What the whole down was worth, said once as it ends: `k` how many of them it moves (0 to 1), `joy` as above. A third or fourth down comes first, made or not, then the yards.
 * Null: nothing worth it, or its own word has been said (touchdown, turnover, sack). `down` 0 = not known.
 */
export function downJoy(res: Pick<PlayResult, "kind" | "yards" | "td">, down: number, toGo: number): { k: number; joy: 1 | -1 } | null {
  if (res.td || res.kind === "int" || res.kind === "fum" || res.kind === "sack") return null;
  if (down >= 3 && toGo > 0) return { k: down > 3 ? 1 : 0.6, joy: res.yards >= toGo ? 1 : -1 };
  return res.yards >= 25 ? { k: 1, joy: 1 } : res.yards >= 15 ? { k: 0.6, joy: 1 } : null;
}
