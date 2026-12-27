import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FriendWait, LeftGame } from "./kept-game";

const no = () => undefined;
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);

describe("the two screens a friend can be left with", () => {
  it("says who left and the score, this phone's points first, with a way back", () => {
    const html = renderToStaticMarkup(<LeftGame who="Maximiliana Wong" score={[3, 8]} back={no} />);
    expect(html).toContain("Maximiliana Wong left the game");
    expect(html.replace(/<!-- -->/g, "")).toContain("3 - 8");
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
