import { expect, it } from "vitest";
import { down } from "../../../../scripts/air/two";
import { L, play } from "../../../../scripts/air/feel";
import { makeRng } from "@/lib/games/rng";
import { newDrive, twoOnTwo } from "@/lib/park/football/two/drive";
import { setParkField } from "@/lib/park/field";
import { AGAIN, Again } from "./again";

it("is off as it ships", () => expect(AGAIN.on).toBe(false));
it("plays a great one again exactly as it was, and leaves the real one alone", () => {
  setParkField("lot");
  let shown = 0, great = 0;
  for (let n = 0; n < 40; n++) {
    const born = () => twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(n * 7 + 1) }, newDrive(), "B"), s = born(), a = new Again(s, born());
    down(s, "good", n);
    const was = JSON.stringify([s.t, s.end, s.wr.x, s.wr.y, s.events.length]);
    if (a.at === null) continue;
    great++;
    if (!a.begins()) continue;
    shown++;
    while (!a.over) a.step();
    expect(a.twin.end?.kind).toBe(s.end?.kind);
    expect(a.twin.wr.id).toBe(s.wr.id);
    expect(JSON.stringify([s.t, s.end, s.wr.x, s.wr.y, s.events.length])).toBe(was);
  }
  setParkField(null);
  expect(great).toBeGreaterThan(3);
  expect(shown).toBe(great);
}, 60000);
