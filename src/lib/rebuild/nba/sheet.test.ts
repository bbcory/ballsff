import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import "./wire";
import { newSave } from "./league";
import { answerSheet, deadSheet } from "./market";
import { advanceOffseason } from "./offseason";
import { byId, type NbaSave } from "./save";
import { simDay } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
/** Free agency of a summer in which somebody signs one of his restricted free agents, moved on with the one big button. */
const summer = () => {
  const s = newSave(pack, { slot: 0, team: pack.teams.findIndex((t: { ab: string }) => t.ab === "OKC"), seed: 20261222, start: "today" } as never);
  for (let i = 0; i < 400 && s.phase !== "off"; i++) simDay(s);
  for (let i = 0; i < 12 && s.off?.step !== "fa"; i++) advanceOffseason(s, { auto: true });
  return s;
};
const notes = (s: NbaSave) => s.inbox.filter((i) => / signed an offer sheet with /.test(i.t));

describe("an offer sheet for his own restricted free agent", () => {
  const base = JSON.stringify(summer());
  it("stops the summer and asks, once, however often he presses on", () => {
    const s = JSON.parse(base) as NbaSave;
    expect(advanceOffseason(s)).toMatch(/signed an offer sheet/);
    expect(s.off!.step).toBe("fa");
    expect(s.off!.sheets).toHaveLength(1);
    const day = s.off!.faDay;
    advanceOffseason(s);
    expect(s.off!.faDay).toBe(day);
    expect(notes(s).filter((i) => !deadSheet(s, i))).toHaveLength(1);
  }, 60000);
  for (const match of [true, false])
    it(match ? "matched, he is his" : "not matched, he plays for the other team", () => {
      const s = JSON.parse(base) as NbaSave;
      const asked: string[] = [];
      for (let i = 0; i < 9 && s.off?.step === "fa"; i++) {
        advanceOffseason(s);
        for (const x of [...(s.off?.sheets ?? [])]) {
          asked.push(x.id);
          expect(answerSheet(s, x.id, match).ok).toBe(true);
          expect(byId(s, x.id)!.t).toBe(match ? s.team : x.from);
        }
      }
      expect(asked.length).toBeGreaterThan(0);
      expect(new Set(asked).size).toBe(asked.length);
      expect(s.off!.step).toBe("summer");
      expect(notes(s)).toHaveLength(0);
    }, 60000);
  it("on autopilot nobody is lost: the front office answers", () => {
    const s = JSON.parse(base) as NbaSave;
    const his = s.players.filter((p) => p.rfa === s.team && p.ovr >= 76).map((p) => p.id);
    expect(his.length).toBeGreaterThan(0);
    expect(advanceOffseason(s, { auto: true })).toBeNull();
    for (const id of his) expect(byId(s, id)!.t, byId(s, id)!.n).toBeGreaterThanOrEqual(0);
    expect(notes(s)).toHaveLength(0);
  }, 60000);
});
