import { describe, expect, it } from "vitest";
import type { LabPlayer } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";
import { playerForecastContext } from "./prediction-context";
import { buildForecasts } from "./prediction-engine";

const player = (id:string,pos:string,injury="",team="CHI"):LabPlayer => ({id,name:id,pos,team,injury,headshot:null,sleeperId:null,espnId:null,week:16,next:16,trend:0,ppg:16,games:6,floor:8,ceiling:25,boom:.2,perWeek:16,ros:160,vor:5,value:70,opp:null,kickoff:null,matchup:null,playoff:[],playoffTotal:0,schedule:50});
const usage = (w:number,share:number,extra:Partial<UsageWeek>={}):UsageWeek => ({w,team:"CHI",tgt:share*30,tgtShare:share,car:share*30,carShare:share,air:share,ppr:20,tds:1,...extra});
const intel = (rows:Record<string,UsageWeek[]>):LabIntel => ({season:2026,week:7,lastWeek:6,usage:rows,allowed:[],games:[],odds:[],weather:[],rostered:{},rosPrev:{}});

describe("cross-position prediction context",()=> {
  it("Swift's recorded temporary role is not a buy when Monangai may resume normal work",()=> {
    const swift=player("Swift","RB"), monangai=player("Monangai","RB","Questionable");
    monangai.perWeek=11;
    const data=intel({Swift:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.35:.7)),Monangai:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.5:.1))});
    const context=playerForecastContext(swift,[swift,monangai],data);
    expect(context.squeeze).toBe(true);
    expect(context.observations[0]?.direction).toBeLessThan(0);
    const f=buildForecasts([swift,monangai],data).find(x=>x.id==="Swift");
    expect(f?.scores.buy_low).toBe(0);
    expect(f?.scores.breakout).toBe(0);
    expect(f?.scores.sell_high).toBeGreaterThan(0);
  });
  it("a returning receiver's measured target competition also affects other receiver positions",()=> {
    const te=player("TE","TE"),wr=player("WR","WR","Questionable");
    const data=intel({TE:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.12:.3)),WR:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.3:.05))});
    expect(playerForecastContext(te,[te,wr],data).squeeze).toBe(true);
  });
  it("missing teammate rows never establish a return or a workload squeeze",()=> {
    const a=player("a","WR"),b=player("b","WR","Questionable");
    expect(playerForecastContext(a,[a,b],intel({a:[1,2,3,4,5,6].map(w=>usage(w,.3)),b:[1,2].map(w=>usage(w,.3))})).observations).toEqual([]);
  });
  it("does not claim a currently out teammate is returning soon",()=> {
    const a=player("a","RB"),b=player("b","RB","Out");
    expect(playerForecastContext(a,[a,b],intel({a:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.3:.7)),b:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.5:.1))})).squeeze).toBe(false);
  });
  const qbScenario=(upgrade:boolean)=> {
    const receiver=player("receiver","WR"), starter=player("starter","QB","Out"), backup=player("backup","QB");
    starter.week=0;
    const data=intel({starter:[1,2,3,4].map(w=>usage(w,0,{att:30,passEpa:0})),backup:[5,6].map(w=>usage(w,0,{att:upgrade?40:20,passEpa:upgrade?12:-6})),receiver:[1,2,3,4,5,6].map(w=>usage(w,.2,{tgt:w<=4?6:upgrade?12:2}))});
    return {receiver,players:[receiver,starter,backup],data};
  };
  it("a more productive backup upgrades rather than automatically downgrades a receiver",()=> {
    const s=qbScenario(true);
    expect(playerForecastContext(s.receiver,s.players,s.data).observations.find(x=>x.kind==="quarterback")?.direction).toBeGreaterThan(0);
  });
  it("measured lower volume and weaker personal targeting can downgrade a receiver",()=> {
    const s=qbScenario(false);
    expect(playerForecastContext(s.receiver,s.players,s.data).observations.find(x=>x.kind==="quarterback")?.direction).toBeLessThan(0);
  });
  it("QB fit is receiver-specific rather than a blanket team multiplier",()=> {
    const s=qbScenario(true), second=player("second","WR");
    s.data.usage["second"]=[1,2,3,4,5,6].map(w=>usage(w,.2,{tgt:w<=4?10:1}));
    const c=playerForecastContext(second,[...s.players,second],s.data);
    expect(c.observations.find(x=>x.kind==="quarterback")?.direction).toBeLessThan(0);
  });
  it("sparse QB evidence stays neutral",()=> {
    const s=qbScenario(true); s.data.usage["backup"]=s.data.usage["backup"]?.slice(0,1)??[];
    const c=playerForecastContext(s.receiver,s.players,s.data);
    expect(c.observations.filter(x=>x.kind==="quarterback")).toEqual([]);
    expect(c.gaps.some(x=>x.includes("fewer than two"))).toBe(true);
  });
  it("does not borrow usage from a previous team or incomplete/future weeks",()=> {
    const s=qbScenario(true);
    s.data.usage["backup"]=(s.data.usage["backup"]??[]).map(x=>({...x,team:"ARI"}));
    expect(playerForecastContext(s.receiver,s.players,s.data).observations.filter(x=>x.kind==="quarterback")).toEqual([]);
    s.data.usage["backup"]=[usage(7,0,{att:40,passEpa:12}),usage(8,0,{att:40,passEpa:12})];
    expect(playerForecastContext(s.receiver,s.players,s.data).observations.filter(x=>x.kind==="quarterback")).toEqual([]);
  });
  it("loss of pass-catching weapons affects the QB only when his own paired efficiency supports it",()=> {
    const qb=player("QB","QB"), wr=player("WR","WR","Out");
    const d=intel({QB:[1,2,3,4,5,6].map(w=>usage(w,0,{att:30,passEpa:w<=3?9:-3})),WR:[1,2,3,4,5,6].map(w=>usage(w,w<=3?.3:.05))});
    expect(playerForecastContext(qb,[qb,wr],d).observations.find(x=>x.kind==="weapons")?.direction).toBeLessThan(0);
  });
});