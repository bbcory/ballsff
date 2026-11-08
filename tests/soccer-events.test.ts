import { describe, expect, it } from "vitest";
import { minuteValue, parseForm, parseSoccerDetails, redCards, scorerLines, shootoutScore, shortName, soccerStatLine, stripPct } from "@/lib/soccer-events";

const details = [
  { type: { text: "Goal" }, clock: { value: 930, displayValue: "16'" }, team: { id: "359" }, scoringPlay: true, athletesInvolved: ["Kai Havertz"] },
  { type: { text: "Yellow Card" }, clock: { value: 2700, displayValue: "45'+2'" }, team: { id: "364" }, yellowCard: true, athletesInvolved: ["Bradley Barcola"] },
  { type: { text: "Penalty - Scored" }, clock: { value: 4200, displayValue: "71'" }, team: { id: "364" }, scoringPlay: true, penaltyKick: true, athletesInvolved: ["Mohamed Salah"] },
  { type: { text: "Goal" }, clock: { value: 3100, displayValue: "52'" }, team: { id: "359" }, scoringPlay: true, athletesInvolved: [{ id: "9", displayName: "Kai Havertz" }] },
  { type: { text: "Own Goal" }, clock: { value: 5000, displayValue: "84'" }, team: { id: "359" }, scoringPlay: true, ownGoal: true, athletesInvolved: ["Virgil van Dijk"] },
  { type: { text: "Red Card" }, clock: { value: 5300, displayValue: "88'" }, team: { id: "364" }, redCard: true, athletesInvolved: ["Ibrahima Konaté"] },
  { type: { text: "Kickoff" }, clock: { displayValue: "1'" } },
];

describe("soccer events", () => {
  it("parses minutes including stoppage time", () => {
    expect(minuteValue("16'")).toBe(16);
    expect(minuteValue("45'+2'")).toBeCloseTo(45.02);
    expect(minuteValue("90'+10'")).toBeCloseTo(90.1);
    expect(minuteValue("", 930)).toBe(16);
  });
  it("orders events, resolves sides by team id and drops non-events", () => {
    const ev = parseSoccerDetails(details, "364", "359");
    expect(ev.map((e) => e.kind)).toEqual(["goal", "yellow", "goal", "penalty-goal", "own-goal", "red"]);
    expect(ev[0]!.side).toBe("away");
    expect(ev[2]!.ids).toEqual(["9"]);
  });
  it("builds one scorer line per player with tags", () => {
    const ev = parseSoccerDetails(details, "364", "359");
    expect(scorerLines(ev, "away")).toEqual(["Havertz 16', 52'", "van Dijk 84' (OG)"]);
    expect(scorerLines(ev, "home")).toEqual(["Salah 71' (P)"]);
    expect(redCards(ev, "home")).toBe(1);
  });
  it("counts shootout kicks", () => {
    const ev = parseSoccerDetails([
      { type: { text: "Shootout" }, shootout: true, scoringPlay: true, team: { id: "1" }, clock: { displayValue: "120'" } },
      { type: { text: "Shootout" }, shootout: true, scoringPlay: false, team: { id: "2" }, clock: { displayValue: "120'" } },
      { type: { text: "Shootout" }, shootout: true, scoringPlay: true, team: { id: "2" }, clock: { displayValue: "120'" } },
    ], "1", "2");
    expect(shootoutScore(ev)).toEqual({ home: 1, away: 1 });
    expect(shootoutScore([])).toBeNull();
  });
  it("short names, form and stat line", () => {
    expect(shortName("Bukayo Saka")).toBe("Saka");
    expect(shortName("Vinícius Júnior")).toBe("Vinícius Júnior");
    expect(shortName("Rodri")).toBe("Rodri");
    expect(shortName("Kevin De Bruyne")).toBe("De Bruyne");
    expect(parseForm("llwwwd")).toEqual(["L", "W", "W", "W", "D"]);
    expect(soccerStatLine(
      [{ name: "possessionPct", displayValue: "56.4" }, { name: "totalShots", displayValue: "17" }, { name: "shotsOnTarget", displayValue: "6" }],
      [{ name: "totalShots", displayValue: "9" }, { name: "shotsOnTarget", displayValue: "2" }],
    )).toBe("56% poss · Shots 17-9 · On target 6-2");
    expect(stripPct(45, false)).toBe(50);
    expect(stripPct(130, true)).toBe(100);
  });
});

import { formationRows, soccerLineups, soccerRosterTables } from "@/lib/soccer-events";

const st = (o: Record<string, number>) => Object.entries(o).map(([name, value]) => ({ name, value }));
const rosters = [
  {
    homeAway: "home",
    formation: "4-3-3",
    team: { abbreviation: "LIV" },
    roster: [
      { athlete: { id: "1", shortName: "A. Becker" }, position: { abbreviation: "G" }, starter: true, formationPlace: "1", stats: st({ appearances: 1, saves: 4, goalsConceded: 1, shotsFaced: 5 }) },
      ...[2, 3, 4, 5].map((n) => ({ athlete: { id: String(n), shortName: `D${n}` }, position: { abbreviation: "CD" }, starter: true, formationPlace: String(n), stats: st({ appearances: 1 }) })),
      ...[6, 7, 8].map((n) => ({ athlete: { id: String(n), shortName: `M${n}` }, position: { abbreviation: "CM" }, starter: true, formationPlace: String(n), stats: st({ appearances: 1, totalShots: 1 }) })),
      ...[9, 10].map((n) => ({ athlete: { id: String(n), shortName: `F${n}` }, position: { abbreviation: "F" }, starter: true, formationPlace: String(n), stats: st({ appearances: 1 }) })),
      { athlete: { id: "11", shortName: "M. Salah" }, position: { abbreviation: "F" }, starter: true, formationPlace: "11", subbedOut: true, stats: st({ appearances: 1, totalGoals: 1, totalShots: 4, shotsOnTarget: 2 }) },
      { athlete: { id: "12", shortName: "D. Núñez" }, position: { abbreviation: "F" }, starter: false, subbedIn: { didSub: true }, stats: st({ appearances: 1, totalShots: 1 }) },
      { athlete: { id: "13", shortName: "Unused" }, position: { abbreviation: "D" }, starter: false, stats: st({ appearances: 0 }) },
    ],
  },
  { homeAway: "away", team: { abbreviation: "ARS" }, roster: [{ athlete: { id: "20", shortName: "D. Raya" }, position: { abbreviation: "G" }, starter: true, stats: st({ saves: 2 }) }] },
];

describe("soccer lineups and player tables", () => {
  it("builds outfield and keeper tables, away first, unused subs left out", () => {
    const t = soccerRosterTables(rosters);
    expect(t.map((x) => `${x.team}:${x.title}`)).toEqual(["ARS:Goalkeeper", "LIV:Outfield", "LIV:Goalkeeper"]);
    const out = t[1]!;
    expect(out.columns.slice(0, 4)).toEqual(["G", "A", "SH", "SOT"]);
    expect(out.rows.map((r) => r.athleteId)).not.toContain("13");
    const salah = out.rows.find((r) => r.athleteId === "11")!;
    expect(salah.values.slice(0, 4)).toEqual(["1", "0", "4", "2"]);
    expect(salah.detail).toContain("Off");
    expect(out.rows.at(-1)!.detail).toContain("Sub");
    expect(out.totals[2]).toBe("8");
    expect(t[2]!.rows[0]!.values.slice(0, 2)).toEqual(["4", "1"]);
  });
  it("lays out the formation in lines", () => {
    const [liv] = soccerLineups(rosters);
    expect(liv!.formation).toBe("4-3-3");
    expect(liv!.subs.map((s) => s.id)).toEqual(["12"]);
    const rows = formationRows(liv!.formation, liv!.starters);
    expect(rows.map((r) => r.length)).toEqual([1, 4, 3, 3]);
    expect(formationRows("", liv!.starters).length).toBeGreaterThan(1);
  });
});

import { isSoccerFeedPlay, soccerShots } from "@/lib/soccer-events";

describe("soccer feed filter and shot map", () => {
  it("keeps moments, drops touches", () => {
    for (const t of ["Goal", "Goal - Header", "Shot Off Target", "Shot On Target", "Yellow Card", "Substitution", "Offside", "Corner Kick", "Kickoff", "Halftime", "Penalty - Scored"]) expect(isSoccerFeedPlay(t)).toBe(true);
    for (const t of ["Pass", "Goal Kick", "Assists Shot", "Throw In", "Tackle", "Ball touch", "Aerial", "Interception", "Foul", "Free Kick", "Cross", "Out", "Blocked Pass", "Start Delay"]) expect(isSoccerFeedPlay(t)).toBe(false);
  });
  it("maps shots with away mirrored", () => {
    const s = soccerShots([
      { playType: "Shot Off Target", text: "", team: "LIV", clock: "43'", coordX: 91.2, coordY: 50.3, athleteName: "Mac Allister" },
      { playType: "Goal", text: "", team: "ARS", clock: "16'", coordX: 88, coordY: 40, isScoring: true },
      { playType: "Pass", text: "", team: "ARS", clock: "1'", coordX: 50, coordY: 50 },
      { playType: "Shot On Target", text: "", team: "ARS", clock: "20'", coordX: null, coordY: null },
    ], "LIV", "ARS");
    expect(s).toHaveLength(2);
    expect(s[0]).toMatchObject({ side: "home", result: "off", x: 91.2 });
    expect(s[1]).toMatchObject({ side: "away", result: "goal", x: 12 });
  });
});
