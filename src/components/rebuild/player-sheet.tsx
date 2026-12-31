/**
 * Rebuild — player card: bio, overall, potential, attributes and season stats.
 * Your own players show their true potential grade; other teams' young players
 * show the range your scouts can see.
 */
import { useArrival } from "./use-arrival";
import { useMemo, useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import "./app/poster-league.css";
import { Hard } from "./hard";
import { X } from "lucide-react";
import { askConfirm } from "@/components/confirm-host";
import { capHit, fmtMoney, lastSeason, restructurePlan } from "@/lib/rebuild/contracts";
import { activateFromIr, askOf, canActivate, cutPreview, demote, injuryLabel, placeOnIr, promote, PS_TOP, releasePlayer, restructure, signFreeAgent, weeksPaid } from "@/lib/rebuild/office";
import { tradeWindowOpen } from "@/lib/rebuild/trade";
import { act } from "./act";
import { toast } from "sonner";
import { knownFlags, ovrRange, potRangeText, scoutProspect, SCOUT_ONE, toggleStar } from "@/lib/rebuild/prospects";
import { PersonPanel } from "./person-panel";
import { encodeDeal } from "./deal";
import { placeInDepth } from "@/lib/rebuild/depth";
import { ATTR_LABEL, OVR_WEIGHTS, POS_ATTRS, POS_LABEL, STARTERS, ovrTier } from "@/lib/rebuild/positions";
import { devBrief, type DevBrief } from "@/lib/rebuild/dev-view";
import { potentialRead } from "@/lib/rebuild/traits";
import { depthOf, type RebuildSave } from "@/lib/rebuild/season";
import type { AttrKey, Player, StatLine } from "@/lib/rebuild/types";
import { AGE_NOTE, agePhase, keyStat, leagueRooms, ordinal, replacementFor, schemeFit, slotOn, trendOf } from "@/lib/rebuild/insight";
import { phaseOf } from "@/lib/rebuild/phase";
import { Face, lastName, readableOn } from "./kit";
import { Cta, Plate, Section, Spark, StatStrip, teamVars } from "./ui";
import { stampOf } from "./use-save";

/** Potential as the user sees it: a grade once his development is settled, a range of grades before that. */
export const potentialShown = (save: RebuildSave, p: Player): string => potentialRead(save, p).text;

const height = (inches: number) => (inches ? `${Math.floor(inches / 12)}'${inches % 12}"` : "—");

export function PlayerSheet({
  save,
  id,
  onClose,
  update,
  goTrade,
}: {
  save: RebuildSave;
  id: string | undefined;
  onClose: () => void;
  update: (fn: (s: RebuildSave) => void) => void;
  goTrade: (deal: string) => void;
}) {
  if (!id) return null;
  const prospect = save.prospects.find((x) => x.id === id);
  if (prospect) return <ProspectSheet save={save} p={prospect} onClose={onClose} update={update} />;
  const p = save.players.find((x) => x.id === id);
  if (!p) return null;
  return <PlayerPage save={save} p={p} onClose={onClose} update={update} goTrade={goTrade} />;
}

function PlayerPage({ save, p, onClose, update, goTrade }: { save: RebuildSave; p: Player; onClose: () => void; update: (fn: (s: RebuildSave) => void) => void; goTrade: (deal: string) => void }) {
  const [poster] = useState(arcadeOn);
  const team = save.teams[p.t];
  const mine = p.t === save.team;
  const depth = mine ? depthOf(save, save.team) : null;
  const spot = depth ? (depth[p.p] ?? []).indexOf(p.id) : -1;
  const stats = save.stats[p.id] ?? {};
  const keys = [...POS_ATTRS[p.p]].sort((a, b) => (OVR_WEIGHTS[p.p][b] ?? 0) - (OVR_WEIGHTS[p.p][a] ?? 0));
  const rooms = useMemo(() => leagueRooms(save), [save, stampOf(save)]);
  const trend = trendOf(p);
  const age = agePhase(p);
  const onWaivers = save.waivers.some((w) => w.id === p.id);
  const status = p.st === "act" ? "Active roster" : p.st === "ps" ? "Practice squad" : p.st === "fa" ? (onWaivers ? "On waivers" : "Free agent") : "Injured reserve";
  // His role where he is, and (for anyone not on your team) the role he'd have with you.
  const hasRoom = p.p !== "K" && p.p !== "P";
  const here = p.t >= 0 ? slotOn(save, p.t, p) : null;
  const withMe = !mine ? slotOn(save, save.team, p) : null;
  const myFit = schemeFit(save, save.team, p);
  const room = hasRoom && p.t >= 0 ? rooms[p.t]?.[p.p] : undefined;
  const myRoom = hasRoom ? rooms[save.team]?.[p.p] : undefined;
  const next = mine ? replacementFor(save, p) : undefined;
  const dev = devBrief(save, p);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className={`max-h-[92dvh] w-full overflow-y-auto border-t border-border bg-background pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl${poster ? " ps-player" : ""}`} onClick={(e) => e.stopPropagation()} style={teamVars(team)}>
        {/* His team's stripe, his number, his rating. */}
        <header className="relative isolate overflow-hidden border-b border-border bg-surface">
          <i className="rb-hq-lines" aria-hidden />
          <i className="rb-hq-pin" aria-hidden />
          <i className="rb-hq-band" aria-hidden />
          {p.j && (
            <span className="pointer-events-none absolute -bottom-5 left-[26%] -z-[1] font-display text-[7.5rem] leading-none opacity-25" style={{ color: readableOn(team?.c ?? "#222222") }} aria-hidden>
              {p.j}
            </span>
          )}
          <button type="button" onClick={onClose} aria-label="Close" className="ps-x absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center bg-background/70">
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-end gap-3 px-3 pt-3">
            <Face p={p} team={team} size={104} className="!rounded-none !bg-none" />
            <div className="min-w-0 flex-1 pb-2 text-right">
              <div className="flex items-end justify-end gap-2">
                <div className="ps-pot pb-0.5 text-right text-[11px] leading-tight text-muted-foreground">
                  <div>
                    Potential <span className="font-semibold text-foreground">{potentialShown(save, p)}</span>
                  </div>
                  <div>{dev.title}{dev.title.includes("Cornerstone") && <Hard w="nfl.cornerstone" />}</div>
                </div>
                <Plate v={p.ovr} size="xl" />
              </div>
            </div>
          </div>
          <div className="ps-who border-t border-border/70 bg-background px-3 py-2">
            <div className="font-display text-[1.9rem] leading-none">{p.n}</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                {POS_LABEL[p.p]}
                {p.j ? ` · #${p.j}` : ""}
              </span>
              <span>{p.arch}</span>
              <span>{team ? team.n : "No team"}</span>
              <span>{ovrTier(p.ovr)}</span>
            </div>
          </div>
        </header>

        <div className="px-3 pt-3">
          {p.inj && (
            <div className="rb-alert mb-3 text-sm font-semibold" data-tone="bad">
              {injuryLabel(p)}
            </div>
          )}
          {p.ho && (
            <div className="rb-alert mb-3 text-sm font-semibold" data-tone="warn">
              Holding out for a new contract{p.hw ? ` · ${p.hw} ${p.hw === 1 ? "week" : "weeks"} so far` : ""}
            </div>
          )}
          {p.td && (
            <div className="rb-alert mb-3 text-sm font-semibold" data-tone="bad">
              Has asked to be traded
            </div>
          )}

          <StatStrip
            cells={[
              { label: "Age", value: p.age, sub: cap1(AGE_NOTE[age]) },
              { label: "Experience", value: p.exp ? p.exp : "R", sub: p.exp ? (p.exp === 1 ? "Season" : "Seasons") : "Rookie" },
              { label: "Size", value: height(p.ht), sub: p.wt ? `${p.wt} lb` : undefined },
              { label: "Drafted", value: p.dp ? `#${p.dp}` : "—", sub: p.dp ? `${p.dy} · Rd ${p.dr}` : "Undrafted" },
            ]}
          />

          {/* The Poster look: his contract and what you can do, before the reading. */}
          {poster && <ContractPanel save={save} p={p} />}
          {poster && <Moves save={save} p={p} update={update} goTrade={goTrade} onClose={onClose} />}

          {/* Where he fits: on his team, and on yours. */}
          <Section title="Role">
            <div className="rb-list text-sm">
              {here && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="text-muted-foreground">{mine ? "For you" : `For the ${team?.nick}`}</span>
                  <span className="text-right font-semibold">
                    {p.st === "act" || p.st === "ir" ? (mine && spot >= 0 ? (spot < (p.p === "RB" ? 2 : 1) || here.starter ? here.label : `${ordinal(spot + 1)} on your depth chart at ${p.p}`) : here.label) : status}
                    {room ? <span className="font-normal text-muted-foreground"> · {ordinal(room.rank)}-ranked {p.p} room</span> : null}
                  </span>
                </div>
              )}
              {!here && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="text-muted-foreground">Status</span>
                  <span className="font-semibold">{onWaivers ? <Hard w="nfl.waivers">{status}</Hard> : status}</span>
                </div>
              )}
              {withMe && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="shrink-0 text-muted-foreground">If he joined you</span>
                  <span className="text-right font-semibold">
                    {withMe.label}
                    {withMe.bumps ? <span className="font-normal text-muted-foreground"> · {withMe.bumps.n} ({withMe.bumps.ovr}) to the bench</span> : null}
                  </span>
                </div>
              )}
              {withMe && myRoom && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="shrink-0 text-muted-foreground">Your {p.p} room</span>
                  <span className="text-right">
                    <span className="font-semibold">{ordinal(myRoom.rank)} of {save.teams.length}</span>
                    {myRoom.need === "hole" ? <span className="text-destructive"> · a hole</span> : myRoom.need === "thin" ? <span className="text-primary"> · thin</span> : myRoom.need === "deep" ? <span className="text-muted-foreground"> · already deep</span> : null}
                  </span>
                </div>
              )}
              {mine && here?.starter && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="shrink-0 text-muted-foreground">Behind him</span>
                  <span className="text-right font-semibold">{next ? `${next.n} (${next.ovr})` : "Nobody"}</span>
                </div>
              )}
              {myFit && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="text-muted-foreground">Fit in your scheme</span>
                  <span className={`font-semibold ${myFit.f >= 3 ? "text-primary" : myFit.f >= 1 ? "text-success" : myFit.f <= -2 ? "text-destructive" : ""}`}>
                    {myFit.label}
                    {myFit.f ? ` ${myFit.f > 0 ? "+" : ""}${myFit.f}` : ""}
                  </span>
                </div>
              )}
            </div>
            {mine && p.st === "act" && spot > 0 && !here?.starter && (
              <Cta
                className="mt-3"
                onClick={() =>
                  update((s) => {
                    s.depth[s.team] = placeInDepth(depthOf(s, s.team), p.p, p.id, 0);
                  })
                }
              >
                Make him the starter
              </Cta>
            )}
          </Section>

          <Development dev={dev} />
          {trend.points.length > 1 && <RatingHistory p={p} />}
          {!poster && <Moves save={save} p={p} update={update} goTrade={goTrade} onClose={onClose} />}
          {!poster && <ContractPanel save={save} p={p} />}
          <Section title={`${phaseOf(save).played} season`}>
            <StatSummary save={save} p={p} line={stats} />
          </Section>
          {save.job && !p.pr && <PersonPanel save={save} p={p} />}
          <Section title="Ratings" action={<span className="shrink-0 text-[11px] text-muted-foreground">Bold counts toward his overall</span>}>
            <div className="space-y-1.5">
              {keys.map((k) => (
                <AttrBar key={k} k={k} v={p.a[k] ?? 0} key2={(OVR_WEIGHTS[p.p][k] ?? 0) > 0} />
              ))}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** His development trait as it reads today, what it means, and what he has earned or is earning. */
function Development({ dev }: { dev: DevBrief }) {
  const gold = dev.sure && dev.tier != null && dev.tier >= 2;
  return (
    <Section title={<Hard w="nfl.trait">Development</Hard>} action={<span className="shrink-0 text-[11px] text-muted-foreground">{dev.confLabel}</span>}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className={`font-display text-[1.7rem] leading-none ${gold ? "text-primary" : ""}`}>{dev.title}</div>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{dev.note}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="rb-num text-[1.7rem]">{dev.potential}</div>
          <div className="text-[11px] text-muted-foreground">Potential</div>
        </div>
      </div>
      {!dev.sure && (
        <div className="mt-2">
          <div className="h-1.5 bg-surface-2" role="img" aria-label={`Read ${dev.known} percent settled`}>
            <div className="h-full bg-foreground" style={{ width: `${dev.known}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">Read {dev.known}% settled</div>
        </div>
      )}
      <div className="rb-list mt-2 text-sm">
        <div className="flex items-baseline justify-between gap-3 py-1.5">
          <span className="shrink-0 text-muted-foreground">Age curve</span>
          <span className="text-right font-semibold">{dev.growth}</span>
        </div>
        {dev.ability && (
          <div className="py-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="shrink-0 text-muted-foreground">Signature ability</span>
              <span className="text-right font-semibold text-primary">{dev.ability.name}</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{dev.ability.note}</p>
          </div>
        )}
        {dev.next && (
          <div className="py-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="shrink-0 text-muted-foreground">{dev.next.label}</span>
              <span className="text-right font-semibold tabular-nums">
                {dev.next.have} of {dev.next.need} starts
              </span>
            </div>
            <div className="mt-1.5 h-1.5 bg-surface-2" aria-hidden>
              <div className="h-full bg-primary" style={{ width: `${Math.min(100, (dev.next.have / dev.next.need) * 100)}%` }} />
            </div>
            {dev.spotlight && dev.next.label === "Spotlight" && <p className="mt-1.5 text-xs text-muted-foreground">{dev.spotlight.note}</p>}
          </div>
        )}
        {dev.spotlight && dev.next?.label !== "Spotlight" && (
          <div className="py-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="shrink-0 text-muted-foreground">Spotlight</span>
              <span className={`text-right font-semibold ${dev.spotlight.on ? "text-primary" : ""}`}>{dev.spotlight.on ? "Earned" : "Comes after his signature ability"}</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{dev.spotlight.note}</p>
          </div>
        )}
      </div>
    </Section>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 px-2 first:pl-0">
      <span className="block truncate text-[11px] font-semibold text-muted-foreground">{label}</span>
      <span className="mt-1 block">{children}</span>
    </div>
  );
}

function Bio({ label, v }: { label: string; v: string }) {
  return (
    <div className="min-w-0 border-t border-border/70 py-1.5">
      <div className="truncate text-[11px] text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold">{v}</div>
    </div>
  );
}

function AttrBar({ k, v, key2 }: { k: AttrKey; v: number; key2: boolean }) {
  const tone = v >= 90 ? "var(--primary)" : v >= 80 ? "var(--foreground)" : v >= 70 ? "var(--muted-foreground)" : "color-mix(in oklch, var(--muted-foreground) 50%, transparent)";
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`w-32 shrink-0 truncate ${key2 ? "font-semibold" : "text-muted-foreground"}`}>{ATTR_LABEL[k]}</span>
      <div className="h-1.5 flex-1 bg-surface-2">
        <div className="h-full" style={{ width: `${Math.max(4, Math.min(100, ((v - 40) / 59) * 100))}%`, background: tone }} />
      </div>
      <span className={`rb-num w-7 text-right text-base ${v >= 90 ? "text-primary" : key2 ? "" : "text-muted-foreground"}`}>{v}</span>
    </div>
  );
}

function StatSummary({ save, p, line }: { save: RebuildSave; p: Player; line: StatLine }) {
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
  const key = keyStat(save, p);
  if (!n("gp")) return <p className="text-sm text-muted-foreground">Hasn't played a game this season.</p>;
  return (
    <>
      {key && (
        <p className="mb-2 text-sm">
          <span className="rb-num mr-1.5 text-2xl">{key.value.toLocaleString()}</span>
          {key.label}, <span className={`font-semibold ${key.rank <= 5 ? "text-primary" : ""}`}>{ordinal(key.rank)} in the league</span>
        </p>
      )}
      <div className="grid grid-cols-4 gap-x-3 border-t border-border/70">
        {cells.map(([label, v]) => (
          <div key={label} className="border-b border-border/70 py-1.5">
            <div className="truncate text-[11px] text-muted-foreground">{label}</div>
            <div className="rb-num text-lg">{v}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function ContractPanel({ save, p }: { save: RebuildSave; p: Player }) {
  const c = p.k;
  // Contract years and cap hits belong to the league year (next year once the season is over).
  const year = phaseOf(save).leagueYear;
  if (p.st === "fa" && !save.waivers.some((w) => w.id === p.id)) {
    return (
      <Section title="Contract">
        <p className="text-sm">
          Free agent. Asks <span className="font-semibold">{fmtMoney(askOf(p, save))}</span> on a one-year deal{save.week > 0 ? " for the rest of this season" : ""}.
        </p>
      </Section>
    );
  }
  if (!c) return null;
  const years = c.base.map((_, i) => c.s + i).filter((y) => y >= year);
  if (!years.length)
    return (
      <Section title="Contract">
        <p className="text-sm">
          His deal ended with the {lastSeason(c)} season. {p.t === save.team ? `He's yours to re-sign when the ${year} re-sign window opens; unsigned, he becomes a free agent.` : "He hits free agency unless his team re-signs him."}
        </p>
      </Section>
    );
  const gtd = years.reduce((s, y) => s + (c.gtd[y - c.s] ?? 0), 0);
  const top = Math.max(1, ...years.map((y) => (c.base[y - c.s] ?? 0) + (c.pro[y - c.s] ?? 0)));
  const total = years.reduce((s, y) => s + (c.base[y - c.s] ?? 0) + (c.pro[y - c.s] ?? 0), 0);
  return (
    <Section title={<Hard w="nfl.caphit" now={p.st === "ps" ? undefined : `He counts ${fmtMoney(capHit(c, year))} against your ${year} cap.`}>Contract</Hard>} action={<span className="shrink-0 text-[11px] text-muted-foreground">{c.real ? "Real contract" : c.rk ? "Rookie deal" : "App-made deal"}</span>}>
      <StatStrip
        cells={[
          { label: `${year} cap hit`, value: p.st === "ps" ? "PS" : fmtMoney(capHit(c, year)), sub: p.st === "ps" ? "Practice squad pay" : undefined },
          { label: "Signed through", value: lastSeason(c), sub: `${years.length} ${years.length === 1 ? "year" : "years"} left`, tone: years.length === 1 ? "gold" : undefined },
          { label: "Guaranteed left", value: fmtMoney(gtd), sub: `Of ${fmtMoney(total)}` },
        ]}
      />
      {/* Each year as one bar: salary (can be saved by a release) and bonus (already paid, stays on the cap). */}
      <div className="ps-paper ps-pad ps-years mt-3 space-y-1.5">
        {years.map((y) => {
          const base = c.base[y - c.s] ?? 0;
          const pro = c.pro[y - c.s] ?? 0;
          return (
            <div key={y} className="grid grid-cols-[2.4rem_minmax(0,1fr)_3.6rem] items-center gap-2 text-sm">
              <span className={`tabular-nums ${y === year ? "font-semibold" : "text-muted-foreground"}`}>{y}</span>
              <span className="flex h-3 bg-surface-2">
                <i className="h-full" style={{ width: `${(base / top) * 100}%`, background: "var(--foreground)", opacity: y === year ? 1 : 0.55 }} />
                <i className="h-full" style={{ width: `${(pro / top) * 100}%`, background: "var(--primary)", opacity: y === year ? 1 : 0.6 }} />
              </span>
              <span className="rb-num text-right text-base">{fmtMoney(base + pro)}</span>
            </div>
          );
        })}
      </div>
      <div className="ps-legend mt-2 flex gap-3.5 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 bg-foreground" /> Salary
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 bg-primary" /> Bonus: already paid, stays on your cap if he's released or traded
          <Hard w="nfl.guaranteed" now={`${fmtMoney(gtd)} of his ${fmtMoney(total)} is guaranteed.`} />
        </span>
      </div>
    </Section>
  );
}

function Moves({ save, p, update, goTrade, onClose }: { save: RebuildSave; p: Player; update: (fn: (s: RebuildSave) => void) => void; goTrade: (deal: string) => void; onClose: () => void }) {
  const arrive = useArrival(update);
  const mine = p.t === save.team;
  const poster = arcadeOn();
  const buttons: ReactNode[] = [];
  const btn = (key: string, label: ReactNode, onClick: () => void, tone: "primary" | "plain" | "danger" = "plain") =>
    buttons.push(
      <button
        key={key}
        type="button"
        onClick={onClick}
        className={`ps-small min-h-11 px-3 text-sm font-semibold ${tone === "primary" ? "bg-foreground text-background" : tone === "danger" ? "border border-destructive/50 text-destructive" : "border border-border"}`}
      >
        {label}
      </button>,
    );
  const open = tradeWindowOpen(save);

  if (mine) {
    if (open && p.st !== "ps") btn("shop", "Shop him in a trade", () => goTrade(encodeDeal({ to: (save.team + 1) % save.teams.length, give: [{ kind: "player", id: p.id }], get: [] })));
    if (p.st === "act" && p.inj && p.inj.w > 0) btn("ir", <Hard w="nfl.ir">Place on IR</Hard>, () => act(update, (s) => placeOnIr(s, p.id), `${p.n} is on injured reserve.`));
    if (p.st === "ir") {
      const can = canActivate(save, p);
      btn("act", "Activate from IR", () => act(update, (s) => activateFromIr(s, p.id), `${p.n} is back on the active roster.`), can.ok ? "primary" : "plain");
    }
    if (p.st === "ps") btn("promote", "Sign to the 53", () => act(update, (s) => promote(s, p.id), `${p.n} is on the active roster.`), "primary");
    if (p.st === "act" && p.exp <= 9 && p.ovr <= PS_TOP && capHit(p.k, save.season) <= 1_500) btn("demote", <Hard w="nfl.ps">Move to practice squad</Hard>, () => act(update, (s) => demote(s, p.id), `${p.n} was waived.`));
    const plan = restructurePlan(p, save.season, 1 - weeksPaid(save) / 18);
    if (plan && p.st !== "ps")
      btn("restructure", <Hard w="nfl.restructure" now={`Frees ${fmtMoney(plan.saved)} of ${save.season} space now.`}>{`Restructure +${fmtMoney(plan.saved)}`}</Hard>, async () => {
        const later = plan.later.reduce((a, b) => a + b, 0);
        const ok = await askConfirm({
          title: `Restructure ${p.n}?`,
          description: `${poster ? `Free ${fmtMoney(plan.saved)} now, pay it later. ` : ""}${fmtMoney(plan.amount)} of his salary becomes bonus. You get ${fmtMoney(plan.saved)} of ${save.season} cap space now and add ${fmtMoney(later)} to the next ${plan.later.length} ${plan.later.length === 1 ? "season" : "seasons"}. It makes him harder to release later.`,
          confirmLabel: "Restructure",
        });
        if (ok) act(update, (s) => restructure(s, p.id), "Contract restructured.");
      });
    const still = cutPreview(save, p);
    const owed = still.now - still.paid + still.next;
    btn(
      "cut",
      <Hard w="nfl.dead" now={owed > 0 ? `Cutting him still costs ${fmtMoney(owed)}.` : "Cutting him costs nothing more."}>Release</Hard>,
      async () => {
        const pv = cutPreview(save, p);
        const dead = pv.now - pv.paid + pv.next;
        const net = capHit(p.k, save.season) - pv.now;
        const ok = await askConfirm({
          title: `Release ${p.n}?`,
          description: `${net >= 0 ? `Saves ${fmtMoney(net)}` : `Costs ${fmtMoney(-net)}`} of ${save.season} cap space.${dead > 0 ? (poster ? ` Cutting him still costs ${fmtMoney(dead)}.` : ` ${fmtMoney(dead)} stays on your cap as dead money.`) : " No dead money."}${pv.waivers ? " He goes on waivers first, where any team can claim him." : " He becomes a free agent right away."}`,
          confirmLabel: "Release",
          destructive: true,
        });
        if (ok && act(update, (s) => releasePlayer(s, p.id), `Released ${p.n}.`)) onClose();
      },
      poster ? "plain" : "danger",
    );
  } else if (p.t >= 0) {
    if (open && p.st !== "ps") btn("trade", "Trade for him", () => goTrade(encodeDeal({ to: p.t, give: [], get: [{ kind: "player", id: p.id }] })), "primary");
  } else if (!save.waivers.some((w) => w.id === p.id)) {
    btn("sign", `Sign (${fmtMoney(askOf(p, save))})`, () => {
      if (act(update, (s) => signFreeAgent(s, p.id), `Signed ${p.n}.`)) arrive([p.id]);
    }, "primary");
    if (p.exp <= 9 && p.ovr <= PS_TOP) btn("ps", "Sign to practice squad", () => act(update, (s) => signFreeAgent(s, p.id, s.team, { ps: true }), `${p.n} joins the practice squad.`));
  }
  if (!buttons.length) return null;
  return (
    <Section title="Moves">
      <div className="grid grid-cols-2 gap-2">{buttons}</div>
    </Section>
  );
}

function RatingHistory({ p }: { p: Player }) {
  const rows = (p.rh ?? []).slice(-8);
  const t = trendOf(p);
  const lo = Math.min(...rows.map((r) => r[1]), p.ovr) - 3;
  const hi = Math.max(...rows.map((r) => r[1]), p.ovr) + 1;
  return (
    <Section title="Rating by year" action={t.text ? <span className={`shrink-0 text-xs font-semibold ${t.last > 0 ? "text-success" : t.last < 0 ? "text-destructive" : "text-muted-foreground"}`}>{t.text}</span> : <Spark points={t.points} />}>
      <div className="flex items-end gap-2">
        {rows.map(([y, o], i) => {
          const prev = rows[i - 1]?.[1];
          const d = prev == null ? 0 : o - prev;
          const h = 10 + ((o - lo) / Math.max(1, hi - lo)) * 38;
          return (
            <div key={y} className="flex w-10 shrink-0 flex-col items-center">
              <span className={`rb-num text-base ${i === rows.length - 1 ? "" : "text-muted-foreground"}`}>{o}</span>
              <i className="mt-0.5 block w-full" style={{ height: h, background: i === rows.length - 1 ? "var(--tm-ink)" : d < 0 ? "color-mix(in oklch, var(--destructive) 55%, transparent)" : "color-mix(in oklch, var(--foreground) 22%, transparent)" }} />
              <span className="mt-1 text-[10px] tabular-nums text-muted-foreground">{y}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/** A draft prospect: only what your scouts know (ranges), never his true ratings. */
function ProspectSheet({ save, p, onClose, update }: { save: RebuildSave; p: Player; onClose: () => void; update: (fn: (s: RebuildSave) => void) => void }) {
  const [poster] = useState(arcadeOn);
  const pr = p.pr;
  const r = ovrRange(p);
  const f = knownFlags(p);
  const starred = save.scout.star.includes(p.id);
  const kn = pr?.kn ?? 0;
  const rooms = useMemo(() => leagueRooms(save)[save.team], [save, stampOf(save)]);
  const room = p.p === "K" || p.p === "P" ? undefined : rooms?.[p.p];
  const fit = kn >= 50 ? schemeFit(save, save.team, p) : null;
  const dev = devBrief(save, p);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className={`max-h-[92dvh] w-full overflow-y-auto border-t-2 border-[var(--tm-ink)] bg-background p-3 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl${poster ? " ps-player" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="rb-num w-14 shrink-0 text-[3rem] text-primary">{pr?.rk}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-muted-foreground">
              {pr?.y} draft board{pr?.real ? "" : " · generated prospect"}
            </div>
            <div className="font-display text-2xl leading-tight">{p.n}</div>
            <div className="text-sm text-muted-foreground">
              {POS_LABEL[p.p]} · {p.col}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="ps-x flex h-9 w-9 shrink-0 items-center justify-center bg-surface">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="ps-paper ps-pad mt-3 grid grid-cols-3 divide-x divide-border/70">
          <Stat label="Overall, as a rookie">
            <span className="rb-num text-[1.7rem]">
              {r.lo}–{r.hi}
            </span>
          </Stat>
          <Stat label="Potential">
            <span className="rb-num text-[1.7rem]">{potRangeText(p)}</span>
          </Stat>
          <Stat label="Scouted">
            <span className="rb-num text-[1.7rem]">{kn}%</span>
          </Stat>
        </div>
        {/* How much is known: the ranges above narrow as this fills. */}
        <div className="mt-2 h-1.5 bg-surface-2" role="img" aria-label={`Scouted ${kn} percent`}>
          <div className="h-full bg-primary" style={{ width: `${kn}%` }} />
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">{kn >= 100 ? "Fully scouted: the ranges are as narrow as they get." : "The ranges always contain his true ratings. Scouting narrows them and uncovers flags."}</p>

        <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-border/70 pt-2 text-sm">
          <span className="shrink-0 text-muted-foreground">Development</span>
          <span className="text-right font-semibold">
            {dev.title}
            {dev.tier != null ? <span className="font-normal text-muted-foreground"> · {dev.confLabel.toLowerCase()}</span> : null}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">{dev.note}</p>

        <div className="mt-3 grid grid-cols-3 gap-x-3">
          <Bio label="Age" v={String(p.age)} />
          <Bio label="Height · weight" v={`${height(p.ht)} · ${p.wt || "—"}`} />
          <Bio label="Style" v={kn >= 50 ? p.arch : "Scout to learn"} />
        </div>
        {pr?.comb ? (
          <div className="grid grid-cols-4 gap-x-3">
            <Bio label="40-yard dash" v={pr.comb.f.toFixed(2)} />
            <Bio label="Bench" v={String(pr.comb.b)} />
            <Bio label="Vertical" v={`${pr.comb.v}"`} />
            <Bio label="3-cone" v={pr.comb.c.toFixed(2)} />
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Combine numbers come out at the combine step of the offseason.</p>
        )}

        {room && (
          <Section title="For your team">
            <div className="rb-list text-sm">
              <div className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="text-muted-foreground">Your {p.p} room</span>
                <span className="text-right">
                  <span className="font-semibold">
                    {ordinal(room.rank)} of {save.teams.length}
                  </span>
                  {room.need === "hole" ? <span className="text-destructive"> · a hole</span> : room.need === "thin" ? <span className="text-primary"> · thin</span> : room.need === "deep" ? <span className="text-muted-foreground"> · already deep</span> : null}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="shrink-0 text-muted-foreground">He'd compete with</span>
                <span className="ps-wrap truncate text-right font-semibold">{room.starters.length ? room.starters.map((x) => `${lastName(x.n)} ${x.ovr}`).join(", ") : "Nobody"}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="text-muted-foreground">Would he start as a rookie?</span>
                <span className="font-semibold">{startCall(r.lo, r.hi, room.starters.length < STARTERS[p.p] ? 0 : Math.min(...room.starters.map((x) => x.ovr)))}</span>
              </div>
              {fit && (
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="text-muted-foreground">Fit in your scheme</span>
                  <span className={`font-semibold ${fit.f >= 3 ? "text-primary" : fit.f >= 1 ? "text-success" : fit.f <= -2 ? "text-destructive" : ""}`}>{fit.label}</span>
                </div>
              )}
            </div>
          </Section>
        )}

        {(f.ww || f.med || f.red) && (
          <div className="mt-3 space-y-1.5">
            {f.ww && <div className="rb-alert text-sm" data-tone="warn">Workout warrior: his combine numbers are better than his tape.</div>}
            {f.med && <div className="rb-alert text-sm" data-tone="bad">Medical flag: more likely to get hurt.</div>}
            {f.red && <div className="rb-alert text-sm" data-tone="bad">Bust risk: our scouts think his ceiling is lower than everyone else does.</div>}
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => update((s) => toggleStar(s, p.id))} className={`rb-ghost ${starred ? "!border-primary text-primary" : ""}`}>
            {starred ? "On your board" : "Add to your board"}
          </button>
          <button
            type="button"
            disabled={kn >= 100}
            onClick={() =>
              update((s) => {
                const res = scoutProspect(s, p.id);
                if (!res.ok) toast.error(res.why);
              })
            }
            className="min-h-11 bg-foreground px-2 text-sm font-semibold text-background disabled:opacity-40"
          >
            {kn >= 100 ? "Fully scouted" : `Scout · ${SCOUT_ONE} of your ${save.scout.pts} points`}
          </button>
        </div>
      </div>
    </div>
  );
}

/** From the range your scouts see against your weakest starter: an honest answer, not a promise. */
function startCall(lo: number, hi: number, weakest: number): string {
  if (lo > weakest) return "Yes, from day one";
  if (hi > weakest) return "He'd push for the job";
  return "No, he'd be depth at first";
}
