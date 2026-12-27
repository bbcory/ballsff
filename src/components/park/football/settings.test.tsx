import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { gearStep, ParkSheet } from "./settings";

const none = () => undefined;
const sheet = (o: Partial<Parameters<typeof ParkSheet>[0]> = {}) => renderToStaticMarkup(<ParkSheet solo how={["Your left thumb runs you."]} sound onSound={none} onLeave={none} onDone={none} {...o} />);

describe("the gear in Park football", () => {
  it("opens at once between downs, else waits for the down to end; a second tap takes it back", () => {
    expect(gearStep("shut", "tap", true)).toBe("open");
    expect(gearStep("shut", "tap", false)).toBe("asked");
    expect(gearStep("asked", "look", false)).toBe("asked");
    expect(gearStep("asked", "look", true)).toBe("open");
    expect(gearStep("asked", "tap", false)).toBe("shut");
    // (The next down starting under an open sheet, with a friend, doesn't shut it.)
    expect(gearStep("open", "look", false)).toBe("open");
  });
  it("has sound, both sliders, how to play and Leave, and the camera only where there is a choice", () => {
    const a = sheet();
    for (const words of ["Sound: on", ">Game<", ">Background<", "How to play", "Your left thumb runs you.", "Leave game", ">Done<"]) expect(a).toContain(words);
    expect(a).not.toContain("Camera:");
    expect(sheet({ camera: { name: "QB", next: none } })).toContain("Camera: QB");
    const off = sheet({ sound: false });
    expect(off).toContain("Sound: off");
    expect(off).not.toContain(">Background<");
  });
});
