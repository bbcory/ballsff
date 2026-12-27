import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SWITCHES, STAND_IN } from "./switches";
import type { SoundId } from "./bodies";

describe("the ready plans for the recordings", () => {
  const plans = ["hoops", "foot"].map(
    (s) =>
      JSON.parse(readFileSync(`scripts/sound/plan/${s}.json`, "utf8")) as {
        sport: string;
        sounds: { id: SoundId; takes: number; long: number; loud: number; goes?: boolean }[];
      },
  );
  // (Off since Dec 27, their takes kept in the tape until better ones replace them.)
  const RESTING = ["catchTwo", "pads", "padsHard", "cleat"];
  it("ask only for sounds that are on, never for one that is another's stand-in", () => {
    for (const p of plans)
      for (const w of p.sounds) {
        expect(SWITCHES[w.id] || RESTING.includes(w.id), `${p.sport} ${w.id}`).toBe(true);
        expect(STAND_IN[w.id]).toBeUndefined();
      }
  });
  // (One, where the recordings hold only one of that thing.)
  it("the dribble has six to eight takes, everything else one to four", () => {
    for (const p of plans)
      for (const w of p.sounds) {
        const [from, to] = w.id === "woodHard" || w.id === "stoneHard" ? [6, 8] : [1, 4];
        expect(w.takes >= from && w.takes <= to, `${p.sport} ${w.id}`).toBe(true);
      }
  });
  it("between them they cover everything that is on", () => {
    const all = new Set(plans.flatMap((p) => p.sounds.map((w) => w.id)));
    expect(
      (Object.keys(SWITCHES) as SoundId[]).filter((id) => SWITCHES[id] && !all.has(id)),
    ).toEqual([]);
  });
});
