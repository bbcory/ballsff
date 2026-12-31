import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { forceArcade } from "./arcade";
import "./nba/wire";
import { newSave } from "./nba/league";
import { dailyOffice } from "./nba/office";
import type { NbaPack } from "./nba/pack";
import { pushNews } from "./nba/save";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
afterAll(() => forceArcade(false));

describe("new look words", () => {
  it("says a man is cleared only after more than a few days out", () => {
    forceArcade(true);
    const s = newSave(pack, { slot: 0, team: 3, seed: 5, start: "opening" });
    const [a, b] = s.players.filter((p) => p.t === s.team && !p.inj);
    for (const [p, x] of [[a!, "Out about a few days."], [b!, "Out about two weeks."]] as const) {
      p.inj = { t: "Sore knee", d: 1 };
      pushNews(s, { k: "inj", t: `${p.n}: Sore knee`, x, tm: s.team, p: p.id });
    }
    dailyOffice(s);
    const said = s.news.map((n) => n.t);
    expect(said).not.toContain(`${a!.n} is cleared to play`);
    expect(said).toContain(`${b!.n} is cleared to play`);
  });
});
