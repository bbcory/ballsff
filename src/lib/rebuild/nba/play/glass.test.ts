import { describe, expect, it } from "vitest";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { circles } from "./glass";
import type { MoveKind } from "./sim";
import { canGlass } from "./stunts";

/** The person on his way in, sixteen feet out, a defender waiting under the rim. */
function press(kind: MoveKind, fire: boolean, back = true) {
  const g = new ParkGame({ seed: 5, squad: testSquad(), seats: [0], foe: "rattlers" });
  const s = g.sim;
  const { i } = g.manOf(0)!;
  const me = s.ents[i]!;
  for (let k = 0; k < 4000 && !(s.phase === "live" && !s.park!.check && s.ball.state === "held" && s.ball.holder === i && me.side === 0 && me.act === "idle"); k++) g.step();
  expect(s.ball.holder).toBe(i);
  s.park!.clear = back;
  s.ents.forEach((e, k) => e.side === 1 && ([e.x, e.y] = k % 3 ? [3, 40 + k] : [25, 7]));
  [me.x, me.y, me.vx, me.vy, me.cd, me.mv] = [25, 21, 0, -16, 0, 0];
  me.pl = { ...me.pl, a: { ...me.pl.a, ath: 88 } };
  s.arc!.fire[me.team] = fire ? s.n + 600 : -1;
  const was = s.events.length;
  const could = [canGlass(s, me), circles(s, me)];
  g.stick(0, 0, -1);
  g.dribble(0, kind, 0);
  g.step();
  g.step();
  return { could, glass: s.events.slice(was).some((e) => e.k === "glass" && e.e === i && e.to === i) };
}

describe("off the glass, by a person in Park", () => {
  it("on fire a circle does it with a man home, as the computer may; not when they aren't on fire, and no other move ever does", () => {
    expect(press("spin", true)).toEqual({ could: [false, true], glass: true });
    expect(press("spin", false)).toEqual({ could: [false, false], glass: false });
    expect(press("cross", true).glass).toBe(false);
    // Nor before his team has taken it back.
    expect(press("spin", true, false)).toEqual({ could: [false, false], glass: false });
  });
});
