/**
 * Rebuild — Home's people cards: the owner, players who need you (holdouts, trade requests,
 * promises), job offers after a firing, and the practice / online doors.
 * (The news ticker became Home's "Around the league" list and the ways to play moved to
 * hub-game.tsx in the Dec 2026 redesign.)
 */
import { Link } from "@tanstack/react-router";
import { ChevronRight, Megaphone, Play, Swords } from "lucide-react";
import { toast } from "sonner";
import { fmtMoney } from "@/lib/rebuild/contracts";
import { ordinal } from "@/lib/rebuild/hq";
import { expectedWins, goalFor, GOAL_LABEL, goalMet, securityLabel, strengthRanks, takeJob } from "@/lib/rebuild/owner";
import { answerDemand, answerHoldout, holdoutDeal, PROMISE_LABEL, traitsOf, TRAIT_LABEL, trustLabel, trustOf } from "@/lib/rebuild/people";
import { phaseOf } from "@/lib/rebuild/phase";
import { rosterOf, standings, teamOverall, type RebuildSave } from "@/lib/rebuild/season";
import { TeamMark, Toggle, recordText } from "./kit";
import { encodeDeal } from "./deal";
import { Plate, Section } from "./ui";

type Update = (fn: (s: RebuildSave) => void) => void;

/** The owner: job security as a dial with the firing line marked, this season's goal, and the last seasons in the job. */
export function OwnerCard({ save, update }: { save: RebuildSave; update: Update }) {
  const job = save.job;
  if (!job || job.fired) return null;
  const ph = phaseOf(save);
  const rank = save.preRank?.[save.team] ?? 16;
  const r = standings(save)[save.team];
  const games = r ? r.w + r.l + r.ties : 0;
  const met = games > 0 && goalMet(save, job.goal);
  const sec = job.sec;
  const firstYear = save.season <= job.since && !save.off;
  const canFire = save.settings.firing && !save.settings.sandbox;
  // The season is filed and the next goal isn't set until Week 1.
  const between = ph.kind === "offseason" || (ph.kind === "wrapup" && !!save.off);
  const nowRank = between ? (strengthRanks(save)[save.team] ?? 16) : rank;
  const tone = sec >= 50 ? "var(--success)" : sec >= 30 ? "var(--warning)" : "var(--destructive)";
  return (
    <Section title="The owner">
      <div className="flex items-end gap-3">
        <div className="rb-num text-[3.2rem]" style={{ color: tone }}>
          {sec}
        </div>
        <div className="min-w-0 flex-1 pb-1">
          <div className="text-sm font-semibold">Job security · {securityLabel(sec).toLowerCase()}</div>
          <div className="text-xs text-muted-foreground">{firstYear ? "First season in the job: you can't be fired this year." : canFire ? "Below 15 after a season and you're fired." : "Firing is off."}</div>
        </div>
      </div>
      {/* 0–100 with the firing line at 15. */}
      <div className="relative mt-2 h-1.5 bg-surface-2" role="img" aria-label={`Job security ${sec} of 100`}>
        <i className="absolute inset-y-0 left-0" style={{ width: `${Math.max(0, Math.min(100, sec))}%`, background: tone }} />
        {canFire && <i className="absolute -top-1 h-3.5 w-0.5 bg-destructive" style={{ left: "15%" }} />}
      </div>
      {canFire && <div className="mt-1 pl-[15%] text-[10px] font-semibold text-destructive">15 · fired</div>}

      {between ? (
        // Between seasons the next goal isn't set yet: it comes from where the roster ranks at Week 1.
        <div className="rb-edge mt-3 bg-surface px-3 py-2.5">
          <div className="text-[11px] font-semibold text-muted-foreground">{ph.leagueYear} goal · set at Week 1</div>
          <div className="font-display text-xl leading-tight">On pace for: {GOAL_LABEL[goalFor(nowRank)]}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Your roster ranks {ordinal(nowRank)} today, which would mean about {Math.round(expectedWins(nowRank))} wins expected. Every move before Week 1 changes it.
          </div>
        </div>
      ) : (
        <div className="rb-edge mt-3 bg-surface px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-semibold text-muted-foreground">{ph.played} goal</span>
            {games > 0 && <span className={`text-xs font-semibold ${met ? "text-success" : "text-muted-foreground"}`}>{met ? "Met" : "Not yet"}</span>}
          </div>
          <div className="font-display text-xl leading-tight">{GOAL_LABEL[job.goal]}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Your roster ranked {ordinal(rank)} before the season, so the owner expects about {Math.round(expectedWins(rank))} wins.
          </div>
        </div>
      )}
      {job.hist.length > 0 && (
        <div className="rb-list mt-2 text-xs">
          {job.hist
            .slice(-3)
            .reverse()
            .map((h) => (
              <div key={h.s} className="flex items-center gap-2 py-1.5">
                <span className="w-9 shrink-0 font-semibold tabular-nums">{h.s}</span>
                <span className="w-10 shrink-0 tabular-nums">{recordText(h.w, h.l, 0)}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{GOAL_LABEL[h.goal]}</span>
                <span className={`shrink-0 font-semibold ${h.met ? "text-success" : "text-destructive"}`}>{h.met ? "Met" : "Missed"}</span>
                <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">{h.sec}</span>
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
    </Section>
  );
}

export function JobOffers({ save, update }: { save: RebuildSave; update: Update }) {
  const f = save.job?.fired;
  if (!f) return null;
  const last = save.history[save.history.length - 1];
  return (
    <section className="rb-sec">
      <div className="border-l-[3px] border-destructive bg-surface px-3 py-3">
        <div className="font-display text-2xl leading-none text-destructive">You've been fired</div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          The {save.teams[f.from]?.nick} owner made a change. Three teams want to talk. Pick one: you run that team from here, same league, same save.
        </p>
      </div>
      <div className="rb-list mt-1">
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
              className="flex w-full items-center gap-3 py-2.5 text-left active:bg-surface-2/60"
            >
              <TeamMark team={save.teams[t]} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{save.teams[t]?.n}</span>
                <span className="block text-xs text-muted-foreground">{row ? `${recordText(row.w, row.l, row.ties)} last season` : "No record yet"}</span>
              </span>
              <Plate v={o.ovr} />
              <span className="shrink-0 text-sm font-semibold text-primary">Take the job</span>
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
    <Section title="Your players need you">
      <div className="space-y-2">
        {holdouts.map((p) => {
          const deal = holdoutDeal(save, p);
          return (
            <div key={p.id} className="rb-alert !block" data-tone="warn">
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
          <div key={p.id} className="rb-alert !block" data-tone="bad">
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
          <button key={`${pr.id}-${pr.kind}`} type="button" onClick={() => openPlayer(pr.id)} className="rb-alert text-sm" data-tone="team">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">Promise to {p!.n}:</span> {PROMISE_LABEL[pr.kind].toLowerCase()}
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </Section>
  );
}

function Act({ label, onClick, primary, disabled }: { label: string; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`min-h-10 rounded px-2 py-1.5 text-xs font-semibold disabled:opacity-50 ${primary ? "bg-primary text-primary-foreground" : "border border-border bg-background"}`}>
      {label}
    </button>
  );
}

/** Jump In (playable football) outside your season: the practice field and online head-to-head. */
export function JumpInCard({ onOpen }: { onOpen: () => void }) {
  const row = "flex min-h-12 min-w-0 items-center gap-2.5 py-2 text-left active:opacity-70";
  return (
    <Section title="Off the schedule">
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onOpen} className={row}>
          <Play className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Practice field</span>
            <span className="block truncate text-[11px] text-muted-foreground">Jump In · nothing counts</span>
          </span>
        </button>
        <Link to="/rebuild/online" className={row}>
          <Swords className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Play online</span>
            <span className="block truncate text-[11px] text-muted-foreground">Head to head</span>
          </span>
        </Link>
      </div>
    </Section>
  );
}
