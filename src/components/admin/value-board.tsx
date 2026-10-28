/**
 * Trade Lab value board — dense "data terminal" table of every asset's trade
 * value, split into this week / rest of season / playoffs, with the context
 * factors and remaining schedule behind each number.
 */
import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LabAsset, LabBoard } from "@/lib/trade-lab";

type Scope = "all" | "mine" | "rostered" | "fa";
type SortKey = "value" | "now" | "ros" | "po" | "sos";
const POS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"] as const;
const SORTS: { id: SortKey; label: string }[] = [
  { id: "value", label: "VAL" }, { id: "now", label: "NOW" }, { id: "ros", label: "ROS" }, { id: "po", label: "PO" }, { id: "sos", label: "SOS" },
];

const sortVal = (a: LabAsset, k: SortKey) =>
  k === "value" ? a.value : k === "now" ? a.nowValue ?? 0 : k === "ros" ? a.rosValue ?? 0 : k === "po" ? a.playoffValue : -(a.sosRank ?? 999);

export function ValueBoard({ board, myTeamId, onAdd }: { board: LabBoard; myTeamId: string; onAdd: (asset: LabAsset) => void }) {
  const [pos, setPos] = useState<(typeof POS)[number]>("ALL");
  const [scope, setScope] = useState<Scope>("all");
  const [sort, setSort] = useState<SortKey>("value");
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(40);
  const [team, setTeam] = useState("");
  const teamName = useMemo(() => new Map(board.teams.map((t) => [t.id, t.name])), [board]);
  const rows = useMemo(() => board.assets
    .filter((a) => a.kind !== "pick")
    .filter((a) => pos === "ALL" || a.position === pos || (pos === "DEF" && a.position === "DST"))
    .filter((a) => !team || a.teamId === team)
    .filter((a) => !!team || scope === "all" || (scope === "mine" ? a.teamId === myTeamId : scope === "fa" ? a.kind === "fa" : a.kind === "player"))
    .sort((a, b) => sortVal(b, sort) - sortVal(a, sort)), [board, pos, scope, sort, myTeamId, team]);
  const max = Math.max(1, ...rows.map((r) => r.value));

  return (
    <section className="terminal overflow-hidden rounded-md border border-border bg-surface-1">
      <header className="flex items-center justify-between border-b border-border px-3 py-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Value board</p>
          <p className="font-mono text-[10px] text-muted-foreground">WK {board.week} · {board.weeksLeft} WKS LEFT · PO {board.playoffWeeks.join("/")}</p>
        </div>
        <p className="font-mono text-[10px] text-muted-foreground">{rows.length} rows</p>
      </header>

      <div className="space-y-1.5 border-b border-border px-3 py-2">
        <label className="block">
          <span className="mb-0.5 block font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Big Balls team</span>
          <select
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className={cn("w-full rounded-sm border bg-surface-2 px-2 py-2 font-mono text-[12px] font-bold uppercase", team ? "border-primary text-primary" : "border-border text-foreground")}
          >
            <option value="">All teams</option>
            {[...board.teams].sort((x, y) => x.seed - y.seed).map((t) => (
              <option key={t.id} value={t.id}>#{t.seed} {t.name} ({t.wins}-{t.losses}){t.id === myTeamId ? " · you" : ""}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-1 overflow-x-auto">
          {POS.map((p) => <Chip key={p} on={pos === p} onClick={() => setPos(p)}>{p}</Chip>)}
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {(["all", "mine", "rostered", "fa"] as Scope[]).map((s) => <Chip key={s} on={!team && scope === s} onClick={() => { setTeam(""); setScope(s); }}>{s === "fa" ? "FREE AGENTS" : s.toUpperCase()}</Chip>)}
        </div>
      </div>

      <div className="grid grid-cols-[1.5rem_1fr_repeat(4,2.6rem)] items-center gap-x-1 border-b border-border bg-surface-2 px-2 py-1 font-mono text-[9px] uppercase text-muted-foreground">
        <span>#</span><span>Player</span>
        {SORTS.filter((s) => s.id !== "value").map((s) => (
          <button key={s.id} onClick={() => setSort(sort === s.id ? "value" : s.id)} className={cn("text-right", sort === s.id && "font-bold text-primary")}>{s.label}{sort === s.id ? "▾" : ""}</button>
        ))}
      </div>

      <ol>
        {rows.slice(0, limit).map((a, i) => {
          const isOpen = open === a.id;
          return (
            <li key={a.id} className={cn("border-b border-border/60", isOpen && "bg-surface-2/60")}>
              <button onClick={() => setOpen(isOpen ? null : a.id)} className="grid w-full grid-cols-[1.5rem_1fr_repeat(4,2.6rem)] items-center gap-x-1 px-2 py-1.5 text-left">
                <span className="font-mono text-[10px] text-muted-foreground">{i + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1">
                    <span className="truncate text-[12px] font-semibold">{a.name}</span>
                    <Trend t={a.trend} />
                    {a.injury && <span className="font-mono text-[9px] font-bold text-destructive">{a.injury.slice(0, 3).toUpperCase()}</span>}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-muted-foreground">{a.position} {a.nflTeam}{a.teamId ? ` · ${teamName.get(a.teamId)?.split(" ").slice(0, 2).join(" ") ?? ""}` : " · FA"}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1">
                    <span className="h-1 flex-1 overflow-hidden rounded-sm bg-muted"><span className="block h-full bg-primary" style={{ width: `${(a.value / max) * 100}%` }} /></span>
                    <span className="num font-mono text-[11px] font-bold">{a.value.toLocaleString()}</span>
                  </span>
                </span>
                <Num v={a.nowValue} on={sort === "now"} />
                <Num v={a.rosValue} on={sort === "ros"} />
                <Num v={a.playoffValue} on={sort === "po"} />
                <span className={cn("text-right font-mono text-[11px]", sort === "sos" && "font-bold text-primary", sosTone(a.sosRank))}>{a.sosRank ?? "—"}</span>
              </button>
              {isOpen && <Detail asset={a} onAdd={() => onAdd(a)} />}
            </li>
          );
        })}
      </ol>
      {rows.length > limit && (
        <button onClick={() => setLimit(limit + 40)} className="flex w-full items-center justify-center gap-1 py-2 font-mono text-[10px] uppercase text-primary">
          Show more <ChevronDown className="h-3 w-3" />
        </button>
      )}
      <p className="border-t border-border px-3 py-2 font-mono text-[9px] leading-relaxed text-muted-foreground">
        VAL blends model, market and production. NOW = this week · ROS = later weeks · PO = playoff weeks · SOS = remaining schedule rank at position (1 = easiest).
      </p>
    </section>
  );
}

function Detail({ asset: a, onAdd }: { asset: LabAsset; onAdd: () => void }) {
  return (
    <div className="space-y-3 px-3 pb-3 pt-1">
      <div className="grid grid-cols-4 gap-px overflow-hidden rounded-sm border border-border bg-border font-mono">
        <Cell k="RATE/WK" v={a.talent ?? a.weekly} />
        <Cell k="THIS WK" v={a.nowPoints ?? "—"} />
        <Cell k="PTS LEFT" v={a.expectedPoints || "—"} />
        <Cell k="PPG" v={a.ppg ?? "—"} />
        <Cell k="LAST YR" v={a.priorPpg ?? "—"} />
        <Cell k="LEEWAY" v={a.leeway !== undefined ? `${Math.round(a.leeway * 100)}%` : "—"} />
        <Cell k="FLR/CEIL" v={a.floor != null ? `${a.floor}/${a.ceiling}` : "—"} />
        <Cell k="ROLE" v={a.roleShare === null ? "—" : `${Math.round(a.roleShare * 100)}%`} />
      </div>

      {a.factors && a.factors.length > 0 && (
        <div>
          <p className="mb-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Value drivers</p>
          <div className="divide-y divide-border/60 rounded-sm border border-border">
            {a.factors.map((f) => (
              <div key={f.key} className="grid grid-cols-[5.5rem_3rem_1fr] items-center gap-2 px-2 py-1">
                <span className="text-[11px] font-semibold">{f.label}</span>
                <span className="relative h-2 rounded-sm bg-muted">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                  <span
                    className={cn("absolute inset-y-0", f.pct >= 0 ? "left-1/2 bg-success" : "right-1/2 bg-destructive")}
                    style={{ width: `${Math.min(50, Math.abs(f.pct) * 3)}%` }}
                  />
                </span>
                <span className="min-w-0 truncate font-mono text-[10px] text-muted-foreground">
                  <b className={cn(f.pct > 0 ? "text-success" : f.pct < 0 ? "text-destructive" : "text-foreground")}>{f.pct > 0 ? "+" : ""}{f.pct}%</b> {f.note}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {a.slate && a.slate.length > 0 && (
        <div>
          <p className="mb-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Schedule · projected pts</p>
          <div className="flex gap-px overflow-x-auto rounded-sm border border-border bg-border">
            {a.slate.map((s) => (
              <div key={s.week} className={cn("min-w-[2.6rem] flex-1 bg-surface-1 px-1 py-1 text-center font-mono", s.playoff && "bg-primary/10")}>
                <p className={cn("text-[8px]", s.playoff ? "font-bold text-primary" : "text-muted-foreground")}>{s.playoff ? "PO" : "W"}{s.week}</p>
                <p className={cn("text-[10px] font-bold", s.opp === "BYE" ? "text-muted-foreground" : sosTone(s.rank))}>{s.opp ?? "—"}</p>
                <p className="text-[9px] text-muted-foreground">{s.rank ? `#${s.rank}` : ""}</p>
                <p className="num text-[10px]">{a.byWeek[s.week] ?? "—"}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <button onClick={onAdd} className="flex w-full items-center justify-center gap-1 rounded-sm border border-primary/50 bg-primary/10 py-1.5 font-mono text-[11px] font-bold uppercase text-primary">
        <Plus className="h-3 w-3" /> Add to trade
      </button>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn("shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold", on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>
      {children}
    </button>
  );
}

function Num({ v, on }: { v: number | undefined; on: boolean }) {
  return <span className={cn("num text-right font-mono text-[11px]", on ? "font-bold text-primary" : "text-foreground/80")}>{v === undefined ? "—" : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}</span>;
}

function Cell({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="bg-surface-1 px-1.5 py-1">
      <p className="text-[8px] uppercase text-muted-foreground">{k}</p>
      <p className="num text-[12px] font-bold">{v}</p>
    </div>
  );
}

function Trend({ t }: { t: LabAsset["trend"] }) {
  if (t === "up") return <ArrowUp className="h-3 w-3 shrink-0 text-success" />;
  if (t === "down") return <ArrowDown className="h-3 w-3 shrink-0 text-destructive" />;
  return <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground/60" />;
}

function sosTone(rank: number | null | undefined) {
  if (!rank) return "text-muted-foreground";
  if (rank <= 8) return "text-success";
  if (rank >= 25) return "text-destructive";
  return "text-foreground";
}
