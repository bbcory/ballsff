import { expect, it } from "vitest";
import type { CareerSave } from "../contract";
import { newStory } from "../story/engine";
import { begin, testKit } from "../nba/world/testkit";
import { CHAIR } from "../nba/tale/chair";
import { apart } from "./engine";

it("keeps the chapter's surnames to the chapter's people", () => {
  const save = begin(testKit(), { seed: 1, pos: "SG" });
  const names = CHAIR.people(save).filter((x) => x.name.includes(" ")).map((x) => x.name.split(" ").pop());
  for (let seed = 1; seed <= 200; seed++) {
    const one: CareerSave = { ...save, story: newStory(seed, "Player") };
    const after = apart([CHAIR], one);
    for (const n of Object.values(after)) expect(names).not.toContain(n.split(" ").pop());
    expect(apart([CHAIR], { ...one, story: { ...one.story, cast: after } })).toEqual(after);
  }
});
