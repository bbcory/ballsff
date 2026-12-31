import { beforeAll, describe, expect, it } from "vitest";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { CareerSave, GameAsk } from "../contract";
import { askFor, type Kit } from "../core";
import { CareerGame } from "../nba/engine/game";
import { start } from "../nba/tale/runner";
import { worldOf } from "../nba/tale/world";
import { begin, testKit } from "../nba/world/testkit";
import { catchLook } from "@/lib/rebuild/play/catch-look";
import { asThemselves, cast, looksOf, theirWay } from "./cast";
import { faceOf } from "./faces";

let k: Kit;
let s: CareerSave;
beforeAll(() => { k = testKit(); s = start(begin(k, { seed: 41 })).save; }, 60_000);
const men = (a: GameAsk) => [...(a.us.roster as PPlayer[]), ...(a.them.roster as PPlayer[])];
const faces = (a: GameAsk) => (a as GameAsk & { faces?: Record<string, string> }).faces;

describe("the story's people in the game itself", () => {
  it("the rival and the friend from home are told to the game, and look on the floor as they do in the scenes", () => {
    const ask = askFor(k, s, "game:0", "full"), mate = worldOf(s).tale!.mate!;
    expect(faces(ask)).toEqual({ bell: "bell", [mate]: "tay" });
    expect((ask.us.roster as PPlayer[]).find((p) => p.id === mate)!.n).toBe(s.story.cast["friend"]);
    const g = new CareerGame(asThemselves(ask), { arcade: true, sharp: true, shifts: true });
    while (g.carry() && !g.hoop!.ents.some((e) => e.pl.id === "bell")) g.simRest();
    const him = g.hoop!.ents.find((e) => e.pl.id === "bell")!.pl;
    expect(him.look!.skin).toBe(faceOf("bell")!.look.skin);
    expect(him.look!.hair).toEqual({ style: "cornrows", color: "#15110f" });
    expect(him.look!.hero!.head).toBe("i");
  });
  it("only the looks change: the same men, as good and as tall, and the same game", () => {
    const ask = askFor(k, s, "game:0", "full"), seen = asThemselves(ask);
    const bare = (a: GameAsk) => men(a).map(({ look: _l, j: _j, ...p }) => p);
    expect(bare(seen)).toEqual(bare(ask));
    const play = (a: GameAsk) => { const g = new CareerGame(a, { arcade: true, sharp: true, shifts: true }); while (g.carry()) g.simRest(); return g.result(); };
    expect(play(seen)).toEqual(play(ask));
    expect(men(seen).filter((p, i) => p.look !== men(ask)[i]!.look)).toHaveLength(2);
  });
  it("nobody wears the number of another man on his team", () => {
    for (let i = 0; i < 12; i++) {
      const ask = asThemselves(askFor(k, start(begin(k, { seed: 300 + i })).save, "game:0", "full"));
      for (const side of [ask.us, ask.them]) for (const p of (side.roster as PPlayer[]).filter((x) => x.id === "bell" || Object.keys(faces(ask)!).includes(x.id))) expect((side.roster as PPlayer[]).filter((o) => o.j === p.j)).toHaveLength(1);
    }
  });
  it("a night without them is handed on as it is", () => {
    const ask = askFor(k, s, "game:1", "full");
    expect((ask.them.roster as PPlayer[]).some((p) => p.id === "bell")).toBe(false);
    const alone = cast({ ...ask, us: { ...ask.us, roster: [] } } as GameAsk, [["bell", "bell"], [undefined, "tay"]]);
    expect(faces(alone)?.["bell"]).toBeUndefined();
    const { faces: _f, ...none } = ask as GameAsk & { faces?: unknown };
    expect(asThemselves(none as GameAsk)).toBe(none);
    expect(looksOf(none as GameAsk)).toEqual({});
  });
  it("the rival's own way gets onto the floor with him, and nobody else has one", () => {
    const ask = askFor(k, s, "game:0", "full"), g = new CareerGame(theirWay(ask), { arcade: true, sharp: true, shifts: true });
    expect(men(theirWay(ask)).filter((p) => p.way).map((p) => p.id)).toEqual(["bell"]);
    while (g.carry() && !g.hoop!.ents.some((e) => e.pl.id === "bell")) g.simRest();
    expect(g.hoop!.ents.filter((e) => e.pl.way).map((e) => [e.pl.id, e.pl.way])).toEqual([["bell", "runs"]]);
    const none = askFor(k, s, "game:1", "full");
    expect(men(theirWay(none)).some((p) => p.way)).toBe(false);
  });
  it("football: the friend goes up for every ball there is time for, and nobody else any differently", () => {
    const open = { dR: 0.4, contested: false, kind: "lob" as never, x: 26, y: 8, hands: 70 };
    expect([catchLook(open), catchLook({ ...open, up: true })]).toEqual(["hands", "jump"]);
    expect(catchLook({ ...open, up: true, kind: "bullet" as never })).toBe("hands");
    expect(catchLook({ ...open, up: true, dR: 2 })).toBe("dive");
    const ask = theirWay(cast({ sport: "nfl", us: { roster: [{ id: "x9" }, { id: "x1" }] }, them: { roster: [] } } as unknown as GameAsk, [["x9", "manny"]]));
    expect(ask.us.roster).toEqual([{ id: "x9", way: "up" }, { id: "x1" }]);
  });
  it("football: the friend's face for the field", () => {
    const ask = cast({ sport: "nfl", us: { roster: [{ id: "x9" }] }, them: { roster: [] } } as unknown as GameAsk, [["x9", "manny"], ["guy-friend", "manny"]]);
    expect(faces(ask)).toEqual({ x9: "manny" });
    expect(looksOf(ask)["x9"]).toMatchObject({ skin: "#c78d63", hair: { style: "curlfringe" }, hero: { head: "j" } });
  });
});
