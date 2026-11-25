/**
 * Rebuild — Draft tab. During the season and the early offseason: the scouting
 * board (ranges, combine numbers, your board, scouting points). On draft day:
 * the draft room. After it: your class and every team's grade.
 */
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Eye, FastForward, SkipForward, Star, Wand2 } from "lucide-react";
import { acceptDraftOffer, autoPickId, classGrades, declineDraftOffer, draftOver, makePick, onClock, simOne, simToUser, userOnClock } from "@/lib/rebuild/draft";
import { POSITIONS } from "@/lib/rebuild/positions";
import { guessOvr, knownFlags, moveOnBoard, ovrRange, potRangeText, scoutPosition, scoutProspect, SCOUT_ONE, SCOUT_POS, toggleStar } from "@/lib/rebuild/prospects";
import type { RebuildSave } from "@/lib/rebuild/season";
import { draftYear, pickLabel, picksOf, projectedSlot } from "@/lib/rebuild/trade";
import type { Player, Pos } from "@/lib/rebuild/types";
import { Panel, readableOn, Segmented, TeamMark } from "./kit";

type Update = (fn: (s: RebuildSave) => void) => void;
type Work = (label: string, fn: (s: RebuildSave) => void) => void;

export function DraftTab({ save, update, work, busy, openPlayer }: { save: RebuildSave; update: Update; work: Work; busy: string | null; openPlayer: (id: string) => void }) {
  const stage = save.off?.stage;
  if (stage === "draft" && save.draft && !draftOver(save)) return <DraftRoom save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} />;
  if (save.draft && (stage === "draft" || stage === "udfa" || stage === "cutdown")) return <DraftResults save={save} openPlayer={openPlayer} />;
  return <ScoutingBoard save={save} update={update} openPlayer={openPlayer} />;
}

// ---------------------------------------------------------------- prospect row

export function ProspectRow({ p, save, onOpen, right, rank }: { p: Player; save: RebuildSave; onOpen: () => void; right?: ReactNode; rank?: number }) {
  const r = ovrRange(p);
  const f = knownFlags(p);
  const starred = save.scout.star.includes(p.id);
  return (
    <div className="flex items-center gap-2 py-2">
      <span className="w-7 text-center text-xs font-semibold tabular-nums text-muted-foreground">{rank ?? p.pr?.rk}</span>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="flex h-7 min-w-12 items-center justify-center rounded-md bg-surface-2 px-1 text-xs font-semibold tabular-nums">
          {r.lo}–{r.hi}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 truncate text-sm font-semibold">
            {starred && <Star className="h-3 w-3 shrink-0 fill-primary text-primary" />}
            <span className="truncate">{p.n}</span>
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {p.p} · {p.col} · pot {potRangeText(p)}
            {p.pr?.comb ? ` · ${p.pr.comb.f.toFixed(2)}s` : ""}
            {f.ww ? " · workout warrior" : ""}
            {f.med ? " · medical flag" : ""}
            {f.red ? " · bust risk" : ""}
          </div>
        </div>
      </button>
      {right}
    </div>
  );
}

// ---------------------------------------------------------------- scouting board

function ScoutingBoard({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [view, setView] = useState<"board" | "mine">("board");
  const [pos, setPos] = useState<Pos | "all">("all");
  const y = save.prospects[0]?.pr?.y ?? draftYear(save);
  const list = useMemo(() => [...save.prospects].filter((p) => pos === "all" || p.p === pos).sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)), [save.prospects, pos, save.updated]);
  const mine = save.scout.star.map((id) => save.prospects.find((p) => p.id === id)).filter((p): p is Player => !!p);
  const myPicks = picksOf(save, save.team).filter((p) => p.s === y);
  return (
    <div className="space-y-3">
      <Panel title={`${y} draft class`} action={<span className="text-xs font-semibold">{save.scout.pts} scouting points</span>}>
        <p className="text-xs text-muted-foreground">
          You see each prospect as a range. Scouting narrows it ({SCOUT_ONE} points a player, {SCOUT_POS} for a whole position) and uncovers workout warriors, medical flags and bust risks. Your staff earns points every week of the season. Star players to build your own board.
        </p>
        {myPicks.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {myPicks.map((pk) => (
              <span key={`${pk.r}-${pk.o}`} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold">
                {pickLabel(save, pk)}
                {pk.r === 1 ? ` · ~#${projectedSlot(save, pk.o)}` : ""}
              </span>
            ))}
          </div>
        )}
      </Panel>
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { v: "board", label: "Big board" },
          { v: "mine", label: `My board ${mine.length}` },
        ]}
      />
      {view === "board" && (
        <>
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" data-no-pull>
            {(["all", ...POSITIONS] as (Pos | "all")[]).map((k) => (
              <button key={k} type="button" onClick={() => setPos(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${pos === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
                {k === "all" ? "All" : k}
              </button>
            ))}
          </div>
          {pos !== "all" && (
            <button
              type="button"
              onClick={() =>
                update((s) => {
                  const r = scoutPosition(s, pos);
                  if (r.ok) toast.success(`Scouted every ${pos}.`);
                  else toast.error(r.why);
                })
              }
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-semibold"
            >
              <Eye className="h-4 w-4" /> Scout all {pos}s ({SCOUT_POS} points)
            </button>
          )}
          <div className="overflow-hidden rounded-2xl border border-border px-3">
            <div className="divide-y divide-border/60">
              {list.slice(0, 120).map((p) => (
                <ProspectRow
                  key={p.id}
                  p={p}
                  save={save}
                  onOpen={() => openPlayer(p.id)}
                  right={
                    <div className="flex gap-1">
                      <button type="button" onClick={() => update((s) => toggleStar(s, p.id))} aria-label="Star" className="flex h-8 w-8 items-center justify-center rounded-lg border border-border">
                        <Star className={`h-4 w-4 ${save.scout.star.includes(p.id) ? "fill-primary text-primary" : "text-muted-foreground"}`} />
                      </button>
                      <button
                        type="button"
                        disabled={(p.pr?.kn ?? 0) >= 100}
                        onClick={() =>
                          update((s) => {
                            const r = scoutProspect(s, p.id);
                            if (!r.ok) toast.error(r.why);
                          })
                        }
                        aria-label="Scout"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border disabled:opacity-30"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </div>
                  }
                />
              ))}
            </div>
          </div>
        </>
      )}
      {view === "mine" && (
        <div className="overflow-hidden rounded-2xl border border-border px-3">
          <div className="divide-y divide-border/60">
            {mine.map((p, i) => (
              <ProspectRow
                key={p.id}
                p={p}
                save={save}
                rank={i + 1}
                onOpen={() => openPlayer(p.id)}
                right={
                  <div className="flex gap-1">
                    <button type="button" onClick={() => update((s) => moveOnBoard(s, p.id, -1))} aria-label="Up" className="flex h-8 w-8 items-center justify-center rounded-lg border border-border">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => update((s) => moveOnBoard(s, p.id, 1))} aria-label="Down" className="flex h-8 w-8 items-center justify-center rounded-lg border border-border">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                }
              />
            ))}
            {mine.length === 0 && <p className="py-4 text-sm text-muted-foreground">Star prospects on the big board to build your own. On draft day, auto-picks take the top of your board first.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- draft room

function DraftRoom({ save, update, work, busy, openPlayer }: { save: RebuildSave; update: Update; work: Work; busy: string | null; openPlayer: (id: string) => void }) {
  const d = save.draft;
  const slot = onClock(d);
  const [pos, setPos] = useState<Pos | "all">("all");
  if (!d || !slot) return null;
  const mineOn = userOnClock(save);
  const team = save.teams[slot.own];
  const starred = new Set(save.scout.star);
  const avail = [...save.prospects]
    .filter((p) => pos === "all" || p.p === pos)
    .sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)) || (starred.has(a.id) ? save.scout.star.indexOf(a.id) - save.scout.star.indexOf(b.id) : (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)));
  const recent = d.slots.filter((s) => s.id).slice(-8).reverse();
  const myLeft = d.slots.filter((s) => s.own === save.team && !s.id);
  const pick = (id: string) =>
    update((s) => {
      const r = makePick(s, id);
      if (!r.ok) toast.error(r.why);
    });
  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-2xl border border-border" style={{ background: `linear-gradient(135deg, ${team?.c ?? "#222222"}, ${team?.c2 ?? "#111111"})` }}>
        <div className="flex items-center gap-3 p-4" style={{ color: readableOn(team?.c ?? "#222222") }}>
          <TeamMark team={team} size={46} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase opacity-80">
              Round {slot.r} · Pick {slot.n}
            </div>
            <div className="truncate font-display text-xl">{mineOn ? "You're on the clock" : `${team?.nick} are on the clock`}</div>
            <div className="text-xs opacity-80">{myLeft.length} picks left for you · next {myLeft[0] ? `No. ${myLeft[0].n}` : "none"}</div>
          </div>
        </div>
      </section>

      {d.offer && mineOn && (
        <Panel title="Trade offer">
          <p className="text-sm">
            The <span className="font-semibold">{save.teams[d.offer.t]?.n}</span> want to move up. They offer {d.offer.give.map((g) => `their Rd ${g.r} (No. ${d.slots.find((x) => x.r === g.r && x.o === g.o)?.n ?? "?"})`).join(" + ")} for pick {slot.n}.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                update((s) => {
                  if (acceptDraftOffer(s)) toast.success("Traded down.");
                })
              }
              className="h-10 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
            >
              Accept
            </button>
            <button type="button" onClick={() => update((s) => declineDraftOffer(s))} className="h-10 rounded-xl border border-border text-sm font-semibold">
              No thanks
            </button>
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-3 gap-2">
        {mineOn ? (
          <button
            type="button"
            onClick={() => {
              const id = autoPickId(save);
              if (id) pick(id);
            }}
            className="col-span-3 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
          >
            <Wand2 className="h-4 w-4" /> Pick the top of my board
          </button>
        ) : (
          <>
            <button type="button" disabled={!!busy} onClick={() => work("pick", (s) => simOne(s))} className="flex h-11 items-center justify-center gap-1 rounded-xl border border-border text-sm font-semibold disabled:opacity-40">
              <SkipForward className="h-4 w-4" /> Next pick
            </button>
            <button type="button" disabled={!!busy} onClick={() => work("tomine", (s) => simToUser(s))} className="col-span-2 flex h-11 items-center justify-center gap-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40">
              <FastForward className="h-4 w-4" /> {busy === "tomine" ? "Picking…" : myLeft.length ? "Sim to my pick" : "Finish the draft"}
            </button>
          </>
        )}
      </div>

      {recent.length > 0 && (
        <Panel title="Latest picks">
          <div className="space-y-1.5 text-sm">
            {recent.map((s) => {
              const p = save.players.find((x) => x.id === s.id);
              return (
                <button key={s.n} type="button" onClick={() => p && openPlayer(p.id)} className="flex w-full items-start gap-2 text-left">
                  <span className="w-8 shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{s.n}</span>
                  <TeamMark team={save.teams[s.own]} size={20} />
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{p?.n}</span> <span className="text-muted-foreground">· {p?.p}, {p?.col}</span>
                    <span className="block text-xs text-muted-foreground">{s.note}</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-surface-2 px-1.5 text-xs font-semibold">{s.g}</span>
                </button>
              );
            })}
          </div>
        </Panel>
      )}

      <Panel title="Best available" action={<span className="text-xs text-muted-foreground">Your board first</span>}>
        <div className="-mx-3 mb-1 flex gap-1.5 overflow-x-auto px-3 pb-1" data-no-pull>
          {(["all", ...POSITIONS] as (Pos | "all")[]).map((k) => (
            <button key={k} type="button" onClick={() => setPos(k)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${pos === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
              {k === "all" ? "All" : k}
            </button>
          ))}
        </div>
        <div className="-mx-3 divide-y divide-border/60 px-3">
          {avail.slice(0, 50).map((p) => (
            <ProspectRow
              key={p.id}
              p={p}
              save={save}
              onOpen={() => openPlayer(p.id)}
              right={
                mineOn ? (
                  <button type="button" onClick={() => pick(p.id)} className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                    Draft
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground">~{guessOvr(p)}</span>
                )
              }
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- results

function DraftResults({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const d = save.draft;
  if (!d) return null;
  const mine = d.slots.filter((s) => s.own === save.team && s.id);
  const grades = classGrades(save);
  const my = grades.find((g) => g.t === save.team);
  return (
    <div className="space-y-3">
      <Panel title={`Your ${d.y} draft class`} action={<span className="font-display text-xl">{my?.grade ?? "—"}</span>}>
        <div className="space-y-2">
          {mine.map((s) => {
            const p = save.players.find((x) => x.id === s.id);
            if (!p) return null;
            return (
              <button key={s.n} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-start gap-2 rounded-xl bg-surface-2 p-2.5 text-left">
                <span className="w-12 shrink-0 text-xs font-semibold text-muted-foreground">
                  Rd {s.r}
                  <br />
                  No. {s.n}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">{p.n}</span> <span className="text-muted-foreground">· {p.p}, {p.col}</span>
                  <span className="block text-xs text-muted-foreground">{s.note}</span>
                </span>
                <span className="shrink-0 rounded-md bg-background px-1.5 text-xs font-semibold">{s.g}</span>
              </button>
            );
          })}
          {mine.length === 0 && <p className="text-sm text-muted-foreground">You didn't make a pick this year.</p>}
        </div>
      </Panel>
      <Panel title="Every team's class">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {grades.map((g) => (
            <div key={g.t} className="flex items-center gap-2">
              <TeamMark team={save.teams[g.t]} size={20} />
              <span className="flex-1 truncate">{save.teams[g.t]?.nick}</span>
              <span className="font-semibold">{g.grade}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
