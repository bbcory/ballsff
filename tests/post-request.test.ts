import { describe, expect, it } from "vitest";

import { matchName, nameChunks, parseRequest, selectionBrief, topicFrom } from "@/components/creator/post-request";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";

const P = (id: string, name: string, pos: string, team: string, week: number, over: Partial<LabPlayer> = {}): LabPlayer => ({
  id, name, pos, team, headshot: null, injury: "", sleeperId: null, espnId: null, week, next: week, trend: 0, ppg: week, games: 8, floor: week * 0.6, ceiling: week * 1.5,
  boom: 0.2, perWeek: week, ros: week * 8, vor: Math.max(0, week - 8), value: 60, opp: "OPP", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50, ...over,
} as LabPlayer);

const pool: LabPlayer[] = [
  P("estime", "Audric Estime", "RB", "DEN", 9),
  P("kjohn", "Kaleb Johnson", "RB", "PIT", 8),
  P("kiner", "Corey Kiner", "RB", "SF", 7),
  P("chase", "Ja'Marr Chase", "WR", "CIN", 19),
  P("nacua", "Puka Nacua", "WR", "LAR", 18),
  P("mharr1", "Marvin Harrison Jr.", "WR", "ARI", 13),
  P("jw1", "Josh Williams", "WR", "NYJ", 9),
  P("jw2", "Josh Williams", "RB", "MIA", 8.5),
  P("deep", "Mike Williams", "WR", "LV", 0.5),
  P("lead", "J.K. Dobbins", "RB", "DEN", 15, { injury: "Out" }),
];

describe("reading the message", () => {
  it("picks the topic from its words", () => {
    expect(topicFrom("waiver post Estime, Kaleb Johnson, Kiner")).toBe("waiver");
    expect(topicFrom("start/sit Chase vs Nacua")).toBe("start_sit");
    expect(topicFrom("make a buy low graphic for chase")).toBe("buy_low");
    expect(topicFrom("waiver tiers this week")).toBe("waiver_tiers");
    expect(topicFrom("sell high on Nacua")).toBe("sell_high");
    expect(topicFrom("deep dive on Puka")).toBe("spotlight");
    expect(topicFrom("Chase and Nacua")).toBeNull();
  });

  it("splits out the names and drops the filler", () => {
    expect(nameChunks("waiver post Audric Estime, Kaleb Johnson and Corey Kiner")).toEqual(["audric estime", "kaleb johnson", "corey kiner"]);
    expect(nameChunks("start/sit Chase vs Nacua")).toEqual(["chase", "nacua"]);
  });

  it("finds players by full name, last name, first name, a missing suffix or a close spelling", () => {
    expect(matchName("audric estime", pool).player?.id).toBe("estime");
    expect(matchName("kiner", pool).player?.id).toBe("kiner");
    expect(matchName("puka", pool).player?.id).toBe("nacua");
    expect(matchName("marvin harrison", pool).player?.id).toBe("mharr1");
    expect(matchName("jamarr chase", pool).player?.id).toBe("chase");
    expect(matchName("estimey", pool).player?.id).toBe("estime");
  });

  it("asks instead of guessing when a name fits two real players", () => {
    const m = matchName("josh williams", pool);
    expect(m.player).toBeNull();
    expect(m.options.map((p) => p.id)).toEqual(["jw1", "jw2"]);
    // A fantasy-relevant player beats an obscure namesake.
    expect(matchName("williams", [P("a", "Mike Williams", "WR", "LV", 0.5), P("b", "Javonte Williams", "RB", "DAL", 12)]).player?.id).toBe("b");
  });

  it("reads names out of a normal sentence", () => {
    const r = parseRequest("make me a post for kaleb johnson, corey kiner, and audric estime being the best waiver pickups.", pool);
    expect(r.template).toBe("waiver");
    expect(r.matches.map((m) => m.player?.id)).toEqual(["kjohn", "kiner", "estime"]);
    expect(parseRequest("kaleb johnson corey kiner audric estime waiver post", pool).matches.map((m) => m.player?.id)).toEqual(["kjohn", "kiner", "estime"]);
    expect(parseRequest("best waiver adds this week are estime and kiner", pool).matches.map((m) => m.player?.id)).toEqual(["estime", "kiner"]);
    const s = parseRequest("should i start puka or jamarr chase this week", pool);
    expect(s.template).toBe("start_sit");
    expect(s.matches.map((m) => m.player?.id)).toEqual(["nacua", "chase"]);
  });

  it("never turns ordinary words into players", () => {
    const withWords = [...pool, P("wl", "Will Levis", "QB", "TEN", 14), P("tb", "Tyler Best", "WR", "XX", 0.2)];
    expect(parseRequest("this will be the best buy low: estime", withWords).matches.map((m) => m.player?.id)).toEqual(["estime"]);
  });

  it("reads a whole request", () => {
    const r = parseRequest("waiver post Estime, Kaleb Johnson, Kiner", pool);
    expect(r.template).toBe("waiver");
    expect(r.matches.map((m) => m.player?.id)).toEqual(["estime", "kjohn", "kiner"]);
  });
});

describe("the case for each pick", () => {
  const intel = {
    season: 2026, week: 11, lastWeek: 10, allowed: [], games: [], odds: [], weather: [], rosPrev: {}, started: {},
    rostered: { estime: 14, kjohn: 9, chase: 99, nacua: 98 },
    usage: { lead: [9, 10].map((w) => ({ w, tgt: 2, tgtShare: 0.06, air: null, car: 17, carShare: 0.7, ppr: 15 })), estime: [9, 10].map((w) => ({ w, tgt: 0, tgtShare: 0, air: null, car: 3, carShare: 0.12, ppr: 3 })) },
  } as unknown as LabIntel;

  it("gives points for, context and against, says whether the model agrees, and sets the call", () => {
    const [b] = selectionBrief({ template: "waiver", chosen: [pool[0]!], players: pool, intel, week: 11, now: Date.parse("2026-11-12T12:00:00Z") });
    expect(b!.call).toBe("ADD");
    expect(b!.points.some((p) => p.tone === "for" && /14% rostered/.test(p.text))).toBe(true);
    expect(b!.points.some((p) => /Dobbins is out/.test(p.text))).toBe(true);
    expect(b!.points.some((p) => /Projected 9\.0 this week/.test(p.text))).toBe(true);
    // Points come out grouped: for, then context, then against.
    const order = b!.points.map((p) => p.tone);
    expect(order.indexOf("against") === -1 || order.lastIndexOf("for") < order.indexOf("against")).toBe(true);
    expect(b!.why.length).toBeGreaterThan(0);
  });

  it("is honest when the pick goes against the model", () => {
    const [b] = selectionBrief({ template: "waiver", chosen: [pool[3]!], players: pool, intel, week: 11, now: Date.parse("2026-11-12T12:00:00Z") });
    expect(b!.modelAgrees).toBe(false);
    expect(b!.points.some((p) => p.tone === "against" && /99% rostered/.test(p.text))).toBe(true);
    expect(b!.points.some((p) => p.tone === "against" && /wouldn't put him on this post/.test(p.text))).toBe(true);
  });

  it("calls start/sit pairs START then SIT", () => {
    const briefs = selectionBrief({ template: "start_sit", chosen: [pool[3]!, pool[4]!], players: pool, intel, week: 11, now: 0 });
    expect(briefs.map((b) => b.call)).toEqual(["START", "SIT"]);
  });
});
