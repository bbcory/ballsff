import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { PlayerPhoto } from "./player-photo";
import { cardContext } from "./graphic-model";
import { Section } from "./graphic-players";
import { outlookModel, type OutlookTone, type PlayerAge } from "./outlook-model";

const toneText = (t?: OutlookTone) => (t === "good" ? "text-success" : t === "bad" ? "text-destructive" : "text-foreground");

/** One-player full-surface outlook: week, rest of season and dynasty, with creator-picked callouts. */
export function OutlookGraphic({ player, intel, pool, age, highlights, rating, summary, week, format }: { player: LabPlayer; intel: LabIntel | null | undefined; pool: LabPlayer[]; age: PlayerAge | null; highlights: string[]; rating: string; summary: string; week: number; format: "story" | "portrait" | "square" }) {
  const m = outlookModel(player, intel, pool, age);
  const chart = cardContext(player, intel, "spotlight", week).sections.find((s) => s.kind === "chart");
  const keyTiles = m.horizons.flatMap((h) => h.tiles).filter((t) => highlights.includes(t.key));
  const story = format === "story";
  return <div className="space-y-3">
    <div className="flex items-end gap-4 border-b border-border pb-3">
      <PlayerPhoto player={player} className={story ? "h-40 w-32 shrink-0" : "h-28 w-24 shrink-0"} />
      <div className="min-w-0 flex-1 pb-1">
        <p className="text-[10px] font-bold uppercase text-dynasty">{player.pos} · {player.team}{player.posRank ? ` · ${player.pos}${player.posRank}` : ""}</p>
        <h3 className="mt-1 break-words font-display text-4xl leading-none">{player.name}</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-dynasty px-2 py-0.5 text-[10px] font-bold uppercase text-dynasty">{rating}</span>
          {m.windowLabel && <span className="rounded-full border border-lab px-2 py-0.5 text-[10px] font-bold uppercase text-lab">Dynasty · {m.windowLabel}</span>}
        </div>
      </div>
    </div>
    {keyTiles.length > 0 && <div className={`grid gap-2 ${keyTiles.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
      {keyTiles.map((t) => <div key={t.key} className="rounded-md border-2 border-dynasty bg-dynasty/10 p-2">
        <p className="text-[9px] font-bold uppercase text-dynasty">★ {t.label}</p>
        <p className={`font-display text-3xl leading-tight ${toneText(t.tone)}`}>{t.value}</p>
        {t.sub && <p className="text-[10px] text-muted-foreground">{t.sub}</p>}
      </div>)}
    </div>}
    {summary && <p className="border-l-2 border-dynasty pl-3 text-xs leading-snug">{summary}</p>}
    {m.horizons.map((h) => <div key={h.key} className="space-y-1.5">
      <p className="text-[10px] font-bold uppercase text-lab">{h.title}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {h.tiles.filter((t) => !highlights.includes(t.key)).map((t) => <div key={t.key} className="rounded-md border border-border bg-surface/60 p-1.5">
          <p className="break-words text-[10px] font-bold uppercase text-muted-foreground">{t.label}</p>
          <p className={`break-words font-mono text-base font-bold ${toneText(t.tone)}`}>{t.value}</p>
          {t.sub && <p className="break-words text-[10px] font-semibold text-muted-foreground">{t.sub}</p>}
        </div>)}
      </div>
      {h.key === "week" && m.schedule.length > 0 && <Strip title="Next up" games={m.schedule} />}
      {h.key === "ros" && m.playoffs.length > 0 && <Strip title="Playoff path" games={m.playoffs} />}
      {h.key === "dynasty" && m.path.length > 0 && <div className="flex items-end gap-1.5 pt-1">{m.path.map((p) => <div key={p.year} className="flex flex-1 flex-col items-center gap-0.5">
        <span className="flex h-12 w-full items-end rounded-sm bg-muted"><i className={`block w-full rounded-sm ${p.level >= 0.95 ? "bg-success" : p.level >= 0.75 ? "bg-dynasty" : "bg-destructive"}`} style={{ height: `${Math.max(6, p.level * 100)}%` }} /></span>
        <span className="text-[8px] text-muted-foreground">{p.year} · {p.age}</span>
      </div>)}</div>}
    </div>)}
    {story && chart && <Section s={chart} />}
  </div>;
}

function Strip({ title, games }: { title: string; games: { w: number; opp: string; grade?: string | undefined; tone?: OutlookTone | undefined }[] }) {
  return <div className="flex items-center gap-1.5"><span className="w-16 shrink-0 text-[8px] uppercase text-muted-foreground">{title}</span>
    {games.map((g) => <span key={g.w} className="flex-1 rounded-sm border border-border px-1 py-0.5 text-center text-[9px]"><span className="text-muted-foreground">W{g.w}</span> <b>{g.opp}</b>{g.grade && <b className={`ml-1 ${toneText(g.tone)}`}>{g.grade}</b>}</span>)}
  </div>;
}
