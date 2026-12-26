// Every catch we have by where and how it catches, and which places on a man nothing covers: bun scripts/athlete/football/catch-list.ts > list.md
import { fits, type Asked } from "@/components/rebuild/gameday/catch-choice";
import "@/components/rebuild/gameday/football-moves2";
import { CATCH_AT, LAID_OUT, ONE_HAND, TUCK, WAIST_UP } from "@/components/rebuild/gameday/football-moves";
import { HANDS_AT } from "@/components/rebuild/gameday/hands-at";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { ARCADE } from "@/components/rebuild/athlete/football-arcade-data";
const JUMP = /^ct(Jump|Climb|OneUp|Rise|Split|Above|TurnAir|Spear|Fade|Moss|PickOne|PickSky|Back|HighBack|LotOver)$/, name = (h: number) => (h < 0.18 ? "ankles" : h < 0.38 ? "knees" : h < 0.72 ? "chest" : h < 1.02 ? "head" : "high");
const tuck = (id: string) => (TUCK as Record<string, readonly number[]>)[id], pack = (id: string) => Object.entries(PACKS).find(([, p]) => id in p.like)?.[0] ?? ((id in ARCADE) ? "core" : "?");
const rows = Object.entries(HANDS_AT).map(([id, [a, r, u]]) => ({ id, a, r, u, feet: LAID_OUT.has(id) ? "dive" : JUMP.test(id) ? "jump" : WAIST_UP.has(id) ? "his own legs" : "whole body", hands: ONE_HAND.has(id) ? "one" : "both", side: a < -0.05 ? "behind" : Math.abs(r) < 0.15 ? "middle" : Math.abs(r) < 0.5 ? "side" : "far side" }));
console.log(`All have the ball in the palms at frame ${CATCH_AT} (30 a second). Shares of his height: ahead, to his right, up from the soles (a jump: with the height drawn into it). "Away" = the frames in which it goes to his arm.\n`);
for (const g of ["his own legs", "whole body", "jump", "dive"]) {
  const of = rows.filter((x) => x.feet === g).sort((x, y) => x.u - y.u); console.log(`\n### ${g} (${of.length})\n| Catch | Height | Side | Hands | ahead / right / up | Away | Pack |\n|---|---|---|---|---|---|---|`);
  for (const x of of) console.log(`| ${x.id} | ${name(x.u)} | ${x.side} | ${x.hands} | ${x.a} / ${x.r} / ${x.u} | ${tuck(x.id)?.join("-") ?? ""} | ${pack(x.id)} |`);
}
const at = { "in front": [0.3, 0], "at his body": [0.08, 0], "to a side": [0.2, 0.3], "far to a side": [0.05, 0.6], "ahead of him, a stride": [0.62, 0], "behind him": [-0.25, 0.2] } as const, high = { ankles: 0.1, knees: 0.28, chest: 0.55, head: 0.87, "over his head": 1.12 } as const;
console.log(`\n## What fits where, on his feet (how many catches)\n| Where | Height | standing | running away from it | across | toward it |\n|---|---|---|---|---|---|`);
for (const [w, [a, r]] of Object.entries(at)) for (const [h, u] of Object.entries(high)) {
  const n = ([["stand", "still"], ["run", "away"], ["run", "across"], ["run", "toward"]] as const).map(([stance, way]) => new Set(fits({ n: 1, stance, way, side: "middle", hands: r > 0.35 ? "right" : "both", ends: "caught", foe: null, at3: { ahead: a, right: r, high: u } } as Asked).map((x) => x.id)).size);
  console.log(`| ${w} | ${h} | ${n.map((x) => (x ? x : "**none**")).join(" | ")} |`);
}
