/**
 * Rebuild — Hub cards for the franchise: news ticker, the owner, players who
 * need you (holdouts, trade requests, promises), job offers after a firing,
 * and the ways to play your game.
 */
import { SidesPicker, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ChevronRight, Megaphone, Play, Radio, Swords } from "lucide-react";
import { toast } from "sonner";
import { fmtMoney } from "@/lib/rebuild/contracts";
import { userGameNow } from "@/lib/rebuild/live";
import { ticker } from "@/lib/rebuild/news";
import { expectedWins, GOAL_LABEL, goalMet, securityLabel, takeJob } from "@/lib/rebuild/owner";
import { answerDemand, answerHoldout, holdoutDeal, PROMISE_LABEL, traitsOf, TRAIT_LABEL, trustLabel, trustOf } from "@/lib/rebuild/people";
import { rosterOf, standings, teamOverall, type RebuildSave } from "@/lib/rebuild/season";
import { Panel, TeamMark, Toggle, recordText } from "./kit";
import { encodeDeal } from "./deal";

type Update = (fn: (s: RebuildSave) => void) => void;

export function Ticker({ save, more }: { save: RebuildSave; more: () => void }) {
  const items = ticker(save, 8);
  if (!items.length) return null;
  return (
    <button type="button" onClick={more} className="flex w-full items-center gap-2 overflow-hidden rounded-xl border border-border bg-surface px-3 py-2 text-left">
      <Radio className="h-4 w-4 shrink-0 text-primary" />
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div className="rb-ticker flex w-max gap-8 whitespace-nowrap text-sm">
          {[...items, ...items].map((n, i) => (
            <span key={i} className={n.big ? "font-semibold" : ""}>
              {n.txt}
            </span>
          ))}
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

export function OwnerCard({ save, update }: { save: RebuildSave; update: Update }) {
  const job = save.job;
  if (!job || job.fired) return null;
  const rank = save.preRank?.[save.team] ?? 16;
  const r = standings(save)[save.team];
  const games = r ? r.w + r.l + r.ties : 0;
  const met = games > 0 && goalMet(save, job.goal);
  const sec = job.sec;
  const firstYear = save.season <= job.since && !save.off;
  return (
    <Panel title="The owner">
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-14 shrink-0">
          <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="4" className="stroke-surface-2" />
            <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="4" strokeLinecap="round" className={sec >= 50 ? "stroke-success" : sec >= 30 ? "stroke-warning" : "stroke-destructive"} strokeDasharray={`${(sec / 100) * 97.4} 97.4`} />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-lg tabular-nums">{sec}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Job security</div>
          <div className="font-semibold">{securityLabel(sec)}</div>
          <div className="text-xs text-muted-foreground">{firstYear ? "First season: you can't be fired this year." : save.settings.firing && !save.settings.sandbox ? "Below 15 after a season, you're fired." : "Firing is off."}</div>
        </div>
      </div>
      <div className="mt-3 rounded-xl bg-surface-2 px-3 py-2">
        <div className="text-[11px] font-semibold uppercase text-muted-foreground">This season's goal</div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">{GOAL_LABEL[job.goal]}</span>
          {games > 0 && <span className={`text-xs font-semibold ${met ? "text-success" : "text-muted-foreground"}`}>{met ? "Met" : "Not yet"}</span>}
        </div>
        <div className="text-xs text-muted-foreground">
          Your roster ranked {rank}
          {ordSuffix(rank)} before the season; the owner expects about {Math.round(expectedWins(rank))} wins.
        </div>
      </div>
      {job.hist.length > 0 && (
        <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
          {job.hist.slice(-3).reverse().map((h) => (
            <div key={h.s}>
              {h.s}: {recordText(h.w, h.l, 0)}, {GOAL_LABEL[h.goal].toLowerCase()} — {h.met ? "met" : "missed"} (security {h.sec})
            </div>
          ))}
        </div>
      )}
      <div className="mt-3">
        <Toggle
          on={save.settings.firing}
          onChange={(v) =>
            update((s) => {
              s.settings.firing = v;
            })
          }
          label="Owner can fire me"
          note="On by default. If you're fired you take a job with a team that had a worse year, in this same league."
        />
      </div>
    </Panel>
  );
}

const ordSuffix = (x: number) => (x % 100 >= 11 && x % 100 <= 13 ? "th" : x % 10 === 1 ? "st" : x % 10 === 2 ? "nd" : x % 10 === 3 ? "rd" : "th");

export function JobOffers({ save, update }: { save: RebuildSave; update: Update }) {
  const f = save.job?.fired;
  if (!f) return null;
  const last = save.history[save.history.length - 1];
  return (
    <section className="rounded-2xl border border-destructive/50 bg-surface p-4">
      <div className="flex items-center gap-2 text-destructive">
        <AlertTriangle className="h-5 w-5" />
        <span className="font-display text-xl">You've been fired</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        The {save.teams[f.from]?.nick} owner made a change. Three teams want to talk. Pick one: you run that team from here, same league, same save.
      </p>
      <div className="mt-3 space-y-2">
        {f.offers.map((t) => {
          const row = last?.rows.find((r) => r.t === t);
          const o = teamOverall(save, t);
          return (
            <button
              key={t}
              type="button"
              onClick={() =>
                update((s) => {
                  const r = takeJob(s, t);
                  if (!r.ok) toast.error(r.why);
                  else toast.success(`You're the new ${s.teams[t]?.nick} GM`);
                })
              }
              className="flex w-full items-center gap-3 rounded-xl bg-surface-2 p-3 text-left"
            >
              <TeamMark team={save.teams[t]} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{save.teams[t]?.n}</span>
                <span className="block text-xs text-muted-foreground">
                  {row ? `${recordText(row.w, row.l, row.ties)} last season` : ""} · Team {o.ovr}
                </span>
              </span>
              <span className="text-sm font-semibold text-primary">Take the job</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Holdouts, trade requests and open promises on your team. */
export function PeopleCard({ save, update, openPlayer, goTrade }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void; goTrade: (deal: string) => void }) {
  const mine = rosterOf(save, save.team);
  const holdouts = mine.filter((p) => p.ho);
  const demands = mine.filter((p) => p.td);
  const promises = (save.promises ?? []).map((pr) => ({ pr, p: save.players.find((x) => x.id === pr.id) })).filter((x) => x.p && x.p.t === save.team);
  if (!holdouts.length && !demands.length && !promises.length) return null;
  const say = (r: { ok: boolean; note: string }) => (r.ok ? toast.success(r.note) : toast.error(r.note));
  // Opens the trade screen with him on the table; "Shop him" there finds the offers.
  const shop = (id: string) => goTrade(encodeDeal({ to: (save.team + 1) % save.teams.length, give: [{ kind: "player", id }], get: [] }));
  return (
    <Panel title="Your players need you">
      <div className="space-y-2">
        {holdouts.map((p) => {
          const deal = holdoutDeal(save, p);
          return (
            <div key={p.id} className="rounded-xl border border-warning/40 bg-warning/5 p-3">
              <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 text-left">
                <Megaphone className="h-4 w-4 shrink-0 text-warning" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{p.n} is holding out</span>
                  <span className="block text-xs text-muted-foreground">
                    {p.p} · {p.ovr} · {traitsOf(p).map((t) => TRAIT_LABEL[t]).join(", ")} · Trust {trustOf(p)} ({trustLabel(trustOf(p)).toLowerCase()}){p.hw ? ` · out ${p.hw} wk` : ""}
                  </span>
                </span>
              </button>
              <p className="mt-1 text-xs text-muted-foreground">He wants about {fmtMoney(deal.apy)} a year ({deal.years} years). He won't play until this is settled.</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Act label={`Pay him (${fmtMoney(deal.apy)}/yr)`} primary onClick={() => update((s) => say(answerHoldout(s, p.id, "pay")))} />
                <Act label="Talk to him" onClick={() => update((s) => say(answerHoldout(s, p.id, "talk")))} />
                <Act label={p.hwait ? "Waiting him out" : "Wait him out"} disabled={!!p.hwait} onClick={() => update((s) => say(answerHoldout(s, p.id, "wait")))} />
                <Act label="Shop him" onClick={() => shop(p.id)} />
              </div>
            </div>
          );
        })}
        {demands.map((p) => (
          <div key={p.id} className="rounded-xl border border-destructive/40 bg-destructive/5 p-3">
            <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 text-left">
              <Swords className="h-4 w-4 shrink-0 text-destructive" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{p.n} asked for a trade</span>
                <span className="block text-xs text-muted-foreground">
                  {p.p} · {p.ovr} · {traitsOf(p).map((t) => TRAIT_LABEL[t]).join(", ")} · Trust {trustOf(p)}
                </span>
              </span>
            </button>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <Act label="Shop him" primary onClick={() => shop(p.id)} />
              <Act label="Talk" onClick={() => update((s) => say(answerDemand(s, p.id, "talk")))} />
              <Act label="Say no" onClick={() => update((s) => say(answerDemand(s, p.id, "refuse")))} />
            </div>
          </div>
        ))}
        {promises.map(({ pr, p }) => (
          <button key={`${pr.id}-${pr.kind}`} type="button" onClick={() => openPlayer(pr.id)} className="flex w-full items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">Promise to {p!.n}:</span> {PROMISE_LABEL[pr.kind].toLowerCase()}
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </Panel>
  );
}

function Act({ label, onClick, primary, disabled }: { label: string; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-semibold disabled:opacity-50 ${primary ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>
      {label}
    </button>
  );
}

/** The three ways to play your game this week. */
export function PlayChoices({ save, onCall, busy }: { save: RebuildSave; onCall: (mode: "moments" | "full" | "jump") => void; busy: boolean }) {
  const g = userGameNow(save);
  const [prefs, setPrefs] = useJumpPrefs();
  if (!g) return null;
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-xs font-semibold text-muted-foreground">Jump In: you play</div>
      <div className="mb-2">
        <SidesPicker value={prefs.sides} onChange={(v) => setPrefs({ sides: v })} />
      </div>
      <button type="button" disabled={busy} onClick={() => onCall("jump")} className="mb-3 flex h-14 w-full flex-col items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
        <span className="flex items-center gap-1.5">
          <Play className="h-4 w-4" /> Jump In
        </span>
        <span className="text-[11px] font-normal opacity-85">{prefs.sides === "offense" ? "Play your offense" : prefs.sides === "defense" ? "Play your defense" : "Play your offense and key defensive downs"} (testing)</span>
      </button>
      <div className="mb-1.5 text-xs font-semibold text-muted-foreground">Call your game</div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => onCall("moments")} className="flex h-14 flex-col items-center justify-center rounded-xl border border-primary/50 bg-primary/10 text-sm font-semibold disabled:opacity-60">
          <span className="flex items-center gap-1.5">
            <Play className="h-4 w-4" /> Key moments
          </span>
          <span className="text-[11px] font-normal text-muted-foreground">12–18 big snaps</span>
        </button>
        <button type="button" disabled={busy} onClick={() => onCall("full")} className="flex h-14 flex-col items-center justify-center rounded-xl border border-border bg-surface-2 text-sm font-semibold disabled:opacity-60">
          <span>Full game</span>
          <span className="text-[11px] font-normal text-muted-foreground">Call every snap</span>
        </button>
      </div>
    </div>
  );
}

/** Jump In (playable football) — testing entries: the practice field and online head-to-head. */
export function JumpInCard({ onOpen }: { onOpen: () => void }) {
  const row = "flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-primary/50 bg-primary/10 px-2.5 py-2.5 text-left";
  return (
    <div className="mb-3 flex gap-2">
      <button type="button" onClick={onOpen} className={row}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Play className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">Practice</span>
          <span className="block truncate text-[11px] text-muted-foreground">Jump In · nothing counts</span>
        </span>
      </button>
      <Link to="/rebuild/online" className={row}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Swords className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">Online</span>
          <span className="block truncate text-[11px] text-muted-foreground">Head to head · testing</span>
        </span>
      </Link>
    </div>
  );
}
