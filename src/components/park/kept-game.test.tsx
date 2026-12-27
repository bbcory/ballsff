import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FriendWait, keptStep, LeftGame } from "./kept-game";

const no = () => undefined;
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);

describe("the game a friend's phone holds on to", () => {
  const game = { go: { seed: 7 } };
  const at = (o: Partial<Parameters<typeof keptStep<typeof game>>[0]>) => keptStep({ kept: game, now: null, host: false, out: false, said: -1, ...o });
  it("takes the game on, and keeps it when the room puts it away", () => {
    expect(at({ kept: null, now: game }).keep).toBe(game);
    expect(at({})).toEqual({ keep: game, game, putAway: true });
  });
  it("keeps it when this phone becomes the room's maker, until Back or leaving the room", () => {
    expect(at({ host: true, said: 7 })).toEqual({ keep: game, game, putAway: true });
    expect(at({ out: true, said: 7 }).game).toBeNull();
  });
  it("stays on who left when another game starts, until Back; the maker's own phone keeps none", () => {
    const next = { go: { seed: 8 } };
    expect(at({ now: next, said: 7 })).toEqual({ keep: game, game, putAway: true });
    expect(at({ now: next })).toEqual({ keep: next, game: next, putAway: false });
    expect(at({ kept: null, now: game, host: true }).keep).toBeNull();
  });
});

describe("the two screens a friend can be left with", () => {
  it.each([
    [[3, 8], "You were behind 3 - 8"],
    [[14, 6], "You were ahead 14 - 6"],
    [[6, 6], "It was tied 6 - 6"],
  ] as [[number, number], string][])("says how this phone stood: %j", (score, words) => {
    expect(renderToStaticMarkup(<LeftGame who="Sam" score={score} back={no} />)).toContain(words);
  });
  it("says who left and the score, this phone's points first, with a way back", () => {
    const html = renderToStaticMarkup(<LeftGame who="Maximiliana Wong" score={[3, 8]} back={no} />);
    expect(html).toContain("Maximiliana Wong left the game");
    expect(html).toContain("You were behind 3 - 8");
    expect(buttons(html)).toEqual(["Back"]);
  });
  it("waits with no choice at first, and after the long wait offers a computer teammate or leaving", () => {
    const early = renderToStaticMarkup(<FriendWait never={false} carryOn={no} leave={no} />);
    expect(early).toContain("Waiting for your friend");
    expect(buttons(early)).toEqual([]);
    const late = renderToStaticMarkup(<FriendWait never carryOn={no} leave={no} />);
    expect(late).toContain("Waiting for your friend");
    expect(buttons(late)).toEqual(["Play with a computer teammate", "Leave"]);
    const passed = renderToStaticMarkup(<FriendWait never passed carryOn={no} leave={no} />);
    expect(passed).toContain("Your friend is playing on with a computer teammate");
    expect(buttons(passed)).toEqual(["Play with a computer teammate", "Leave"]);
  });
});
