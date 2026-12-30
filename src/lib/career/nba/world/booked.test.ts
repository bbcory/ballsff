import { beforeAll, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { askFor } from "../engine/made-up";
import { bookBox, simGame } from "./sim";

beforeAll(() => forceArcade(true));

describe("the game that is booked is the game he was shown", () => {
  it("keeps the shown score even where playing it again would not give it", () => {
    const ask = askFor("sim", 11);
    const shown = simGame(ask);
    const other = { ...shown, score: [shown.score[1], shown.score[0]] as [number, number], won: !shown.won };
    const { box, at } = bookBox(ask, other);
    expect(at === 0 ? [box.hs, box.as] : [box.as, box.hs]).toEqual(other.score);
  });
});
