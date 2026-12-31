/**
 * Rebuild NBA — the Team tab: the rotation (who starts, who plays how much and when), the
 * roster, team stats and the staff. Rotation edits go through lib/rebuild/nba/lineup.ts.
 */
import { useState } from "react";
import { ArrowDown, ArrowUp, Minus, Plus, RefreshCw } from "lucide-react";
import { Sheet, Toggle } from "../kit";
import { Empty, Flag, Ghost, Plate } from "../ui";
import { Hard } from "../hard";
import { Court, COURT_SPOTS, MinutesBar, NbFace, NbLink, NbPaper, NbRow, NbSection, NbTabs, lastName, ps } from "./nba-ui";
import { StaffView } from "./nba-staff";
import type { NbaUpdate } from "./use-nba-save";
import { TWO_WAY_GAMES } from "@/lib/rebuild/nba/cba";
import { balanceMinutes, handBack, moveInOrder, rotationView, setMinutes, swapStarter, takeOver } from "@/lib/rebuild/nba/lineup";
import { isHurt, lastYear, per, pct, rosterOf, salaryIn, type NbaSave } from "@/lib/rebuild/nba/save";
import { money, type NPlayer } from "@/lib/rebuild/nba/types";
import { narrowTable } from "./narrow-tables";

export type TeamView = "rotation" | "roster" | "stats" | "staff";
export const TEAM_VIEWS: TeamView[] = ["rotation", "roster", "stats", "staff"];

export function hurtText(p: NPlayer): string {
  const d = p.inj?.d ?? 0;
  if (!d) return "";
  return `${p.inj!.t} · ${d >= 999 ? "out for the season" : d <= 2 ? "day to day" : d <= 6 ? `about ${d} days` : d <= 10 ? "about a week" : d <= 45 ? `about ${Math.round(d / 7)} weeks` : d <= 44 ? "" : Math.round(d / 30) <= 1 ? "about a month" : `about ${Math.round(d / 30)} months`}`;
}

export function dealText(p: NPlayer, season: number): string {
  if (!p.c) return "No contract";
  if (p.c.k === "tw") return `Two-way · ${p.twg ?? 0} of ${TWO_WAY_GAMES} games`;
  if (p.c.k === "d10") return "10-day deal";
  const last = lastYear(p);
  const left = last - season + 1;
  return `${money(salaryIn(p, season))} · ${left <= 1 ? "final year" : `${left} years`}${p.c.opt && left >= 1 ? ` (${p.c.opt === "P" ? "player" : "team"} option)` : ""}`;
}

export function TeamTab({ save, view, setView, update, openPlayer }: { save: NbaSave; view: TeamView; setView: (v: TeamView) => void; update: NbaUpdate; openPlayer: (id: string) => void }) {
  return (
    <div>
      <NbTabs
        value={view}
        onChange={setView}
        options={[
          { v: "rotation", label: "Rotation" },
          { v: "roster", label: "Roster" },
          { v: "stats", label: "Stats" },
          { v: "staff", label: "Staff" },
        ]}
      />
      <div className="pt-4">
        {view === "rotation" && <RotationView save={save} update={update} openPlayer={openPlayer} />}
        {view === "roster" && <RosterView save={save} openPlayer={openPlayer} />}
        {view === "stats" && <StatsView save={save} openPlayer={openPlayer} />}
        {view === "staff" && <StaffView save={save} update={update} />}
      </div>
    </div>
  );
}

function RotationView({ save, update, openPlayer }: { save: NbaSave; update: NbaUpdate; openPlayer: (id: string) => void }) {
  const rv = rotationView(save);
  const team = save.teams[save.team]!;
  const fo = save.fo[save.team]!;
  const [pick, setPick] = useState<string | null>(null);
  const starters = rv.order.slice(0, 5);
  const bench = rv.order.slice(5);
  const playing = bench.filter((p) => (rv.min[p.id] ?? 0) > 0);
  const sitting = bench.filter((p) => !(rv.min[p.id] ?? 0));
  const hurt = rosterOf(save, save.team).filter(isHurt);
  const total = Math.round(rv.total);
  const picked = pick ? rv.order.find((p) => p.id === pick) : undefined;
  return (
    <div>
      <NbPaper>
        <Toggle
          on={rv.auto}
          onChange={(v) => update((s) => void (v ? handBack(s) : takeOver(s)), "desk")}
          label="Coach sets the rotation"
          note={rv.auto ? "He picks the starters and minutes each night and rests veterans on back-to-backs." : "You set it. It's used every game until you change it."}
        />
      </NbPaper>
      <NbSection title="Starting five" open>
        <div className="relative">
          <Court />
          <div className="absolute inset-0">
            {starters.map((p, i) => {
              const [x, y] = COURT_SPOTS[i]!;
              return (
                <button key={p.id} type="button" onClick={() => (rv.auto ? openPlayer(p.id) : setPick(p.id))} className="absolute flex w-[4.6rem] -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${((x + 10) / 520) * 100}%`, top: `${((y + 10) / 490) * 100}%` }}>
                  <span className="relative">
                    <NbFace p={p} team={team} size={46} className="ring-2 ring-[var(--tm-ink)]" />
                    <span className="absolute -bottom-1 -right-2">
                      <Plate v={p.ovr} size="sm" />
                    </span>
                  </span>
                  <span className="mt-1 max-w-full truncate rounded bg-background/85 px-1 text-[11px] font-semibold leading-tight">{lastName(p.n)}</span>
                  <span className="text-[10px] leading-none text-muted-foreground">
                    {p.p} · {Math.round(rv.min[p.id] ?? 0)} min
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </NbSection>

      <NbSection
        title="Minutes"
        action={
          !rv.auto ? (
            <span className={`nb-num text-lg ${total === 240 ? "text-success" : "text-destructive"}`}>{total} / 240</span>
          ) : (
            <span className="text-[11px] text-muted-foreground">48-minute game, by quarter</span>
          )
        }
      >
        {!rv.auto && total !== 240 && (
          <div className="mb-2 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="flex-1">Five players for 48 minutes is 240. {total < 240 ? "The coach fills the gap from the bench." : "The coach trims everyone to fit."}</span>
            <Ghost icon={RefreshCw} onClick={() => update((s) => balanceMinutes(s), "desk")} className="!min-h-8 shrink-0">
              Balance
            </Ghost>
          </div>
        )}
        <ul className="nb-list">
          {[...starters, ...playing].map((p, i) => (
            <li key={p.id} className="py-2">
              <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => (rv.auto ? openPlayer(p.id) : setPick(p.id))}>
                <span className="nb-pos" data-tone={i < 5 ? "team" : undefined}>
                  {p.p}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.n}</span>
                <span className="nb-num w-8 text-right text-xl">{Math.round(rv.min[p.id] ?? 0)}</span>
                <Plate v={p.ovr} size="sm" />
              </button>
              <div className="mt-1.5 pl-[2.6rem]">
                <MinutesBar on={rv.on[p.id] ?? []} />
              </div>
            </li>
          ))}
        </ul>
        {sitting.length > 0 && (
          <>
            <div className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Dressed, not in the rotation</div>
            <ul className="nb-list">
              {sitting.map((p) => (
                <li key={p.id}>
                  <NbRow p={p} team={team} size={30} sub={p.r === "tw" ? `Two-way · ${p.twg ?? 0} of ${TWO_WAY_GAMES} games` : `${p.age} years old`} onClick={() => (rv.auto ? openPlayer(p.id) : setPick(p.id))} />
                </li>
              ))}
            </ul>
          </>
        )}
        {hurt.length > 0 && (
          <>
            <div className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-destructive">Out</div>
            <ul className="nb-list">
              {hurt.map((p) => (
                <li key={p.id}>
                  <NbRow p={p} team={team} size={30} tone="hurt" sub={hurtText(p)} onClick={() => openPlayer(p.id)} dim />
                </li>
              ))}
            </ul>
          </>
        )}
      </NbSection>

      <NbSection title="How you play">
        <Dial label="Tempo" lo="Walk it up" hi="Run" ends={["Slow", "Fast"]} v={fo.pace} onChange={(v) => update((s) => void (s.fo[s.team]!.pace = v), "desk")} />
        <Dial label="Threes" lo="Work inside" hi="Let it fly" ends={["Inside", "Outside"]} v={fo.three} onChange={(v) => update((s) => void (s.fo[s.team]!.three = v), "desk")} />
        <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Faster means more possessions and more turnovers for both teams. Hunting threes moves shots outside for everyone on the floor.</p>
      </NbSection>

      {picked && (
        <Sheet title={picked.n} onClose={() => setPick(null)}>
          <PlayerPlan save={save} p={picked} rv={rv} update={update} close={() => setPick(null)} openPlayer={openPlayer} />
        </Sheet>
      )}
    </div>
  );
}

function Dial({ label, lo, hi, ends, v, onChange }: { label: string; lo: string; hi: string; ends: [string, string]; v: number; onChange: (v: number) => void }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold">{label}</span>
        <span className="text-muted-foreground">{v === 0 ? "Balanced" : v < 0 ? lo : hi}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-5 gap-1">
        {[-2, -1, 0, 1, 2].map((x) => (
          <button key={x} type="button" aria-label={`${label} ${x}`} onClick={() => onChange(x)} className={`h-8 rounded text-[11px] font-semibold ${x === v ? `bg-foreground text-background${ps("nb-on")}` : "bg-surface-2 text-muted-foreground"}`}>
            {x === -2 ? ends[0] : x === 2 ? ends[1] : x === 0 ? "Even" : x < 0 ? "−" : "+"}
          </button>
        ))}
      </div>
    </div>
  );
}

function PlayerPlan({ save, p, rv, update, close, openPlayer }: { save: NbaSave; p: NPlayer; rv: ReturnType<typeof rotationView>; update: NbaUpdate; close: () => void; openPlayer: (id: string) => void }) {
  const idx = rv.order.findIndex((x) => x.id === p.id);
  const starter = idx >= 0 && idx < 5;
  const m = Math.round(rv.min[p.id] ?? 0);
  const starters = rv.order.slice(0, 5);
  const team = save.teams[save.team]!;
  return (
    <div>
      <div className="flex items-center gap-3">
        <NbFace p={p} team={team} size={48} />
        <div className="min-w-0 flex-1">
          <div className="text-sm text-muted-foreground">
            {p.p}
            {p.p2 ? ` / ${p.p2}` : ""} · {p.age} · {starter ? "Starter" : m > 0 ? "Off the bench" : "Not in the rotation"}
          </div>
          {p.want !== undefined && p.want > m + 5 && <div className="text-[11px] text-warning">He expects about {p.want} minutes a night.</div>}
        </div>
        <Plate v={p.ovr} size="lg" />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" aria-label="Fewer minutes" className="rb-ghost !min-h-11 w-14" onClick={() => update((s) => setMinutes(s, p.id, m - 2), "desk")}>
          <Minus className="h-4 w-4" />
        </button>
        <div className="text-center">
          <div className="nb-num text-5xl">{m}</div>
          <div className="text-[11px] text-muted-foreground">minutes a game</div>
        </div>
        <button type="button" aria-label="More minutes" className="rb-ghost !min-h-11 w-14" onClick={() => update((s) => setMinutes(s, p.id, m + 2), "desk")}>
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2">
        <MinutesBar on={rv.on[p.id] ?? []} />
      </div>
      {!starter && (
        <div className="mt-4">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Start him in place of</div>
          <div className="grid grid-cols-5 gap-1">
            {starters.map((s) => (
              <button
                key={s.id}
                type="button"
                className="rounded bg-surface-2 px-1 py-2 text-center"
                onClick={() => {
                  update((sv) => swapStarter(sv, p.id, s.id), "desk");
                  close();
                }}
              >
                <div className="text-[10px] text-muted-foreground">{s.p}</div>
                <div className="truncate text-[11px] font-semibold">{lastName(s.n)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
      {!starter && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Ghost icon={ArrowUp} onClick={() => update((s) => moveInOrder(s, p.id, -1), "desk")}>
            Earlier off the bench
          </Ghost>
          <Ghost icon={ArrowDown} onClick={() => update((s) => moveInOrder(s, p.id, 1), "desk")}>
            Later
          </Ghost>
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Ghost
          onClick={() => {
            update((s) => setMinutes(s, p.id, 0), "desk");
            close();
          }}
        >
          Sit him
        </Ghost>
        <Ghost
          onClick={() => {
            close();
            openPlayer(p.id);
          }}
        >
          Player page
        </Ghost>
      </div>
    </div>
  );
}

function RosterView({ save, openPlayer }: { save: NbaSave; openPlayer: (id: string) => void }) {
  const team = save.teams[save.team]!;
  const all = rosterOf(save, save.team).sort((a, b) => b.ovr - a.ovr);
  const std = all.filter((p) => p.r !== "tw");
  const tw = all.filter((p) => p.r === "tw");
  const flags = (p: NPlayer) => (
    <>
      {isHurt(p) && <Flag tone="bad">Out</Flag>}
      {p.r === "gl" && <Flag>G League</Flag>}
      {p.c && lastYear(p) === save.season && p.c.k !== "tw" && p.c.k !== "d10" && <Flag tone="gold">Deal up</Flag>}
      {p.exp === 0 && <Flag>Rookie</Flag>}
    </>
  );
  return (
    <div>
      <NbSection title={`Roster · ${std.length} of 15`}>
        <ul className="nb-list">
          {std.map((p) => (
            <li key={p.id}>
              <NbRow p={p} team={team} tone={isHurt(p) ? "hurt" : undefined} sub={`${p.age} · ${dealText(p, save.season)}`} tag={flags(p)} onClick={() => openPlayer(p.id)} />
            </li>
          ))}
        </ul>
      </NbSection>
      <NbSection title={<>{`Two-way players · ${tw.length} of 3`}<Hard w="nba.twoway" /></>}>
        {tw.length === 0 ? (
          <Empty title="No two-way players" hint="Three extra spots for young players who split time with your G League team. Sign them from the Office." />
        ) : (
          <ul className="nb-list">
            {tw.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} tone={isHurt(p) ? "hurt" : undefined} sub={`${p.age} · ${dealText(p, save.season)}`} tag={flags(p)} onClick={() => openPlayer(p.id)} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">Two-way players can dress for {TWO_WAY_GAMES} games, don't count against the cap, and can't play in the playoffs unless you give them a standard deal.</p>
      </NbSection>
    </div>
  );
}

type SortKey = "pts" | "reb" | "ast" | "min" | "fg" | "tp";
function StatsView({ save, openPlayer }: { save: NbaSave; openPlayer: (id: string) => void }) {
  const [sort, setSort] = useState<SortKey>("pts");
  const [post, setPost] = useState(false);
  const hasPost = rosterOf(save, save.team).some((p) => p.ps?.gp);
  const rows = rosterOf(save, save.team)
    .map((p) => ({ p, s: post ? p.ps : p.s }))
    .filter((r): r is { p: NPlayer; s: NonNullable<NPlayer["ps"]> } => !!r.s && r.s.gp > 0);
  const val = (s: NPlayer["s"], k: SortKey) => (k === "pts" ? s.pts / s.gp : k === "reb" ? (s.orb + s.drb) / s.gp : k === "ast" ? s.ast / s.gp : k === "min" ? s.min / s.gp : k === "fg" ? pct(s.fgm, s.fga) : pct(s.tpm, s.tpa));
  rows.sort((a, b) => val(b.s, sort) - val(a.s, sort));
  const head = (k: SortKey, label: string) => (
    <button type="button" onClick={() => setSort(k)} className={`w-10 shrink-0 text-right text-[10px] font-semibold uppercase tracking-wider ${sort === k ? "text-[var(--tm-ink)]" : "text-muted-foreground"}`}>
      {label}
    </button>
  );
  return (
    <NbSection title={post ? "Playoffs" : "This season"} action={hasPost ? <NbLink onClick={() => setPost((v) => !v)}>{post ? "Regular season" : "Playoffs"}</NbLink> : undefined}>
      {rows.length === 0 ? (
        <Empty title="No games yet" />
      ) : (
        <div className={narrowTable("stats")}>
          <div className="flex items-center gap-1 pb-1">
            <span className="min-w-0 flex-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Per game</span>
            {head("min", "Min")}
            {head("pts", "Pts")}
            {head("reb", "Reb")}
            {head("ast", "Ast")}
            {head("fg", "FG%")}
            {head("tp", "3P%")}
          </div>
          <ul className="nb-list">
            {rows.map(({ p, s }) => (
              <li key={p.id}>
                <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-1 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{lastName(p.n)}</span>
                    <span className="block text-[10px] text-muted-foreground">
                      {p.p} · {s.gp} games
                    </span>
                  </span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{per(s.min, s.gp).toFixed(1)}</span>
                  <span className="nb-num w-10 shrink-0 text-right text-lg">{per(s.pts, s.gp).toFixed(1)}</span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums">{per(s.orb + s.drb, s.gp).toFixed(1)}</span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums">{per(s.ast, s.gp).toFixed(1)}</span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{s.fga ? (pct(s.fgm, s.fga) * 100).toFixed(0) : "–"}</span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{s.tpa ? (pct(s.tpm, s.tpa) * 100).toFixed(0) : "–"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </NbSection>
  );
}
