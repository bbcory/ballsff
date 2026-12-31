/**
 * Whose sideline is happy about what just happened, and whose isn't (arcade look). Until Dec 30, 2026 both benches jumped for everything: the defense's own coaches threw their arms up when they
 * were scored on. The offense's bench is always on the left (arcade-people.ts `sidelines`). Pictures only.
 */
import type { PlaySim } from "@/lib/rebuild/play/sim";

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
