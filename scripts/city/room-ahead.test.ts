import { describe, expect, it } from "vitest";
import { roomFor, roomsAhead } from "./room-ahead";

const DOORS = [["FRESH CUTS", -20, -61.9], ["THE SHOE WALL", -20.5, 0.6]] as const;

describe("which room is made ahead", () => {
  it("none from the middle of the street, or far off", () => {
    expect(roomFor(0, 0, DOORS, null)).toBeNull();
    expect(roomFor(-20, -30, DOORS, null)).toBeNull();
  });
  it("the one walked up to, kept a little longer than it takes to begin it", () => {
    expect(roomFor(-20, -20, DOORS, null)).toBe("THE SHOE WALL");
    expect(roomFor(-20, -34, DOORS, null)).toBeNull();
    expect(roomFor(-20, -34, DOORS, "THE SHOE WALL")).toBe("THE SHOE WALL");
  });
});

const world = () => {
  const made: string[] = [], shut: string[] = [];
  let seen: () => boolean = () => false;
  const host = () => ({ style: { visibility: "" }, remove: () => undefined }) as unknown as HTMLElement;
  const rooms = roomsAhead<"a" | "b", string>(async (room, _h, _out, s) => ((seen = s), made.push(room), () => void shut.push(room)), host);
  return { rooms, made, shut, seen: () => seen() };
};
const tick = () => new Promise((ok) => setTimeout(ok, 0));

describe("a room made ahead", () => {
  it("stands out of sight until he goes in", async () => {
    const w = world();
    w.rooms.ahead("a");
    w.rooms.ahead("a");
    expect(w.made).toEqual(["a"]);
    expect(w.seen()).toBe(false);
    const got = w.rooms.take("a", () => undefined)!;
    expect(got.host.style.visibility).toBe("");
    expect(w.seen()).toBe(true);
  });
  it("is closed when he walks off, or goes in somewhere else", async () => {
    const w = world();
    w.rooms.ahead("a");
    w.rooms.ahead(null);
    w.rooms.ahead("b");
    expect(w.rooms.take("a", () => undefined)).toBeNull();
    await tick();
    expect(w.shut).toEqual(["a", "b"]);
  });
  it("is not made again while he stands at the door he has just come out of", () => {
    const w = world();
    w.rooms.ahead("a");
    w.rooms.take("a", () => undefined);
    w.rooms.ahead("a");
    expect(w.made).toEqual(["a"]);
    w.rooms.ahead(null);
    w.rooms.ahead("a");
    expect(w.made).toEqual(["a", "a"]);
  });
});
