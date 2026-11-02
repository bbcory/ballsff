import { describe, expect, it } from "vitest";
import { DEFAULT_SCORING, normalizeSettings } from "../src/lib/league-settings";
import { scoreBreakdown, scoreStatLine } from "../src/lib/scoring";
import { defenseYardsPoints } from "../src/lib/defense-scoring";
import { boxToFantasyStats } from "../src/lib/fantasy-live.server";

const scoring = { ...DEFAULT_SCORING, rec_te_bonus: 0.25, def_ya_0_99:5, def_ya_100_199:3, def_ya_200_299:2, def_ya_300_349:0, def_ya_350_399:-1, def_ya_400_449:-3, def_ya_450_499:-5, def_ya_500_549:-6, def_ya_550_plus:-7 };

describe("Big Balls ESPN defense parity", () => {
  it("scores Bengals Week 8 as 2, not 5: 440 yards cost three points", () => {
    const stats = { sack:2, fum_rec:2, safe:1, pts_allow:36, yds_allow:440 };
    expect(scoreStatLine(stats,"DEF",scoring)).toBe(2);
    expect(scoreBreakdown(stats,"DEF",scoring).find((p)=>p.label==="Yards allowed")?.points).toBe(-3);
    expect(scoreBreakdown(stats,"DEF",scoring).reduce((sum,p)=>sum+p.points,0)).toBe(2);
  });
  it("scores Lions Week 8 as 8, not 6: 266 yards earn two points", () => {
    expect(scoreStatLine({sack:3,int:1,pts_allow:15,yds_allow:266},"DEF",scoring)).toBe(8);
  });
  it.each([[99,5],[100,3],[199,3],[200,2],[299,2],[300,0],[349,0],[350,-1],[399,-1],[400,-3],[449,-3],[450,-5],[499,-5],[500,-6],[549,-6],[550,-7]])("applies ESPN bracket at %i yards", (yards,points)=>{
    expect(defenseYardsPoints(yards,scoring)).toBe(points);
  });
  it("preserves other leagues and custom scoring, including TE premium", () => {
    expect(defenseYardsPoints(440,DEFAULT_SCORING)).toBe(0);
    expect(defenseYardsPoints(undefined,scoring)).toBe(0);
    const rules=normalizeSettings({scoring_json:scoring}).scoring;
    expect(scoreStatLine({rec:4},"TE",rules)).toBe(5);
    expect(defenseYardsPoints(440,{...scoring,def_ya_400_449:-8})).toBe(-8);
  });
  it("live team totals preserve net yards and turnovers when athlete rows are missing", () => {
    const parsed=boxToFantasyStats({header:{competitions:[{competitors:[{team:{abbreviation:"CIN"},score:"43"},{team:{abbreviation:"TEN"},score:"36"}]}]},boxscore:{teams:[{team:{abbreviation:"TEN"},statistics:[{name:"totalYards",displayValue:"440"},{name:"fumblesLost",displayValue:"2"}]},{team:{abbreviation:"CIN"},statistics:[{name:"totalYards",displayValue:"510"},{name:"fumblesLost",displayValue:"1"}]}]}});
    expect(parsed.teamDef.get("CIN")?.yds_allow).toBe(440);
    expect(parsed.teamDef.get("CIN")?.fum_rec).toBe(2);
    expect(parsed.teamDef.get("TEN")?.yds_allow).toBe(510);
  });
  it("does not reverse defensive TD or safety points-allowed ownership", () => {
    const parsed=boxToFantasyStats({header:{competitions:[{competitors:[{team:{abbreviation:"CIN"},score:"2"},{team:{abbreviation:"TEN"},score:"0"}]}]},scoringPlays:[{id:"safety",team:{abbreviation:"CIN"},type:{text:"Safety"},text:"Safety"}]});
    expect(parsed.teamDef.get("CIN")?.safe).toBe(1);
    expect(parsed.teamDef.get("CIN")?.pts_allow).toBe(0);
    expect(parsed.teamDef.get("TEN")?.pts_allow).toBe(0);
  });
});