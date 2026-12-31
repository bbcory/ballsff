/**
 * Rebuild — Draft. During the season and the early offseason: the scouting board (ranges, combine
 * numbers, your own board, scouting points) with your picks and needs on top. On draft day: the
 * draft room, which shows how long until you pick again, who won't last until then and the best
 * player left at each of your needs. After it: your class and every team's grade.
 * A prospect's true ratings are never shown: only the range your scouts see.
 */
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Eye, FastForward, SkipForward, Star, Wand2 } from "lucide-react";
import { acceptDraftOffer, autoPickId, classGrades, declineDraftOffer, draftOver, makePick, onClock, simOne, simToUser, userOnClock } from "@/lib/rebuild/draft";
import { draftBrief, leagueRooms, NEED_LABEL, ordinal, teamNeeds, type Room } from "@/lib/rebuild/insight";
import { POSITIONS } from "@/lib/rebuild/positions";
import { knownFlags, moveOnBoard, ovrRange, potRangeText, scoutPosition, scoutProspect, SCOUT_ONE, SCOUT_POS, toggleStar } from "@/lib/rebuild/prospects";
import type { RebuildSave } from "@/lib/rebuild/season";
import { draftYear, picksOf, pickValue, projectedSlot } from "@/lib/rebuild/trade";
import type { Player, Pos } from "@/lib/rebuild/types";
import "./app/poster-league.css";
import { Chips, Face, faceSrc, Segmented, TeamMark } from "./kit";
import { pickCard } from "./pick-card";
import { aboutFootball } from "@/lib/rebuild/about-him";
import { DraftClass } from "./draft-class";
import { pickWord, tradeAsk } from "@/lib/rebuild/trade-ask";
import { sure } from "./sure";
import { fitNumbers } from "@/lib/rebuild/nums";
import { celebrate, Cta, Flag, Ghost, Section, StatStrip, teamVars } from "./ui";
import { stampOf } from "./use-save";
import { arcadeOn } from "@/lib/rebuild/arcade";

type Update = (fn: (s: RebuildSave) => void) => void;
type Work = (label: string, fn: (s: RebuildSave) => void) => void;

export function DraftTab({ save, update, work, busy, openPlayer }: { save: RebuildSave; update: Update; work: Work; busy: string | null; openPlayer: (id: string) => void }) {
  const stage = save.off?.stage;
  if (stage === "draft" && save.draft && !draftOver(save)) return <DraftRoom save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} />;
  if (save.draft && (stage === "draft" || stage === "udfa" || stage === "cutdown")) return <DraftResults save={save} openPlayer={openPlayer} />;
  return <ScoutingBoard save={save} update={update} openPlayer={openPlayer} />;
}

const needFlag = (n: Room) => `${n.pos} · ${n.need === "set" ? ordinal(n.rank) : NEED_LABEL[n.need].toLowerCase()}`;

// ---------------------------------------------------------------- prospect row

/**
 * A prospect on a board: board rank, position, name, what's known, and the rating RANGE your scouts
 * see (the bar under it fills as he's scouted). `need` marks a position you're short at.
 */
export function ProspectRow({ p, save, onOpen, right, rank, need, flag }: { p: Player; save: RebuildSave; onOpen: () => void; right?: ReactNode; rank?: number; need?: boolean; flag?: ReactNode }) {
  const r = ovrRange(p);
  const f = knownFlags(p);
  const starred = save.scout.star.includes(p.id);
  const kn = p.pr?.kn ?? 0;
  return (
    <div className="flex items-center gap-2 py-2">
      <span className="rb-num w-7 shrink-0 text-center text-lg text-muted-foreground">{rank ?? p.pr?.rk}</span>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left active:opacity-70">
        <span className="rb-pos" data-tone={need ? "gold" : undefined}>
          {p.p}
        </span>
        <span className="min-w-0 flex-1">
          <span className="fr-line flex min-w-0 items-center gap-1 overflow-hidden">
            {starred && <Star className="h-3 w-3 shrink-0 fill-primary text-primary" aria-label="On your board" />}
            <span className="fr-name min-w-0 truncate text-sm font-semibold">{p.n}</span>
            {flag}
          </span>
          <span className="ps-wrap block truncate text-xs text-muted-foreground">
            {p.col} · potential <span className="ps-whole">{potRangeText(p)}</span>
            {p.pr?.comb ? ` · ${p.pr.comb.f.toFixed(2)} forty` : ""}
          </span>
          {(f.ww || f.med || f.red) && (
            <span className="mt-0.5 flex flex-wrap gap-1">
              {f.ww && <Flag tone="gold">Workout warrior</Flag>}
              {f.med && <Flag tone="bad">Medical</Flag>}
              {f.red && <Flag tone="bad">Bust risk</Flag>}
            </span>
          )}
        </span>
        <span className="w-[3.3rem] shrink-0 text-center">
          <span className="rb-num block text-lg">
            {r.lo}–{r.hi}
          </span>
          <span className="ps-bar mt-0.5 block h-[3px] bg-surface-2" title={`Scouted ${kn}%`}>
            <i className="block h-full bg-primary" style={{ width: `${kn}%` }} />
          </span>
        </span>
      </button>
      {right}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="flex h-10 w-9 shrink-0 items-center justify-center border border-border disabled:opacity-30">
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- scouting board

function ScoutingBoard({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [view, setView] = useState<"board" | "mine">("board");
  const [pos, setPos] = useState<Pos | "all" | "need">("all");
  const y = save.prospects[0]?.pr?.y ?? draftYear(save);
  const rooms = useMemo(() => leagueRooms(save)[save.team], [save, stampOf(save)]);
  const needs = rooms ? teamNeeds(rooms, 4) : [];
  const needPos = needs.map((n) => n.pos);
  const list = useMemo(() => [...save.prospects].filter((p) => pos === "all" || (pos === "need" ? needPos.includes(p.p) : p.p === pos)).sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)), [save.prospects, pos, save.updated]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = save.scout.star.map((id) => save.prospects.find((p) => p.id === id)).filter((p): p is Player => !!p);
  const myPicks = picksOf(save, save.team).filter((p) => p.s === y);
  const topValue = Math.max(1, ...myPicks.map((pk) => pickValue(save, pk)));
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground">{y} draft class</div>
      <StatStrip
        className="mt-1"
        cells={[
          { label: "Scouting points", value: save.scout.pts, tone: save.scout.pts >= SCOUT_ONE ? "gold" : undefined, sub: `${SCOUT_ONE} a player · ${SCOUT_POS} a position` },
          { label: "Your picks", value: myPicks.length, sub: myPicks.some((p) => p.r === 1) ? "With a first" : "No first-rounder" },
          { label: "On your board", value: mine.length, sub: `Of ${save.prospects.length}` },
        ]}
      />
      {myPicks.length > 0 && (
        <div className="-mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]" data-no-pull data-no-swipe-back>
          {myPicks.map((pk) => {
            const v = pickValue(save, pk);
            return (
              <div key={`${pk.r}-${pk.o}`} className="ps-ticket w-[4.6rem] shrink-0 border-t-[3px] bg-surface px-2 py-1.5" data-first={pk.r === 1 ? "1" : undefined} style={{ borderColor: pk.r === 1 ? "var(--primary)" : "var(--tm-ink)" }}>
                <div className="rb-num text-xl">Rd {pk.r}</div>
                <div className="ps-wrap truncate text-[10px] text-muted-foreground">{pk.r === 1 ? `About #${projectedSlot(save, pk.o)}` : pk.o !== save.team ? `From ${save.teams[pk.o]?.ab}` : "Your own"}</div>
                {/* Trade-chart value against your best pick. */}
                <div className="ps-bar mt-1 h-[3px] bg-surface-2">
                  <i className="block h-full bg-foreground/70" style={{ width: `${Math.max(4, (v / topValue) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
      {needs.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">You're short at</span>
          {needs.map((n) => (
            <button key={n.pos} type="button" onClick={() => setPos(n.pos)}>
              <Flag tone={n.need === "hole" ? "bad" : "gold"}>{needFlag(n)}</Flag>
            </button>
          ))}
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        You see each prospect as a range that always contains his true rating. Scouting narrows it and uncovers workout warriors, medical flags and bust risks. Your staff earns points every week of the season.
      </p>

      <Segmented
        className="mt-3"
        value={view}
        onChange={setView}
        options={[
          { v: "board", label: "Big board" },
          { v: "mine", label: `My board ${mine.length}` },
        ]}
      />
      {view === "board" && (
        <>
          <Chips className="ps-more mt-2" value={pos} onChange={setPos} options={[{ v: "all", label: "All" }, ...(needPos.length ? [{ v: "need" as const, label: "Your needs" }] : []), ...POSITIONS.map((k) => ({ v: k, label: k }))]} />
          {pos !== "all" && pos !== "need" && (
            <Ghost
              className="mb-1 w-full"
              icon={Eye}
              onClick={() =>
                update((s) => {
                  const r = scoutPosition(s, pos);
                  if (r.ok) toast.success(`Scouted every ${pos}.`);
                  else toast.error(r.why);
                })
              }
            >
              Scout every {pos} · {SCOUT_POS} points
            </Ghost>
          )}
          <div className="rb-list">
            {list.slice(0, 120).map((p) => (
              <ProspectRow
                key={p.id}
                p={p}
                save={save}
                need={needPos.includes(p.p)}
                onOpen={() => openPlayer(p.id)}
                right={
                  <div className="flex gap-1">
                    <IconBtn label={save.scout.star.includes(p.id) ? `Take ${p.n} off your board` : `Add ${p.n} to your board`} onClick={() => update((s) => toggleStar(s, p.id))}>
                      <Star className={`h-4 w-4 ${save.scout.star.includes(p.id) ? "fill-primary text-primary" : "text-muted-foreground"}`} />
                    </IconBtn>
                    <IconBtn
                      label={`Scout ${p.n}`}
                      disabled={(p.pr?.kn ?? 0) >= 100}
                      onClick={() =>
                        update((s) => {
                          const r = scoutProspect(s, p.id);
                          if (!r.ok) toast.error(r.why);
                        })
                      }
                    >
                      <Eye className="h-4 w-4" />
                    </IconBtn>
                  </div>
                }
              />
            ))}
          </div>
          {list.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No prospects at this position.</p>}
        </>
      )}
      {view === "mine" && (
        <>
          <div className="rb-list mt-1">
            {mine.map((p, i) => (
              <ProspectRow
                key={p.id}
                p={p}
                save={save}
                rank={i + 1}
                need={needPos.includes(p.p)}
                onOpen={() => openPlayer(p.id)}
                right={
                  <div className="flex gap-1">
                    <IconBtn label={`Move ${p.n} up`} disabled={i === 0} onClick={() => update((s) => moveOnBoard(s, p.id, -1))}>
                      <ArrowUp className="h-4 w-4" />
                    </IconBtn>
                    <IconBtn label={`Move ${p.n} down`} disabled={i === mine.length - 1} onClick={() => update((s) => moveOnBoard(s, p.id, 1))}>
                      <ArrowDown className="h-4 w-4" />
                    </IconBtn>
                  </div>
                }
              />
            ))}
          </div>
          {mine.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Star prospects on the big board to build your own order. On draft day, “Pick the top of my board” takes from here first.</p>}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- draft room

function DraftRoom({ save, update, work, busy, openPlayer }: { save: RebuildSave; update: Update; work: Work; busy: string | null; openPlayer: (id: string) => void }) {
  const d = save.draft;
  const slot = onClock(d);
  const [pos, setPos] = useState<Pos | "all" | "need">("all");
  const rooms = useMemo(() => leagueRooms(save), [save, stampOf(save)]);
  const brief = useMemo(() => draftBrief(save, rooms), [save, rooms, stampOf(save)]);
  if (!d || !slot || !brief) return null;
  const mineOn = userOnClock(save);
  const team = save.teams[slot.own];
  const starred = new Set(save.scout.star);
  const needPos = brief.needs.map((n) => n.pos);
  const avail = [...save.prospects]
    .filter((p) => pos === "all" || (pos === "need" ? needPos.includes(p.p) : p.p === pos))
    .sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)) || (starred.has(a.id) ? save.scout.star.indexOf(a.id) - save.scout.star.indexOf(b.id) : (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)));
  const recent = d.slots.filter((s) => s.id).slice(-8).reverse();
  const myLeft = d.slots.filter((s) => s.own === save.team && !s.id);
  const pick = (id: string) => {
    const p = save.prospects.find((x) => x.id === id);
    update((s) => {
      const r = makePick(s, id);
      if (!r.ok) toast.error(r.why);
      else if (p && !arcadeOn()) celebrate({ tag: "Drafted", title: p.n, sub: `${p.p} · ${p.col} · pick ${slot.n}`, tone: "gold" });
      else if (p) {
        // (His number now, not at the next save.)
        fitNumbers(s);
        const man = s.players.find((x) => x.id === id);
        const why = s.draft?.slots.find((x) => x.id === id)?.why ?? "";
        const mine = s.teams[s.team]!;
        if (man) pickCard({ tag: `Round ${slot.r} · Pick ${slot.n}`, colors: mine, name: man.n, number: man.j, sub: [man.p, man.col].filter(Boolean).join(" · "), line: [aboutFootball(man), why.split(/(?<=\.) (?=[A-Z])/).pop()!].filter(Boolean).join(" "), face: faceSrc(man) ? <Face p={{ ...man, j: "" }} team={mine} size={104} /> : null });
      }
    });
  };
  return (
    <div>
      {/* On the clock: the picking team's colors. */}
      <header className="rb-hq" style={teamVars(team)}>
        <div className="relative isolate overflow-hidden">
          <i className="rb-hq-lines" aria-hidden />
          <i className="rb-hq-pin" aria-hidden />
          <i className="rb-hq-band" aria-hidden />
          <div className="flex items-stretch gap-2 px-3 pb-3 pt-3">
            <div className="flex w-[40%] shrink-0 flex-col justify-end">
              <div className="rb-hq-word text-[3.6rem]">{team?.ab}</div>
              <div className="mt-1 text-xs font-semibold" style={{ color: "var(--tm-on)", opacity: 0.9 }}>
                On the clock
              </div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-end text-right">
              <div className="rb-num text-[3.6rem]">#{slot.n}</div>
              <div className="mt-1 text-sm font-semibold">
                Round {slot.r}
                {mineOn ? " · your pick" : ""}
              </div>
              <div className="text-xs text-muted-foreground">
                {mineOn ? (brief.next ? `Then #${brief.next.n}, ${brief.gap} picks later` : "Your last pick") : brief.next ? `You pick at #${brief.next.n}, in ${brief.gap + 1}` : "You have no picks left"}
              </div>
            </div>
          </div>
        </div>
        {!mineOn && brief.theirNeeds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 bg-background px-3 py-2 text-xs">
            <span className="text-muted-foreground">The {team?.nick} need</span>
            {brief.theirNeeds.map((n) => (
              <Flag key={n.pos} tone={n.need === "hole" ? "bad" : undefined}>
                {needFlag(n)}
              </Flag>
            ))}
          </div>
        )}
      </header>

      {d.offer && mineOn && (
        <Section title="A team wants to move up">
          <div className="rb-board px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <TeamMark team={save.teams[d.offer.t]} size={32} />
              <p className="min-w-0 flex-1 text-sm leading-snug">
                The <span className="font-semibold">{save.teams[d.offer.t]?.nick}</span> offer {d.offer.give.map((g) => `their round ${g.r} pick (#${d.slots.find((x) => x.r === g.r && x.o === g.o)?.n ?? "?"})`).join(" and ")} for pick #{slot.n}.
              </p>
            </div>
            {brief.offerValue != null && (
              <div className="mt-2.5 border-t border-border/70 pt-2">
                <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                  <span>Your pick on the trade chart</span>
                  <span>Their offer</span>
                </div>
                <div className="grid grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_3rem] items-center gap-2">
                  <span className="rb-num text-lg">{brief.pickValue.toLocaleString()}</span>
                  <span className="flex h-1.5 justify-end bg-surface-2">
                    <i className="h-full bg-foreground" style={{ width: `${(brief.pickValue / Math.max(brief.pickValue, brief.offerValue)) * 100}%` }} />
                  </span>
                  <span className="flex h-1.5 bg-surface-2">
                    <i className="h-full" style={{ width: `${(brief.offerValue / Math.max(brief.pickValue, brief.offerValue)) * 100}%`, background: brief.offerValue >= brief.pickValue ? "var(--success)" : "var(--muted-foreground)" }} />
                  </span>
                  <span className={`rb-num text-right text-lg ${brief.offerValue >= brief.pickValue ? "text-success" : ""}`}>{brief.offerValue.toLocaleString()}</span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {brief.offerValue >= brief.pickValue ? "You'd get more pick value than you give" : `You'd get ${Math.round((brief.offerValue / Math.max(1, brief.pickValue)) * 100)}% of your pick's value`}, and you'd move back {Math.max(0, (d.slots.find((x) => x.r === d.offer?.give[0]?.r && x.o === d.offer?.give[0]?.o)?.n ?? slot.n) - slot.n)} spots.
                </p>
              </div>
            )}
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const word = d.offer!.give.map((g) => pickWord(g.s, d.y, g.r));
                  if (!(await sure(() => tradeAsk([`pick ${slot.n}`], word), "Trade"))) return;
                  // (Read before the trade: taking it clears the offer.)
                  const got = d.offer!.give.map((g) => {
                    const at = d.slots.find((x) => x.r === g.r && x.o === g.o);
                    return g.s === d.y && at ? `Round ${g.r} pick, No. ${at.n}` : `${g.s} round ${g.r} pick`;
                  });
                  update((s) => {
                    if (!acceptDraftOffer(s)) return;
                    if (!arcadeOn()) return void toast.success("Traded down.");
                    pickCard({ tag: `Pick ${slot.n} traded. You get`, colors: s.teams[s.team]!, got });
                  });
                }}
                className="h-10 bg-foreground text-sm font-semibold text-background"
              >
                Trade down
              </button>
              <button type="button" onClick={() => update((s) => declineDraftOffer(s))} className="h-10 border border-border text-sm font-semibold">
                Keep the pick
              </button>
            </div>
          </div>
        </Section>
      )}

      {/* What you need to decide this pick. */}
      {mineOn && (
        <Section title="Your pick">
          {brief.needs.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">You need</span>
              {brief.needs.map((n) => (
                <button key={n.pos} type="button" onClick={() => setPos(n.pos)}>
                  <Flag tone={n.need === "hole" ? "bad" : "gold"}>{needFlag(n)}</Flag>
                </button>
              ))}
            </div>
          )}
          {brief.atNeed.length > 0 && (
            <>
              <div className="text-[11px] font-semibold text-muted-foreground">Best left at your needs</div>
              <div className="rb-list">
                {brief.atNeed.map((p) => (
                  <ProspectRow
                    key={p.id}
                    p={p}
                    save={save}
                    need
                    flag={brief.gone.has(p.id) ? <Flag tone="bad">Won't last</Flag> : <Flag tone="good">Should be there at #{brief.next?.n ?? "—"}</Flag>}
                    onOpen={() => openPlayer(p.id)}
                    right={
                      <button type="button" onClick={() => pick(p.id)} className="h-10 shrink-0 bg-foreground px-3 text-xs font-semibold text-background">
                        Draft
                      </button>
                    }
                  />
                ))}
              </div>
            </>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {brief.next
              ? `${brief.gap} picks go by before you're up again at #${brief.next.n}. “Won't last” marks the players the consensus board has going in that stretch. Every team has its own board, so treat it as a guide.`
              : "This is your last pick of the draft."}
          </p>
        </Section>
      )}

      <div className="mt-4 space-y-2">
        {mineOn ? (
          <Cta
            icon={Wand2}
            onClick={() => {
              const id = autoPickId(save);
              if (id) pick(id);
            }}
            sub={mineStarLine(save)}
          >
            Pick the top of my board
          </Cta>
        ) : (
          <>
            <Cta icon={FastForward} disabled={!!busy} onClick={() => work("tomine", (s) => simToUser(s))}>
              {busy === "tomine" ? "Picking…" : myLeft.length ? "Sim to my pick" : "Finish the draft"}
            </Cta>
            <Ghost className="w-full" icon={SkipForward} disabled={!!busy} onClick={() => work("pick", (s) => simOne(s))}>
              Watch the next pick
            </Ghost>
          </>
        )}
      </div>

      {recent.length > 0 && (
        <Section title="Latest picks">
          <div className="rb-list">
            {recent.map((s) => {
              const p = save.players.find((x) => x.id === s.id);
              return (
                <button key={s.n} type="button" onClick={() => p && openPlayer(p.id)} className={`flex w-full items-start gap-2.5 py-2 text-left active:bg-surface-2/60 ${s.own === save.team ? "rb-edge -ml-3 pl-3" : ""}`}>
                  <span className="rb-num w-7 shrink-0 text-center text-lg text-muted-foreground">{s.n}</span>
                  <TeamMark team={save.teams[s.own]} size={22} className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      <span className="font-semibold">{p?.n}</span> <span className="text-muted-foreground">{p?.p} · {p?.col}</span>
                    </span>
                    <span className="block text-xs leading-snug text-muted-foreground">{arcadeOn() ? (s.why ?? s.note) : s.note}</span>
                  </span>
                  <GradeChip g={arcadeOn() ? (s.g2 ?? s.g) : s.g} />
                </button>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Best available" action={<span className="shrink-0 text-[11px] text-muted-foreground">Your board first</span>}>
        <Chips className="ps-more" value={pos} onChange={setPos} options={[{ v: "all", label: "All" }, ...(needPos.length ? [{ v: "need" as const, label: "Your needs" }] : []), ...POSITIONS.map((k) => ({ v: k, label: k }))]} />
        <div className="rb-list">
          {avail.slice(0, 50).map((p) => (
            <ProspectRow
              key={p.id}
              p={p}
              save={save}
              need={needPos.includes(p.p)}
              flag={brief.next && brief.gone.has(p.id) && (mineOn || needPos.includes(p.p)) ? <Flag tone="bad">{mineOn ? "Won't last" : "May be gone"}</Flag> : null}
              onOpen={() => openPlayer(p.id)}
              right={
                mineOn ? (
                  <button type="button" onClick={() => pick(p.id)} className="h-10 shrink-0 bg-foreground px-3 text-xs font-semibold text-background">
                    Draft
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>
      </Section>
    </div>
  );
}

/** What "top of my board" will take, so the button never surprises. */
function mineStarLine(save: RebuildSave): string | undefined {
  const id = autoPickId(save);
  const p = id ? save.prospects.find((x) => x.id === id) : undefined;
  return p ? `${p.n}, ${p.p}` : undefined;
}

function GradeChip({ g }: { g: string | undefined }) {
  if (!g) return null;
  const tone = g.startsWith("A") ? "text-primary border-primary/60" : g.startsWith("B") ? "border-border" : (arcadeOn() ? g.startsWith("C") : g === "C") ? "border-border text-muted-foreground" : "border-destructive/60 text-destructive";
  return <span className={`flex h-7 w-8 shrink-0 items-center justify-center border font-display text-base leading-none ${tone}`}>{g}</span>;
}

// ---------------------------------------------------------------- results

const GRADE_ORDER = ["A+", "A", "B+", "B", "C", "D", "F"];

function DraftResults({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const d = save.draft;
  if (!d) return null;
  const mine = d.slots.filter((s) => s.own === save.team && s.id);
  // A "C+" the list doesn't know sorted above the A's.
  const order = arcadeOn() ? ["A+", "A", "B+", "B", "C+", "C", "D", "F"] : GRADE_ORDER;
  const grades = [...classGrades(save, arcadeOn())].sort((a, b) => order.indexOf(a.grade) - order.indexOf(b.grade));
  const my = grades.find((g) => g.t === save.team);
  const place = my ? grades.findIndex((g) => g.t === save.team) + 1 : 0;
  return (
    <div>
      <div className="flex items-end gap-3">
        <div className="rb-num text-[4rem] text-primary">{my?.grade ?? "—"}</div>
        <div className="min-w-0 pb-2">
          <div className="font-display text-2xl leading-none">Your {d.y} class</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {mine.length} {mine.length === 1 ? "pick" : "picks"}
            {place ? ` · ${ordinal(place)}-best grade of ${grades.length}` : ""}
          </div>
        </div>
      </div>
      {arcadeOn() ? <DraftClass save={save} /> : <div className="rb-list mt-2">
        {mine.map((s) => {
          const p = save.players.find((x) => x.id === s.id);
          if (!p) return null;
          return (
            <button key={s.n} type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-start gap-2.5 py-2.5 text-left active:bg-surface-2/60">
              <span className="w-11 shrink-0">
                <span className="rb-num block text-xl">#{s.n}</span>
                <span className="block text-[10px] text-muted-foreground">Round {s.r}</span>
              </span>
              <span className="rb-pos mt-0.5">{p.p}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.n}</span>
                <span className="block truncate text-xs text-muted-foreground">{p.col}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{arcadeOn() ? (s.why ?? s.note) : s.note}</span>
              </span>
              <GradeChip g={arcadeOn() ? (s.g2 ?? s.g) : s.g} />
            </button>
          );
        })}
      </div>}
      {mine.length === 0 && <p className="py-4 text-sm text-muted-foreground">You didn't make a pick this year.</p>}
      <Section title="Every team's class" action={<span className="shrink-0 text-[11px] text-muted-foreground">Best grade first</span>}>
        <div className="grid grid-cols-2 gap-x-5">
          {grades.map((g) => (
            <div key={g.t} className={`flex items-center gap-2 border-b border-border/60 py-1.5 text-sm ${g.t === save.team ? "font-bold" : ""}`}>
              <TeamMark team={save.teams[g.t]} size={20} />
              <span className="min-w-0 flex-1 truncate">{save.teams[g.t]?.nick}</span>
              <span className="text-[10px] text-muted-foreground">{g.picks}</span>
              <span className={`w-6 text-right font-display text-base ${g.grade.startsWith("A") ? "text-primary" : g.grade === "D" || g.grade === "F" ? "text-destructive" : ""}`}>{g.grade}</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
