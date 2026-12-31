// A haircut in the City, with that career open behind it: the chair writes the save, and the career has to read it again before its next step.
import { describe, expect, it } from "vitest";
import type { CareerSave } from "@/lib/career/contract";
import { careerDoor, movedSince, type Kept } from "@/lib/career/door";
import { keepCut } from "./keep-cut";

/** The phone's one spot, written as store.writeStep writes: only onto the save the writer began with. */
function phone() {
  let kept = { sport: "nba", slot: 0, seed: 1, updated: 5, wins: 0, player: { look: { hair: { style: "short", color: "#aa0000" }, beard: { style: "none", color: "#aa0000" } } } };
  const write = async (began: Kept, next: unknown) => (began.updated === kept.updated ? ((kept = next as typeof kept), true) : false);
  const load = async () => kept;
  const chair = () => keepCut({ hair: "afro", beard: "full" }, { load, list: async () => [{ updated: kept.updated }, null, null], write } as never, null, 9);
  return { read: () => kept, write, load: load as unknown as () => Promise<CareerSave>, chair };
}
const step = (s: object) => ({ ...s, wins: 1, updated: 12 }) as unknown as CareerSave;

describe("a haircut in the City and the career behind it", () => {
  it("refuses the next step from the save the screen still holds (what was lost)", async () => {
    const at = phone(), held = at.read(), door = careerDoor(held as never, at.write);
    expect(await at.chair()).toBe(true);
    expect(await door(step(held))).toBe(false);
    expect(at.read().wins).toBe(0);
    // (Not stuck: read again, the same step goes in.)
    const again = at.read();
    expect(await careerDoor(again as never, at.write)(step(again))).toBe(true);
    expect(at.read().wins).toBe(1);
  });
  it("is seen on the way back, so the career is read again first and nothing is lost", async () => {
    const at = phone(), held = at.read() as unknown as CareerSave;
    expect(await movedSince(held, at.load)).toBe(false);
    await at.chair();
    expect(await movedSince(held, at.load)).toBe(true);
    const fresh = at.read();
    expect(await careerDoor(fresh as never, at.write)(step(fresh))).toBe(true);
    expect(at.read().player.look.hair.style).toBe("afro");
  });
});
