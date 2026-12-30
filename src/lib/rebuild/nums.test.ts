import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { fits } from "../career/numbers";
import { forceArcade } from "./arcade";
import "./nba/wire";
import { newSave as newHoops } from "./nba/league";
import { fitNumbers as fitHoops } from "./nba/nums";
import { simOffseason as hoopsSummer } from "./nba/offseason";
import type { NbaPack } from "./nba/pack";
import { simDay } from "./nba/season";
import { fitNumbers } from "./nums";
import { beginOffseason, simOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave, SEASON_OVER, simWeek } from "./season";

const json = <T,>(f: string) => JSON.parse(readFileSync(`public/${f}`, "utf8")) as T;
/** Everything but the numbers themselves. */
const rest = (s: unknown) => JSON.stringify(s, (k, v) => (k === "j" || k === "j0" || k === "updated" || k === "created" ? undefined : v));
const wrong = (sport: "nfl" | "nba", men: { id: string; p: string; j: string }[], made: RegExp) => men.filter((p) => made.test(p.id) && !fits(sport, p.p, "pro", p.j)).map((p) => `${p.p} ${p.j || "none"}`);

beforeAll(() => forceArcade(true));

describe("made-up men wear a number that suits their spot, and nothing else moves", () => {
  it("football: a season, a summer with its draft, and the next one", () => {
    const pack = json<RebuildPack>(rebuildPackUrl().slice(1));
    const plain = newSave(pack, 6, 0, 5), worn = newSave(pack, 6, 0, 5);
    const step = (f: (s: typeof plain) => void) => (f(plain), f(worn), fitNumbers(worn));
    step(() => {});
    while (worn.week < SEASON_OVER) step((s) => void simWeek(s));
    step((s) => (beginOffseason(s), void simOffseason(s)));
    step((s) => void simWeek(s));
    expect(rest(worn)).toBe(rest(plain));
    const men = [...worn.players, ...(worn.prospects ?? [])];
    expect(men.some((p) => p.id.startsWith("pr"))).toBe(true);
    expect(wrong("nfl", men, /^\D/)).toEqual([]);
    // (The league file's own men keep the jersey they had.)
    const real = new Map(pack.players.map((p) => [p.id, p.j]));
    expect(men.filter((p) => /^\d/.test(p.id) && real.has(p.id) && p.j !== real.get(p.id))).toEqual([]);
    const before = JSON.stringify(worn);
    fitNumbers(worn);
    expect(JSON.stringify(worn)).toBe(before);
  }, 120_000);

  it("basketball: a season, a summer with its draft, and the next one", () => {
    const pack = json<NbaPack>("rebuild-data/nba.v1.json");
    const make = () => {
      const s = newHoops(pack, { slot: 0, team: 0, seed: 77, start: "opening" });
      s.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
      return s;
    };
    const plain = make(), worn = make();
    const step = (f: (s: typeof plain) => void) => (f(plain), f(worn), fitHoops(worn));
    step(() => {});
    for (let i = 0; worn.phase !== "off" && i < 500; i++) step((s) => void simDay(s));
    step((s) => void hoopsSummer(s));
    for (let i = 0; i < 10; i++) step((s) => void simDay(s));
    expect(rest(worn)).toBe(rest(plain));
    expect(wrong("nba", worn.players, /^[gcd]\d/)).toEqual([]);
    const real = new Map(pack.players.map((p) => [p.id, p.j]));
    expect(worn.players.filter((p) => /^\d/.test(p.id) && real.has(p.id) && p.j !== real.get(p.id))).toEqual([]);
  }, 240_000);
});
