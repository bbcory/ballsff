/** The App Spotlight's spare: a different feature for the same day, ready to record when the planned one can't be. Null = already on the spare. */
import { spotOf } from "./post-agent-videos/app-spotlight";
import { writeWithoutAi } from "./post-agent-writer";

export function spareSpot(data: Record<string, unknown>) {
  const s = data["spare"] as { feature?: unknown; sport?: unknown; seed?: unknown } | undefined;
  if (!s || typeof s.feature !== "string" || typeof s.sport !== "string") return null;
  const seed = Number(s.seed) || 1;
  const b = spotOf(s.feature, s.sport, seed, Number(data["episode"]) || 1);
  return b ? { data: b.data, facts: b.facts, caption: String(writeWithoutAi("app-spotlight", b.facts, seed)["caption"]) } : null;
}
