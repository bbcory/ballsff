import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { Button } from "@/components/ui/button";
import { PlayerPhoto } from "./player-photo";
import { numberLabel, recentEvidence, upcomingGames, weekEvidence, workload, type GraphicConfig } from "./graphic-model";

const toneClass = { booms: "text-success", duds: "text-destructive", waiver: "text-dynasty", buy_low: "text-lab", sell_high: "text-warning", smash: "text-success", panic: "text-destructive", rankings: "text-dynasty", risers: "text-lab", playoffs: "text-dynasty", spotlight: "text-lab", start_sit: "text-lab" };
export function GraphicPlayers({ players, intel, config, onDetail }: { players: LabPlayer[]; intel: LabIntel | null | undefined; config: GraphicConfig; onDetail: (id: string) => void }) {
  return <div className={`social-player-list ${config.layout === "hero" ? "social-hero-list" : ""}`}>
    {players.map((p, i) => {
      const weekly = weekEvidence(p, intel, config.week), recent = recentEvidence(p, intel);
      const recap = config.template === "booms" || config.template === "duds";
      const valueStory = ["buy_low", "sell_high", "panic"].includes(config.template);
      const headline = recap ? numberLabel(weekly.game?.ppr) : config.template === "playoffs" ? numberLabel(p.playoffTotal) : valueStory ? String(p.value) : config.template === "risers" ? `+${p.rankMove ?? 0}` : numberLabel(p.week);
      const unit = recap ? "Recorded PPR" : config.template === "playoffs" ? "Playoff points" : valueStory ? "BB value / 99" : config.template === "risers" ? "Rank spots" : "Projected pts";
      const delta = recap ? weekly.delta !== null ? `${weekly.delta > 0 ? "+" : ""}${weekly.delta.toFixed(1)} vs prior avg` : "Prior baseline unavailable" : config.template === "waiver" ? `${numberLabel(intel?.rostered[p.id])}% rostered` : config.template === "risers" ? `${numberLabel(p.projMove)} pts movement` : p.opp ? `vs ${p.opp}` : "No matchup listed";
      const stats = recap ? [["Prior PPR avg", numberLabel(weekly.baseline)], ["Earlier games", String(weekly.sample)], ["Snap share", intel?.extra?.[p.id]?.snap[String(config.week)] != null ? `${Math.round((intel.extra[p.id]?.snap[String(config.week)] ?? 0) * 100)}%` : "—"]] : valueStory ? [["Recent PPR", numberLabel(recent.ppr)], ["Season PPG", numberLabel(p.ppg)], ["ROS / week", numberLabel(p.perWeek)]] : config.template === "playoffs" ? [["Weekly rate", numberLabel(p.perWeek)], ["Schedule ease", `${p.schedule}/100`], ["BB value", `${p.value}/99`]] : [["Floor", numberLabel(p.floor)], ["Ceiling", numberLabel(p.ceiling)], ["BB value", `${p.value}/99`]];
      const evidence = recap ? workload(weekly.game) : recent.rows.length ? p.pos === "QB" ? `${recent.rows.length}-game PPR average: ${numberLabel(recent.ppr)}` : `${recent.rows.length}-game usage · ${numberLabel(recent.targets)} targets/g · ${numberLabel(recent.carries)} carries/g${recent.share != null ? ` · ${Math.round(recent.share * 100)}% target share` : ""}` : "Recent usage coverage unavailable";
      const schedule = config.template === "playoffs" ? p.playoff.map((g) => ({ week: g.week, opp: g.opp ?? "BYE", proj: g.proj })) : upcomingGames(p, intel, intel?.week ?? config.week).map((g) => ({ ...g, proj: undefined }));
      return <article key={p.id} className={`social-player ${config.layout === "hero" && i === 0 ? "social-player-hero" : ""}`}>
        <div className="social-player-top"><span className={`font-display text-xl ${toneClass[config.template]}`}>0{i + 1}</span><span className="text-[10px] font-bold uppercase text-muted-foreground">{p.pos} · {p.team}{p.posRank ? ` · ${p.pos}${p.posRank}` : ""}</span>{p.injury && <span className="ml-auto text-[10px] font-bold text-destructive">{p.injury}</span>}{config.tags[p.id] && <span className={`ml-auto text-[10px] font-bold uppercase ${toneClass[config.template]}`}>{config.tags[p.id]}</span>}</div>
        <div className="social-player-identity"><PlayerPhoto player={p} className="social-portrait" /><div className="min-w-0 flex-1"><Button variant="ghost" className="social-player-name h-auto w-full justify-start whitespace-normal p-0 text-left font-display hover:bg-transparent" onClick={() => onDetail(p.id)} aria-label={`Inspect ${p.name}`}>{p.name}</Button><p className={`mt-1 text-[11px] font-semibold ${toneClass[config.template]}`}>{delta}</p></div><div className="social-player-number"><strong className={`font-display ${toneClass[config.template]}`}>{headline}</strong><span className="block text-[9px] font-bold uppercase text-muted-foreground">{unit}</span></div></div>
        <div className="social-stat-line">{stats.map(([label, value]) => <div key={label}><span className="font-mono text-sm font-semibold">{value}</span><span className="block text-[9px] uppercase text-muted-foreground">{label}</span></div>)}</div>
        <p className="social-evidence text-[11px] text-muted-foreground">{evidence}</p>
        {(config.notes[p.id] || (!recap && p.why?.[0])) && <p className="social-take text-xs">{config.notes[p.id] ? <><span className="font-bold text-dynasty">Cory’s take · </span>{config.notes[p.id]}</> : p.why?.[0]}</p>}
        {schedule.length > 0 && ["waiver", "buy_low", "sell_high", "playoffs", "spotlight"].includes(config.template) && <div className="social-schedule">{schedule.map((g) => <span key={g.week}><b className="text-lab">W{g.week}</b> {g.opp}{g.proj !== undefined ? ` · ${g.proj.toFixed(1)}` : ""}</span>)}</div>}
      </article>;
    })}
  </div>;
}