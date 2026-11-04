/** Public, athlete-ID/team/week paired observations. No assumed return dates or backup penalty. */
import type { LabPlayer } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";
import { availability } from "./player-context";

export interface ContextObservation {
  kind: "room" | "quarterback" | "weapons";
  label: string;
  detail: string;
  /** Bounded directional evidence, not a projected points multiplier. */
  direction: number;
  games: number;
}
export interface ForecastContext { observations: ContextObservation[]; gaps: string[]; squeeze: boolean }
const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const cap = (x: number) => Math.max(-1, Math.min(1, x));
const fmt = (x: number) => x.toFixed(1);
const targets = (x: UsageWeek) => finite(x.tgtShare) ? x.tgtShare : null;
const opportunity = (pos: string, x: UsageWeek) => pos === "RB" ? finite(x.carShare) && finite(x.tgtShare) ? x.carShare * .65 + x.tgtShare * .35 : null : targets(x);

export function playerForecastContext(p: LabPlayer, players: LabPlayer[], intel: LabIntel): ForecastContext {
  const observations: ContextObservation[] = [], gaps: string[] = [];
  const rows = (who: LabPlayer) => (intel.usage[who.id] ?? []).filter(x => x.team === who.team && x.w < intel.week && !(intel.partialWeeks ?? []).includes(x.w)).sort((a,b) => b.w-a.w);
  const own = rows(p);
  const mates = players.filter(m => m.team === p.team && m.id !== p.id);
  let squeeze = false;
  if (["RB", "WR", "TE"].includes(p.pos)) {
    for (const m of mates.filter(m => ["RB", "WR", "TE"].includes(m.pos) && (p.pos !== "RB" || m.pos === "RB"))) {
      const mr = rows(m);
      const pairs = own.flatMap(x => {
        const y = mr.find(y => y.w === x.w), a = opportunity(p.pos,x);
        const b = y ? opportunity(m.pos,y) : null;
        return a !== null && b !== null ? [{ w:x.w, a,b }] : [];
      });
      if (pairs.length < 4) continue;
      const peak = Math.max(...pairs.map(x => x.b));
      if (peak < .12) continue;
      const restricted = pairs.filter(x => x.b < peak * .45), shared = pairs.filter(x => x.b >= peak * .7);
      if (restricted.length < 2 || shared.length < 2) continue;
      const latest = pairs[0];
      if (!latest || latest.w < intel.week-2) continue;
      const returning = availability(m.injury) === "questionable" || (availability(m.injury) === "healthy" && latest.b >= peak*.7 && pairs.slice(1,3).some(x => x.b < peak*.45));
      if (!returning) continue;
      const low = avg(restricted.map(x=>x.a)), normal = avg(shared.map(x=>x.a));
      const delta = normal-low;
      if (Math.abs(delta) < .04) continue;
      const n = Math.min(restricted.length,shared.length);
      const direction = cap(delta/.15) * n/(n+2);
      if (direction < -.2) squeeze = true;
      observations.push({ kind:"room", label:`Workload with ${m.name}`, direction, games:pairs.length,
        detail:`${p.name}'s ${p.pos === "RB" ? "carry/target opportunity" : "target"} share averaged ${fmt(low*100)}% in ${restricted.length} games with ${m.name} on reduced work, versus ${fmt(normal*100)}% in ${shared.length} games with his usual involvement. ${m.injury ? `${m.name} is listed ${m.injury}; a return date is not confirmed` : `${m.name}'s recorded workload has rebounded`}. This is an observed split, not proof the teammate caused it.` });
    }
    const qbs = players.filter(m => m.team === p.team && m.pos === "QB");
    const profiles = qbs.map(q => ({q, r:rows(q).filter(x=>finite(x.att) && x.att>=15)}));
    const usual = [...profiles].sort((a,b)=>b.r.reduce((s,x)=>s+(x.att??0),0)-a.r.reduce((s,x)=>s+(x.att??0),0))[0];
    const options = profiles.filter(x=>availability(x.q.injury)==="healthy" && x.q.week>0).sort((a,b)=>b.q.week-a.q.week);
    const active = options[0];
    const other = options[1];
    const clear = active && (!other || active.q.week >= other.q.week*1.25);
    if (usual && active && usual.q.id !== active.q.id && clear) {
      const paired = (profile: typeof usual) => profile.r.flatMap(q=> {
        const x = own.find(x=>x.w===q.w);
        const teamAttempts = profiles.reduce((n,pr)=>n+(pr.r.find(x=>x.w===q.w)?.att??0),0);
        return x && finite(x.tgt) && finite(q.att) && q.att>=teamAttempts*.65 ? [{q,x}] : [];
      });
      const before = paired(usual), after = paired(active);
      if (before.length>=2 && after.length>=2) {
        const attempts = (xs: typeof before) => avg(xs.map(x=>x.q.att??0));
        const share = (xs: typeof before) => xs.reduce((s,x)=>s+(x.x.tgt??0),0)/Math.max(1,xs.reduce((s,x)=>s+(x.q.att??0),0));
        const epa = (xs: typeof before) => { const known=xs.filter(x=>finite(x.q.passEpa)); return known.length>=2 ? known.reduce((s,x)=>s+(x.q.passEpa??0),0)/known.reduce((s,x)=>s+(x.q.att??0),0) : null; };
        const a = attempts(before), b = attempts(after), s = share(before), t = share(after), e = epa(before), f = epa(after);
        const n=Math.min(before.length,after.length);
        const direction=cap((b/a-1)*1.5+(s>0?t/s-1:0)*1.5+(e!==null && f!==null?(f-e)*.8:0))*n/(n+3);
        observations.push({kind:"quarterback",label:`QB fit: ${active.q.name}`,direction,games:before.length+after.length,
          detail:`The current projection points to ${active.q.name}, not a confirmed starter designation. In ${after.length} paired games with him versus ${before.length} with ${usual.q.name}, passing attempts averaged ${fmt(b)} versus ${fmt(a)}, and ${p.name}'s targets per team-QB attempt were ${fmt(t*100)}% versus ${fmt(s*100)}%${e!==null && f!==null ? `; QB EPA/attempt was ${f.toFixed(2)} versus ${e.toFixed(2)}` : ""}. The sample is shrunk toward neutral; opponent and game-script differences can affect it.`});
      } else gaps.push(`QB change toward ${active.q.name}: fewer than two paired games with each quarterback; no automatic upgrade or downgrade.`);
    } else if (usual && active && usual.q.id!==active.q.id) gaps.push("Starting quarterback is ambiguous; no quarterback-change adjustment.");
    gaps.push("Verified slot alignment and first-read target tendencies are unavailable; target-share splits are not first-read or slot labels.");
  }
  if (p.pos === "QB") {
    for (const m of mates.filter(m=>["WR","TE","RB"].includes(m.pos) && availability(m.injury)!=="healthy")) {
      const mr=rows(m), pairs=own.flatMap(q=> { const x=mr.find(x=>x.w===q.w); return x && finite(x.tgtShare) && finite(q.att) && q.att>=15 && finite(q.passEpa) ? [{share:x.tgtShare, epa:q.passEpa/q.att}] : []; });
      const peak=Math.max(0,...pairs.map(x=>x.share));
      if(peak<.15) continue;
      const full=pairs.filter(x=>x.share>=peak*.7), low=pairs.filter(x=>x.share<peak*.45);
      if(full.length<2 || low.length<2) continue;
      const a=avg(full.map(x=>x.epa)), b=avg(low.map(x=>x.epa)), n=Math.min(full.length,low.length);
      const direction=cap((b-a)*2)*n/(n+3);
      observations.push({kind:"weapons",label:`Passing with ${m.name} limited`,direction,games:pairs.length,detail:`${m.name} is listed ${m.injury}. ${p.name}'s EPA/attempt averaged ${b.toFixed(2)} in ${low.length} games with that teammate on reduced targets versus ${a.toFixed(2)} in ${full.length} games with normal involvement. This is a historical association, not an assumed injury effect or recovery date.`});
    }
  }
  if (!own.length) gaps.push("Team-scoped completed usage is not available in this snapshot; context stays neutral until its scheduled refresh.");
  return {observations:observations.sort((a,b)=>Math.abs(b.direction)-Math.abs(a.direction)).slice(0,4),gaps,squeeze};
}