/** Chapter 1 in a real career: from putting his name in to the door of camp, every scene in the order he gets it. */
import { describe, expect, it } from "vitest";
import type { CareerSave, HoopsPos } from "../../contract";
import { answerTale, isTale } from "../../tale/engine";
import { SHARED } from "../../tale/shared";
import { begin, run, stageOf, step, testKit } from "../world/testkit";
import { CHAIR } from "./chair";
import { PACK } from "./index";

function road(seed: number, pos: HoopsPos, up: number) {
  const k = { ...testKit(), tale: [PACK, SHARED, CHAIR] };
  let s: CareerSave = { ...begin(k, { seed, pos, up }), storyMode: "full" };
  const came: string[] = [];
  const answer = () => {
    for (let i = 0; i < 40; i++) {
      for (const q of s.story.queue) if (q.id.startsWith("nba.call.") && !came.includes(q.id.slice(9))) came.push(q.id.slice(9));
      const q = s.story.queue.find((x) => isTale(x) && x.choices) ?? s.story.queue.find(isTale);
      if (!q || !isTale(q)) break;
      s = answerTale(k.tale, k, s, q.id, q.choices?.[(seed + i) % q.choices.length]?.id);
    }
  };
  s = run(k, s, (x) => stageOf(k, x) === "predraft");
  for (let i = 0; i < 80 && !came.includes("door"); i++) { answer(); s = step(k, s); answer(); }
  return came;
}

describe("chapter 1", () => {
  for (const [seed, pos, up] of [[41, "SG", 6], [7, "SG", 16]] as [number, HoopsPos, number][])
    it(`plays from the car to the door (${seed})`, () => {
      const came = road(seed, pos, up);
      console.log(seed, came.join(" "));
      expect(came).toEqual(expect.arrayContaining(["car", "parent", "tay", "pear", "iron", "bus", "door"]));
      expect(came.filter((x) => x.startsWith("night-"))).toHaveLength(1);
    }, 280_000);
});
