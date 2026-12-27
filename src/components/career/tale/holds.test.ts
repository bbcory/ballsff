import { describe, expect, it } from "vitest";
import type { CareerSave } from "@/lib/career/contract";
import { TALE_FACES } from "@/lib/career/tale/faces";
import { modelOf, someone } from "./people";

const save = { seed: 5, player: { sport: "nba", age: 17, num: "7", look: TALE_FACES[0]!.look, body: { ht: 76, wt: 200, arm: 80, hand: "right" }, gear: {} }, tale: { people: {} } } as unknown as CareerSave;
const team = { c: "#7a1c2b", c2: "#f3e6cc", word: "HOME" };

describe("what the story's people have with them", () => {
  it("Junie has her ball, Coach Amos his book and Lou the apron on; nobody else has anything", () => {
    const has = (id: string, name: string) => modelOf(someone(save, id, name, team.c), save.player, team).model.gear["home"]?.["holds"]?.split(":")[0];
    expect([has("junie", "Junie"), has("amos", "Coach Amos"), has("lou", "Lou"), has("parent", "Mom"), has("writer", "Dana Mercer")]).toEqual(["ball", "book", "apron", undefined, undefined]);
  });
});
