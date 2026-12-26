/** Free football: a person's thumb. He aims for the top of the jump, is off by this much (seconds, one in three worse), stands this far off, and can't press before he has seen the ball for a quarter of a second.   bun scripts/air/thumb.ts */
import { makeRng } from "../../src/lib/games/rng";
import { THROWS, type AirMode, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { one } from "./feel";
import { watch } from "./see";
for (const mode of ["alone", "covered", "corner"] as AirMode[]) for (const [who, sd, off] of [["good", 0.06, 0.35], ["average", 0.13, 0.7], ["first time", 0.24, 1.1]] as const) {
  const line: string[] = [];
  for (const kind of Object.keys(THROWS) as Throw[]) {
    if (kind === "chest" || (mode !== "alone" && kind === "low")) continue;
    const seen = watch(mode, kind, 1).first, n = 60, got: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const r = makeRng(i * 7 + 1), s = one(mode, kind, i + 1, Math.max(0.01, Math.min(seen - 0.25, (kind === "low" ? 0.24 : kind === "over" || kind === "wide" ? 0.32 : 0.36) + r.normal() * sd)), 0.35 + r.normal() * off * 0.6); const k = s.end?.kind ?? "missed"; got[k] = (got[k] ?? 0) + 1; }
    const pc = (...k: string[]) => Math.round((100 * k.reduce((t, x) => t + (got[x] ?? 0), 0)) / n);
    line.push(mode === "corner" ? `${kind} picked ${pc("picked")} away ${pc("knocked", "dropped", "missed")}` : `${kind} ${pc("caught")}+${pc("saved")} juggled${mode === "covered" ? `, theirs ${pc("picked")}` : ""}`);
  }
  console.log(mode.padEnd(8), who.padEnd(11), line.join(" | "));
}
