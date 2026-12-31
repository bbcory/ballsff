/** The scene before a practice or a drill, where nobody is on the other side; and before a game at the Park, whose teams have letters and no helmet. */
import type { TipKind } from "../gameday/loading-tip";
import type { StartInfo, StartSide } from "./scene";

type Colors = { c: string; c2: string };
export const soloStart = (sport: "nfl" | "nba", me: StartSide, what: string, o: { line?: string; head?: string; upright?: boolean; tips?: readonly TipKind[] } = {}): StartInfo => ({
  sport,
  a: me,
  b: { c: me.c2, c2: me.c, name: what, line: o.line },
  head: o.head,
  upright: o.upright,
  tips: o.tips ?? (sport === "nfl" ? ["football"] : ["hoops"]),
});
/** His five are blue wherever he plays at the Park. */
const HIM: StartSide = { ab: "YOU", c: "#1d4ed8", c2: "#f8fafc", name: "Your team", plain: true };
export const parkStart = (sport: "nfl" | "nba", them: Colors & { ab: string; name: string; line?: string | undefined }, o: { head?: string | undefined; me?: string | undefined; line?: string | undefined; tips: readonly TipKind[] }): StartInfo => ({
  sport,
  a: { ab: them.ab, c: them.c, c2: them.c2, name: them.name, line: them.line, plain: true },
  b: { ...HIM, name: o.me ?? HIM.name },
  head: o.head,
  line: o.line,
  tips: o.tips,
});
