import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { newGo } from "@/lib/park/football/one/go";
import { OneOver } from "./one-on-one";

const nothing = () => undefined, base = { go: newGo(), best: 0, was: 0, got: null, onAgain: nothing, onLeave: nothing };
describe("ONE ON ONE, changing sides", () => {
  it("offers the other side between balls and over the end of a go, never while a ball is played, and only where there is one", () => {
    const html = (p: object) => renderToStaticMarkup(<OneOver {...base} {...p} />);
    expect(html({ onSide: nothing })).toContain("Play corner");
    expect(html({ onSide: nothing, cover: true })).toContain("Play receiver");
    expect(html({ onSide: nothing, quiet: true })).toMatch(/aria-hidden="true"[^>]*class="[^"]*!pointer-events-none opacity-0/);
    expect(html({})).not.toContain("Play corner");
    // ("You run" stands in the second row, air-practice.tsx: once this one lay right on top of it.)
    expect(html({ onSide: nothing })).toContain("+6.5rem)");
  });
});
