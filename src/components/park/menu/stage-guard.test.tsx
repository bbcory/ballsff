import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RoomEnd, type AfterView } from "./room-end";
import type { RoomView } from "./room-look";
import { stageGuard } from "./stage-guard";

// (The page lays itself over the app only in a browser; here it is just its body and its foot.)
vi.mock("./room-page", () => ({ Page: ({ children, foot }: { children: unknown; foot?: unknown }) => [children, foot] }));

describe("the card after a game, when its players can't be drawn", () => {
  it("draws that keep throwing are said once, stop the frames and tell the screen, also one that asks later", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const [stop, told, late, draw] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    const guard = stageGuard(stop);
    guard.broke(told);
    const bad = () => {
      throw new TypeError("no moves");
    };
    // (One bad frame among good ones changes nothing.)
    guard.run(bad);
    guard.run(() => undefined);
    for (let k = 0; k < 4; k++) guard.run(bad);
    expect(stop).not.toHaveBeenCalled();
    expect(() => guard.run(bad)).not.toThrow();
    guard.run(draw);
    guard.fail(new Error("again"));
    expect([stop.mock.calls.length, told.mock.calls.length, draw.mock.calls.length, quiet.mock.calls.length]).toEqual([1, 1, 0, 1]);
    guard.broke(late);
    expect(late).toHaveBeenCalledOnce();
    quiet.mockRestore();
  });

  it("the score, the names and the buttons stand before there is one man drawn", () => {
    const seat = (name: string, you: boolean, host: boolean) => ({ name, kind: "person" as const, you, host, ready: false });
    const room = { host: false, by: "Cory", seats: [seat("Sam", true, false)], others: [seat("Cory", false, true)], again: () => undefined, leave: () => undefined } as unknown as RoomView;
    const after: AfterView = { won: false, score: [18, 21], team: "sunday", next: null, mine: "ask", waitingFor: [], people: [{ name: "Sam", you: true, mine: true, s: { pts: 7, reb: 2, ast: 1, stl: 1, blk: 0, tpm: 1 } }] };
    const html = renderToStaticMarkup(<RoomEnd room={room} after={after} />);
    const words = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(words).toContain("You lost");
    expect(words).toContain("18 - 21");
    expect(words).toContain("Play again");
    expect(words).toContain("Leave");
  });
});
