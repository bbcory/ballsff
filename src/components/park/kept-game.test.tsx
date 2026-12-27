import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FriendWait, LeftGame } from "./kept-game";

const no = () => undefined;
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);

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
  });
});
