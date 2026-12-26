import { describe, expect, it } from "vitest";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { outfitText } from "@/components/park/clothes/wear";
import { type RoomSeatView, standing, wordFor } from "./room-look";

const seat = (o: Partial<RoomSeatView>): RoomSeatView => ({ name: "Dre", kind: "person", you: false, host: false, ready: false, ...o });
describe("the squad in the waiting room", () => {
  it("stands three men up, a spot nobody has in the dark", () => {
    const m = standing([seat({ you: true, host: true }), seat({}), seat({ kind: "computer", name: "Computer" })]);
    expect(m.map((x) => !!x.dark)).toEqual([false, false, true]);
    expect(standing([]).some((x) => x.dark)).toBe(false);
  });
  it("puts a friend in his own clothes, and in ours when his text is no outfit", () => {
    const his = { ...SQUAD_NOW["mate2"]!, topA: "#aa3366" };
    expect(standing([seat({}), seat({ outfit: outfitText(his) })])[1]!.outfit).toEqual(his);
    expect(standing([seat({}), seat({ outfit: "nonsense" })])[1]!.outfit).toEqual(SQUAD_NOW["mate1"]);
  });
  it("stands a friend's own player there, and the stand-in until he has come", () => {
    const man = { j: "50", ht: 86, wt: 330, look: { skin: "#46281b" } };
    const m = standing([seat({ man }), seat({}), seat({ kind: "computer", man })]);
    expect(m[0]).toMatchObject({ num: "50", ht: 86, wt: 330, look: man.look });
    expect(m[1]).toEqual(standing([])[1]);
    // (A place nobody has is never somebody's own player.)
    expect(m[2]!.ht).toBe(standing([])[2]!.ht);
    expect(m.map((x) => x.id)).toEqual(["you", "mate1", "mate2"]);
    expect(standing([], 1).map((x) => x.id)).toEqual(["away0", "away1", "away2"]);
  });
  it("stands somebody as the man he keeps, whatever his place in the row", () => {
    expect(standing([seat({ spot: "mate2" }), seat({ spot: "mate1" })]).slice(0, 2).map((x) => x.id)).toEqual(["mate2", "mate1"]);
  });
  it("says one thing about each", () => {
    expect([seat({ kind: "computer", ready: true }), seat({ host: true }), seat({ ready: true }), seat({})].map(wordFor)).toEqual(["for now", "Host", "Ready", "Getting ready"]);
  });
});
