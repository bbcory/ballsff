import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { attention, finishLine, playoffRace, priorSeason, roadAhead, headlines, hqView, lastResult, leagueRanks, matchup, standpoint, statBlurb } from "./hq";
import { userGameNow } from "./live";
import { capSheetNow } from "./office";
import { beginOffseason, simOffseason } from "./offseason";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { phaseOf } from "./phase";
import { newSave, playoffSeeds, rosterOf, simWeek, STAGES, type RebuildSave } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

/** Home's facts must be true at every moment of every year. */
function check(save: RebuildSave, where: string) {
  const v = hqView(save);
  const ph = phaseOf(save);
  expect(v.phase.kind, where).toBe(ph.kind);

  // Ranks: 1..32, and rank 1 really is the best.
  const ranks = leagueRanks(save);
  expect(ranks).toHaveLength(save.teams.length);
  for (const r of ranks) for (const k of [r.offRank, r.defRank, r.ovrRank]) expect(k >= 1 && k <= save.teams.length, where).toBe(true);
  const best = Math.max(...ranks.map((r) => r.ovr));
  expect(ranks.find((r) => r.ovrRank === 1)?.ovr, where).toBe(best);

  // Standing: division place 1–4, seed matches the real seeding, the line names the real division.
  const st = v.stand;
  const team = save.teams[save.team];
  expect(st.divPlace >= 1 && st.divPlace <= 4, where).toBe(true);
  expect(st.line, where).toContain(`${team?.conf} ${team?.div}`);
  const seeds = team ? playoffSeeds(save)[team.conf] : [];
  expect(st.seed, where).toBe(seeds.includes(save.team) ? seeds.indexOf(save.team) + 1 : null);
  if (st.seed) expect(st.back, where).toBe(0);
  expect(st.form.length <= 5, where).toBe(true);
  if (st.streak > 0) expect(st.form[st.form.length - 1], where).toBe("W");
  if (st.streak < 0) expect(st.form[st.form.length - 1], where).toBe("L");

  // What needs you: every line is about this save, in the right year, and points somewhere real.
  const items = attention(save);
  const sheet = capSheetNow(save, save.team);
  expect(items.some((a) => a.key === "cap"), where).toBe(sheet.space < 0);
  expect(new Set(items.map((a) => a.key)).size, where).toBe(items.length);
  for (const a of items) {
    expect(a.title.length > 0, where).toBe(true);
    expect(`${a.title} ${a.detail ?? ""}`, where).not.toMatch(/undefined|NaN|this season's cap|after the season\./);
    if ("player" in a.go) expect(save.players.some((p) => p.id === (a.go as { player: string }).player), where).toBe(true);
    if (a.kind === "cap") expect(a.title, where).toContain(String(ph.leagueYear));
  }
  // Nothing about games when no games are being played.
  if (ph.kind === "wrapup" || ph.kind === "offseason") {
    expect(items.some((a) => a.kind === "injury" || a.kind === "depth" || a.kind === "deadline" || a.kind === "waivers"), where).toBe(false);
  }

  // The next game, when there is one.
  const g = userGameNow(save);
  if (g) {
    const m = matchup(save, g);
    expect(m.opp, where).not.toBe(save.team);
    expect([g.h, g.a], where).toContain(m.opp);
    expect(m.read.length >= 1 && m.read.length <= 4, where).toBe(true);
    for (const line of m.read) expect(line, where).not.toMatch(/undefined|NaN/);
    if (m.threat) {
      expect(m.threat.p.t, where).toBe(m.opp);
      expect(m.threat.p.inj && m.threat.p.inj.w > 0, where).toBeFalsy();
    }
    if (m.missing) expect(rosterOf(save, m.opp).some((p) => p.id === m.missing?.id), where).toBe(true);
    expect(m.edge, where).toBe(m.mine.ovr - m.theirs.ovr);
  }

  // The race: seven in, in seed order, then chasers who are really outside and never ahead of the field.
  for (const conf of ["AFC", "NFC"] as const) {
    const race = playoffRace(save, conf);
    const inField = playoffSeeds(save)[conf];
    expect(race.slice(0, 7).map((r) => r.t), where).toEqual(inField);
    for (const r of race.slice(7)) {
      expect(inField.includes(r.t), where).toBe(false);
      expect(save.teams[r.t]?.conf, where).toBe(conf);
      expect(r.back >= 0, where).toBe(true);
    }
  }
  // The road: only future regular-season weeks, each a real game of ours or a bye.
  for (const stop of roadAhead(save, 5)) {
    expect(stop.week > save.week && stop.week <= 18, where).toBe(true);
    const g = save.schedule.find((x) => x.week === stop.week && !x.po && (x.h === save.team || x.a === save.team));
    expect(stop.opp, where).toBe(g ? (g.h === save.team ? g.a : g.h) : null);
    if (g) expect(stop.home, where).toBe(g.h === save.team);
  }
  if (ph.kind !== "season") expect(roadAhead(save).length === 0 || save.week < 18, where).toBe(true);

  // Headlines: real stories, never the same line twice.
  const news = headlines(save, 4);
  expect(new Set(news.map((n) => n.txt)).size, where).toBe(news.length);
  return { v, items };
}

describe("Rebuild Home data: true at every time of year", () => {
  it("walks a season, the offseason and into year two", () => {
    const save = newSave(pack, 6, 0, 23);
    check(save, "start");
    expect(lastResult(save)?.text ?? "", "start").not.toMatch(/undefined/);

    let guard = 0;
    while (save.week < 19 && guard++ < 40) {
      simWeek(save);
      check(save, `week ${save.week}`);
    }
    const last = lastResult(save);
    expect(last).not.toBeNull();
    expect(last?.text).toMatch(/^(Won|Lost|Tied) \d+-\d+ (vs|at) /);

    while (save.week < 23 && guard++ < 60) {
      simWeek(save);
      check(save, `playoffs ${save.week}`);
    }
    expect(phaseOf(save).kind).toBe("wrapup");
    const live = finishLine(save);
    expect(live).toMatch(/Won the Super Bowl|Lost the Super Bowl|Lost in the|Missed the playoffs/);

    beginOffseason(save);
    // The bracket read before the season is filed matches the archive after.
    expect(finishLine(save)).toBe(live);
    expect(priorSeason(save)?.text).toBe(live);
    check(save, "recap");
    for (const stage of STAGES.slice(1)) {
      simOffseason(save, { auto: false, stopAt: stage });
      if (save.off?.stage !== stage) simOffseason(save, { auto: true, stopAt: stage });
      if (save.off?.stage !== stage) continue;
      const { items } = check(save, `offseason ${stage}`);
      // The cap line is always about the year the money belongs to.
      const cap = items.find((a) => a.kind === "cap");
      if (cap) expect(cap.title).toContain(String(phaseOf(save).leagueYear));
    }
    simOffseason(save, { auto: true });
    expect(phaseOf(save).kind).toBe("preseason");
    check(save, "year two, before week 1");
    for (let i = 0; i < 6; i++) {
      simWeek(save);
      check(save, `year two week ${save.week}`);
    }
    // Last year's finish is still on file for the header.
    expect(finishLine(save)).toBeNull();
    expect(priorSeason(save)?.season).toBe(save.season - 1);
    expect(priorSeason(save)?.text).toMatch(/Won the Super Bowl|Lost the Super Bowl|Lost in the|Missed the playoffs/);
    expect(priorSeason(save)?.record).toMatch(/^\d+-\d+/);
  }, 240_000);

  it("writes a season line for each position from what he's judged on", () => {
    const p = (pos: string) => ({ p: pos }) as never;
    expect(statBlurb(p("QB"), { gp: 10, py: 2810, ptd: 21, int: 6 })).toBe("2,810 yds, 21 TD, 6 INT");
    expect(statBlurb(p("RB"), { gp: 10, ry: 904, rtd: 7, wtd: 2 })).toBe("904 rush yds, 9 TD");
    expect(statBlurb(p("WR"), { gp: 10, rc: 61, wy: 1012, wtd: 8 })).toBe("61 catches, 1,012 yds, 8 TD");
    expect(statBlurb(p("EDGE"), { gp: 10, sks: 9.5, tfl: 12 })).toBe("9.5 sacks, 12 TFL");
    expect(statBlurb(p("CB"), { gp: 10, dint: 3, pd: 11 })).toBe("3 INT, 11 passes defended");
    expect(statBlurb(p("QB"), undefined)).toBeNull();
    expect(statBlurb(p("QB"), { gp: 0 })).toBeNull();
  });

  it("names the division and the seed, and counts games back when outside the field", () => {
    const save = newSave(pack, 6, 0, 5);
    for (let i = 0; i < 3; i++) simWeek(save);
    for (let t = 0; t < save.teams.length; t++) {
      const st = standpoint(save, t);
      const seeds = playoffSeeds(save)[save.teams[t]!.conf];
      if (seeds.includes(t)) expect(st.line).toContain("seed if it ended today");
      else expect(st.back).toBeGreaterThanOrEqual(0);
      expect(st.line).not.toMatch(/undefined|NaN/);
    }
  }, 60_000);
});
