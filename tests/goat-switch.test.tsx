import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { goatCompare, goatLadder2, GOAT2_VERSION } from "../src/lib/goat-ladder-v2";
import { goatLadder } from "../src/lib/goat-ladder";
import type { LoreGame } from "../src/lib/league-lore";

const who = vi.hoisted(() => ({ admin: false }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ isSiteAdmin: who.admin }) }));
vi.mock("@/lib/active-league", () => ({ useActiveLeague: () => ({ activeLeagueId: "L" }) }));
vi.mock("@tanstack/react-router", async (orig) => ({ ...(await orig<object>()), Link: ({ children }: { children: unknown }) => createElement("a", null, children as never) }));

import { GoatLadder } from "../src/components/history/goat-ladder";

const g = (week: number, h: string, a: string, hp: number, ap: number, playoff = false): LoreGame => ({ id: `2024-${week}-${h}-${a}`, season: 2024, week, homeId: h, awayId: a, homePts: hp, awayPts: ap, playoff, box: false });
const games = [g(1, "A", "B", 130, 100), g(1, "C", "D", 110, 90), g(2, "A", "C", 125, 100), g(2, "B", "D", 120, 95), g(14, "A", "D", 120, 90, true), g(14, "B", "C", 110, 100, true), g(15, "A", "B", 125, 115, true)];
const old = goatLadder(games, [], [], []);
const rows = goatLadder2({ games, rows: [], trades: [], picks: [] });

function draw(live: boolean, v: number = GOAT2_VERSION) {
  const qc = new QueryClient();
  qc.setQueryData(["site-settings", "goat_formula_v2"], { live });
  qc.setQueryData(["lore", "L"], { games, goat: old, goatPreview: { v, rows, compare: goatCompare(old, rows) }, teams: ["A", "B", "C", "D"].map((id) => ({ id, name: `Team ${id}`, aliases: [], current: true })) });
  return renderToStaticMarkup(createElement(QueryClientProvider, { client: qc }, createElement(GoatLadder)));
}
const oldTop = old[0]!.score.toFixed(1), newTop = rows[0]!.score.toFixed(1);

describe("GOAT formula switch", () => {
  beforeEach(() => { who.admin = false; });
  it("off: members get the old ladder and no controls", () => {
    const html = draw(false);
    expect(oldTop).not.toBe(newTop);
    expect(html).toContain(`>${oldTop}<`);
    expect(html).not.toContain(`>${newTop}<`);
    expect(html).not.toMatch(/Make new one public|preview/i);
  });
  it("on: members get the new ladder and still no controls", () => {
    const html = draw(true);
    expect(html).toContain(`>${newTop}<`);
    expect(html).not.toMatch(/Go back to old|Compare to old|only you/i);
  });
  it("on with a copy saved under older rules: the old ladder stays up", () => {
    const html = draw(true, GOAT2_VERSION - 1);
    expect(html).toContain(`>${oldTop}<`);
    expect(html).toContain("Updating this league");
  });
  it("the site admin gets the button both ways", () => {
    who.admin = true;
    expect(draw(false)).toContain("Make new one public");
    expect(draw(true)).toContain("Go back to old");
  });
});
