/**
 * Rebuild — player card: bio, overall, potential, attributes and season stats.
 * Your own players show their true potential grade; other teams' young players
 * show the range your scouts can see.
 */
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { placeInDepth } from "@/lib/rebuild/depth";
import { ATTR_LABEL, DEV_LABEL, OVR_WEIGHTS, POS_ATTRS, POS_LABEL, ovrTier, potGrade } from "@/lib/rebuild/positions";
import { hashId } from "@/lib/rebuild/ratings";
import { depthOf, type RebuildSave } from "@/lib/rebuild/season";
import type { AttrKey, Player, StatLine } from "@/lib/rebuild/types";
import { Face, Ovr, Panel, TeamMark } from "./kit";

const GRADES = ["F", "D", "C", "C+", "B", "B+", "A", "A+"];

/** What the user is shown for potential: exact for your team and veterans, a two-grade range for other teams' young players. */
export function potentialShown(save: RebuildSave, p: Player): string {
  const g = potGrade(p.pot);
  if (p.t === save.team || p.age > 25 || save.settings.sandbox) return g;
  const i = GRADES.indexOf(g);
  const below = hashId(`${save.seed}:${p.id}`) % 2 === 0;
  const lo = GRADES[Math.max(0, below ? i - 1 : i)] ?? g;
  const hi = GRADES[Math.min(GRADES.length - 1, below ? i : i + 1)] ?? g;
  return lo === hi ? g : `${lo}–${hi}`;
}

const height = (inches: number) => (inches ? `${Math.floor(inches / 12)}'${inches % 12}"` : "—");

export function PlayerSheet({ save, id, onClose, update }: { save: RebuildSave; id: string | undefined; onClose: () => void; update: (fn: (s: RebuildSave) => void) => void }) {
  if (!id) return null;
  const p = save.players.find((x) => x.id === id);
  if (!p) return null;
  const team = save.teams[p.t];
  const mine = p.t === save.team;
  const depth = mine ? depthOf(save, save.team) : null;
  const spot = depth ? (depth[p.p] ?? []).indexOf(p.id) : -1;
  const stats = save.stats[p.id] ?? {};
  const keys = [...POS_ATTRS[p.p]].sort((a, b) => (OVR_WEIGHTS[p.p][b] ?? 0) - (OVR_WEIGHTS[p.p][a] ?? 0));
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="relative p-4" style={{ background: `linear-gradient(160deg, ${team?.c ?? "#333333"}, transparent 75%)` }}>
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-background/70 p-1.5">
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-end gap-3">
            <Face p={p} team={team} size={88} />
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <TeamMark team={team} size={20} />
                <span>{team?.nick ?? "Free agent"}</span>
                {p.j && <span className="text-muted-foreground">#{p.j}</span>}
              </div>
              <div className="mt-1 font-display text-2xl leading-tight">{p.n}</div>
              <div className="text-sm text-muted-foreground">
                {POS_LABEL[p.p]} · {p.arch}
              </div>
            </div>
          </div>
        </div>
        <div className="space-y-3 px-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            <Stat label="Overall">
              <Ovr v={p.ovr} />
            </Stat>
            <Stat label="Tier">
              <span className="text-sm font-semibold">{ovrTier(p.ovr)}</span>
            </Stat>
            <Stat label="Potential">
              <span className="font-display text-lg">{potentialShown(save, p)}</span>
            </Stat>
            <Stat label="Dev">
              <span className="text-sm font-semibold">{DEV_LABEL[p.dev]}</span>
            </Stat>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            <Bio label="Age" v={String(p.age)} />
            <Bio label="Height · weight" v={`${height(p.ht)} · ${p.wt || "—"}`} />
            <Bio label="Experience" v={p.exp ? `${p.exp} yr` : "Rookie"} />
            <Bio label="College" v={p.col || "—"} />
            <Bio label="Drafted" v={p.dp ? `${p.dy} · Rd ${p.dr} #${p.dp}` : "Undrafted"} />
            <Bio label="Status" v={p.st === "act" ? (spot >= 0 ? `Depth #${spot + 1}` : "Active") : p.st === "ps" ? "Practice squad" : "Injured reserve"} />
          </div>
          {mine && p.st === "act" && spot > 0 && (
            <button
              type="button"
              onClick={() =>
                update((s) => {
                  s.depth[s.team] = placeInDepth(depthOf(s, s.team), p.p, p.id, 0);
                })
              }
              className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
            >
              Make him the starter
            </button>
          )}
          <Panel title="Season stats">
            <StatSummary p={p} line={stats} />
          </Panel>
          <Panel title="Ratings">
            <div className="space-y-1.5">
              {keys.map((k) => (
                <AttrBar key={k} k={k} v={p.a[k] ?? 0} key2={(OVR_WEIGHTS[p.p][k] ?? 0) > 0} />
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Bold ratings count toward his overall at {p.p}.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl bg-surface p-2">
      <span className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Bio({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded-xl bg-surface p-2">
      <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold">{v}</div>
    </div>
  );
}

function AttrBar({ k, v, key2 }: { k: AttrKey; v: number; key2: boolean }) {
  const tone = v >= 90 ? "bg-primary" : v >= 80 ? "bg-success" : v >= 70 ? "bg-secondary-foreground/60" : "bg-muted-foreground/50";
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`w-32 shrink-0 truncate ${key2 ? "font-semibold" : "text-muted-foreground"}`}>{ATTR_LABEL[k]}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(4, Math.min(100, v))}%` }} />
      </div>
      <span className="w-7 text-right font-display tabular-nums">{v}</span>
    </div>
  );
}

function StatSummary({ p, line }: { p: Player; line: StatLine }) {
  const n = (k: keyof StatLine) => line[k] ?? 0;
  const cells: [string, string | number][] = [["Games", n("gp")]];
  if (p.p === "QB") {
    const att = n("pa");
    cells.push(["Comp", att ? `${n("pc")}/${att}` : "—"], ["Pass yds", n("py").toLocaleString()], ["Pass TD", n("ptd")], ["INT", n("int")], ["Rush yds", n("ry")]);
  } else if (p.p === "RB") {
    cells.push(["Carries", n("ra")], ["Rush yds", n("ry").toLocaleString()], ["YPC", n("ra") ? (n("ry") / n("ra")).toFixed(1) : "—"], ["Rush TD", n("rtd")], ["Rec", n("rc")], ["Rec yds", n("wy")]);
  } else if (p.p === "WR" || p.p === "TE") {
    cells.push(["Targets", n("tg")], ["Rec", n("rc")], ["Rec yds", n("wy").toLocaleString()], ["Rec TD", n("wtd")], ["Long", line.wl ?? "—"]);
  } else if (p.p === "K") {
    cells.push(["FG", `${n("fgm")}/${n("fga")}`], ["Long", line.fgl ?? "—"], ["XP", `${n("xpm")}/${n("xpa")}`]);
  } else if (p.p === "P") {
    cells.push(["Punts", n("pn")], ["Avg", n("pn") ? (n("pny") / n("pn")).toFixed(1) : "—"], ["Inside 20", n("pi20")]);
  } else if (p.p === "OT" || p.p === "IOL") {
    cells.push(["Starts", n("gp")]);
  } else {
    cells.push(["Tackles", n("tk")], ["TFL", n("tfl")], ["Sacks", n("sks")], ["INT", n("dint")], ["PD", n("pd")], ["FF", n("ff")]);
  }
  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {cells.map(([label, v]) => (
        <div key={label} className="rounded-lg bg-surface-2 p-1.5">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
          <div className="font-display text-base tabular-nums">{v}</div>
        </div>
      ))}
    </div>
  );
}
