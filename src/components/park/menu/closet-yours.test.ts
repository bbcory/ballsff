import { describe, expect, it } from "vitest";
import { DRIP_ONE } from "@/components/park/clothes/drip-one";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { TEAM_PIECES } from "@/lib/park/team-pieces";
import { yours } from "./closet-yours";

const him = SQUAD_NOW["you"]!;

describe("the closet's Yours", () => {
  it("lists what was bought and what was won, and a tap puts it on", () => {
    const tee = DRIP_ONE[0]!;
    const shoes = { id: "shoe:All white", name: "All white", set: { shoes: "court", shoe: "#f4f4f2" } };
    const all = yours([{ id: tee.id, name: tee.name, set: {} }, shoes], [TEAM_PIECES[7]!]);
    expect(all.map((x) => x.name)).toEqual([tee.name, "All white", TEAM_PIECES[7]!.name]);
    for (const x of all) {
      const after = x.put(him);
      expect(x.on(after), x.name).toBe(true);
    }
    expect(all[0]!.put(him).top).toBe("tee");
  });
  it("is empty for one who has nothing yet", () => {
    expect(yours([], [])).toEqual([]);
  });
});
