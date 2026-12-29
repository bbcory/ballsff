/** Three on three: the man on the ball cuts you off, on every phone in the game (Cory, Dec 29). One on one stays as it was. */
import { describe, expect, it } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { cageTwoSetup } from "./cage-two";
import { type SquadCopy, squadKit, type SquadGame } from "./park-kit";

const squad = testSquad();
const rules = (setup: Parameters<typeof squadKit>[0]) => {
  const host = squadKit(setup, 0), friend = squadKit(setup, 1);
  const g = host.game(null) as SquadGame;
  const copy = friend.copy() as SquadCopy;
  return { host, g, ahead: [!!g.g.sim.arc!.rules.ahead, !!copy.sim.arc!.rules.ahead] };
};

describe("how the man on the ball guards in a game with friends", () => {
  it("three on three: cut off, on the phone that runs it, on a friend's, and on a phone that takes it over", () => {
    const { host, g, ahead } = rules({ seed: 5, squad, seats: [0, 1], foe: "sunday" });
    expect(ahead).toEqual([true, true]);
    for (let i = 0; i < 600; i++) g.step();
    const next = host.game(JSON.parse(JSON.stringify(g.save()))) as SquadGame;
    expect(next.g.sim.arc!.rules.ahead).toBe(true);
  });
  it("one on one: as before", () => {
    expect(rules(cageTwoSetup(squad[0]!, squad[1]!, 5)).ahead).toEqual([false, false]);
  });
});
