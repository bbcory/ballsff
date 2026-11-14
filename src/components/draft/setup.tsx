/** Pre-draft state: order, rounds, clock — folded into the room itself. */
import { askConfirm } from "@/components/confirm-host";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { applyLatestReveal, runDraftOrderLottery } from "@/lib/draft-reveal.functions";
import { ReplayRevealButton, useLatestReveal } from "@/components/draft/order-reveal";
import { PickSwapButton } from "@/components/draft/pick-swap";
import { ClockPicker, RoundsStepper } from "@/components/league/clock-picker";

import { useActiveLeague } from "@/lib/active-league";
import { leagueSettingsQuery, teamOwnersQuery } from "@/lib/engine-queries";

import type { DraftRoomTeam } from "@/lib/draft-room.functions";

import { SLOW_CLOCK_SECONDS, clockLabel, clockPlanLabel, lateClockOf } from "@/lib/draft-rules";
import { countdownText, draftTimeLabel } from "@/lib/draft-schedule";
import { useNow } from "@/components/draft/draft-time-card";
import { minDraftRounds, rosterSize } from "@/lib/league-settings";

const BID_SECONDS_CHOICES = [10, 15, 20, 30, 45, 60];

export type DraftStartOptions = { auction: { budget: number } | null };

export function DraftSetup({
  teams,
  isCommish,
  isDynasty,
  myTeamId,
  onStart,
  onSetOrder,
  onStartRookie,
  starting,
  allowAuction = false,
}: {
  /** Football leagues can run an auction instead of a snake. */
  allowAuction?: boolean;
  teams: DraftRoomTeam[];
  isCommish: boolean;
  isDynasty: boolean;
  myTeamId: string | null;
  onStart: (rounds: number, seconds: number, options: DraftStartOptions) => void;
  onSetOrder: (teamIds: string[]) => void;
  onStartRookie: () => void;
  starting: boolean;
}) {
  const initial = [...teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99)).map((t) => t.id);
  const [order, setOrder] = useState<string[]>(initial);
  const [rounds, setRounds] = useState(15);
  const [seconds, setSeconds] = useState(90);
  const [format, setFormat] = useState<"snake" | "auction">("snake");
  const [budget, setBudget] = useState(200);
  const auction = allowAuction && format === "auction";

  const { activeLeagueId } = useActiveLeague();
  const { data: settingsData } = useQuery(leagueSettingsQuery(activeLeagueId));
  const st = settingsData?.settings;
  const dynastyStartup = st?.format === "dynasty" && !isDynasty;
  const spots = st ? rosterSize(st.slots) : 0;
  const taxi = st?.format === "dynasty" && st.dynasty.taxiEnabled ? st.dynasty.taxiSize : 0;
  // A startup draft must fill every starter and bench spot (IR and taxi don't count).
  const minRounds = st && !isDynasty ? minDraftRounds(st.slots) : 1;
  // Start from the league's saved draft rules instead of fixed numbers.
  useEffect(() => {
    const d = settingsData?.settings?.draft;
    if (!d) return;
    setRounds(Math.max(isDynasty ? 1 : minDraftRounds(settingsData.settings.slots), d.rounds));
    setSeconds(d.seconds_per_pick);
  }, [settingsData]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setOrder(initial), [teams]); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = new Map(teams.map((t) => [t.id, t]));
  const owners = useQuery(teamOwnersQuery(activeLeagueId ?? null));
  const ownerName = new Map((owners.data?.teams ?? []).map((t) => [t.id, t.ownerName]));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...order];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    setOrder(next);
    onSetOrder(next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
      <div className="panel p-3">
        <h2 className="font-display text-sm font-bold uppercase tracking-widest">Draft setup</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {isDynasty
            ? "Rookie drafts use your dynasty pick order. Start when everyone's ready."
            : isCommish
              ? "Set the order, pick the rounds and clock, then start the draft."
              : "The commissioner sets the order and starts the draft."}
        </p>

        {!isDynasty && st?.draft.scheduled_at && <DraftStartBanner at={st.draft.scheduled_at} auto={Boolean(st.draft.auto_start)} isCommish={isCommish} plan={`${Math.max(minRounds, st.draft.rounds)} rounds · ${clockPlanLabel(st.draft.seconds_per_pick, Math.max(minRounds, st.draft.rounds), st.draft.late_clock)}`} />}

        {isCommish && allowAuction && !isDynasty && (
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
            {(["snake", "auction"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFormat(f);
                  setSeconds(f === "auction" ? 20 : 90);
                }}
                className={`h-9 rounded-md text-xs font-bold uppercase tracking-wide ${format === f ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {f === "snake" ? "Snake" : "Auction"}
              </button>
            ))}
          </div>
        )}
        {auction && isCommish && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Every team gets the same budget. Teams take turns putting a player up for bid, and the highest bid when the clock runs out wins. "Rounds" is how many players each team ends up with.
          </p>
        )}

        {isCommish && !isDynasty && allowAuction && !auction && seconds >= SLOW_CLOCK_SECONDS && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Slow draft: the clock only runs 8 AM – 11 PM Eastern, so nobody is auto-picked overnight. Managers get an alert when they're up.
          </p>
        )}
        {isCommish && !isDynasty && dynastyStartup && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Startup draft: every player is available, rookies included. Your roster holds {spots} players{taxi > 0 ? ` plus ${taxi} taxi spots` : ""}, so {spots + taxi} rounds fills every team{rounds > spots + taxi ? ` — ${rounds} rounds is more than a team can hold` : ""}.
          </p>
        )}
        {isCommish && (
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Rounds</span>
                {minRounds > 1 && <span className="block text-[11px] text-muted-foreground">At least {minRounds}: one per starter and bench spot.</span>}
              </span>
              <RoundsStepper min={minRounds} value={Math.max(minRounds, rounds)} onChange={setRounds} />
            </div>
            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{auction ? "Bid clock" : "Pick clock"}</span>
              {auction ? (
                <select
                  value={seconds}
                  onChange={(e) => setSeconds(Number(e.target.value))}
                  className="num h-10 w-full rounded-lg border border-border bg-surface-2 px-2 text-sm"
                >
                  {BID_SECONDS_CHOICES.map((s) => (
                    <option key={s} value={s}>
                      {clockLabel(s)}
                    </option>
                  ))}
                </select>
              ) : (
                <ClockPicker value={seconds} onChange={setSeconds} />
              )}
              {!auction && !isDynasty && lateClockOf(st?.draft.late_clock) && (
                <p className="text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">{clockPlanLabel(seconds, Math.max(minRounds, rounds), st?.draft.late_clock)}</span>. The later-rounds clock is set in League settings → Draft.
                </p>
              )}
            </div>
            {auction && (
              <label className="col-span-2 block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Budget per team ($)</span>
                <input
                  type="number"
                  min={Math.max(10, rounds)}
                  max={1000}
                  value={budget}
                  onChange={(e) => setBudget(Math.max(10, Math.min(1000, Number(e.target.value) || 200)))}
                  className="num h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm"
                />
              </label>
            )}
          </div>
        )}
      </div>

      {isDynasty && isCommish && (
        <button
          type="button"
          disabled={starting}
          onClick={onStartRookie}
          className="mt-3 h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50"
        >
          Start rookie draft
        </button>
      )}
      {isDynasty && !isCommish && (
        <p className="mt-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs text-muted-foreground">
          Rookie draft order follows traded picks automatically. The commissioner opens the room.
        </p>
      )}

      {isCommish && (
        <Link to="/league-settings" className="mt-3 block rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs font-semibold text-primary">
          {teams.length} teams — change league size, scoring and roster in League settings →
        </Link>
      )}

      {!isDynasty && isCommish && <LotteryCard teamCount={teams.length} currentOrder={initial} />}
      {!isDynasty && !isCommish && <div className="mt-3"><ReplayRevealButton /></div>}

      {!isDynasty && <PickSwapButton className="mt-3 w-full" />}

      <section className="mt-3">
        <h3 className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Draft order</h3>
        <ul className="overflow-hidden rounded-xl border border-border">
          {order.map((id, i) => {
            const team = byId.get(id);
            if (!team) return null;
            return (
              <li
                key={id}
                className={`flex items-center gap-2.5 border-b border-border bg-surface-2/40 px-3 py-2.5 last:border-b-0 ${
                  id === myTeamId ? "bg-primary/5" : ""
                }`}
              >
                <span className="num w-5 text-center text-sm font-bold text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{team.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{ownerName.get(id) ?? "Open team"}</span>
                </span>
                {id === myTeamId && (
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">You</span>
                )}
                {isCommish && (
                  <span className="flex shrink-0 flex-col">
                    <button
                      type="button"
                      onClick={() => move(i, -1)}
                      aria-label="Move up"
                      className="rounded p-0.5 text-muted-foreground active:bg-surface-2"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, 1)}
                      aria-label="Move down"
                      className="rounded p-0.5 text-muted-foreground active:bg-surface-2"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {!isDynasty && isCommish && (
        <button
          type="button"
          disabled={starting || order.length < 2}
          onClick={() => onStart(Math.max(minRounds, rounds), seconds, { auction: auction ? { budget } : null })}
          className="mt-4 h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-50"
        >
          {starting ? "Starting…" : auction ? "Start auction" : "Start draft"}
        </button>
      )}
    </div>
  );
}

function LotteryCard({ teamCount, currentOrder }: { teamCount: number; currentOrder: string[] }) {
  const { activeLeagueId } = useActiveLeague();
  const run = useServerFn(runDraftOrderLottery);
  const apply = useServerFn(applyLatestReveal);
  const latest = useLatestReveal();
  const drawn = latest.data?.kind === "draft" ? [...latest.data.entries].sort((a, b) => a.pick - b.pick).map((e) => e.teamId) : null;
  const mismatch = Boolean(drawn && drawn.length === currentOrder.length && drawn.some((id, i) => id !== currentOrder[i]));
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-3 rounded-xl border border-dynasty/50 bg-dynasty/5 p-3">
      <h3 className="font-display text-sm font-bold uppercase tracking-widest text-dynasty">Draft order lottery</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Equal odds — every team has a {teamCount ? Math.round(1000 / teamCount) / 10 : 0}% shot at #1. The whole league gets a live envelope reveal.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          disabled={busy || teamCount < 2}
          onClick={async () => {
            if (!(await askConfirm({ title: "Run the official lottery?", description: "This replaces the current draft order.", confirmLabel: "Run lottery" }))) return;
            setBusy(true);
            void run({ data: { leagueId: activeLeagueId! } })
              .then(() => {
                toast.success("Order drawn — the reveal is live for everyone.");
                void qc.invalidateQueries();
              })
              .catch((e: Error) => toast.error(e.message))
              .finally(() => setBusy(false));
          }}
          className="h-10 flex-1 rounded-xl bg-dynasty text-xs font-bold uppercase tracking-widest text-background disabled:opacity-50"
        >
          {busy ? "Drawing…" : "Run live lottery"}
        </button>
        <ReplayRevealButton />
      </div>
      {mismatch && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-warning/50 bg-warning/5 p-2">
          <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">The draft order below doesn't match the last lottery.</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void apply({ data: { leagueId: activeLeagueId! } })
                .then(() => { toast.success("Draft order set to the lottery result."); void qc.invalidateQueries(); })
                .catch((e: Error) => toast.error(e.message))
                .finally(() => setBusy(false));
            }}
            className="h-9 shrink-0 rounded-lg bg-dynasty px-3 text-[11px] font-bold uppercase tracking-widest text-background disabled:opacity-50"
          >
            Use lottery order
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * When the draft starts, on the setup screen: a countdown when it starts by itself, or a
 * clear note once the time has passed (the auto-start only fires within 30 minutes).
 */
function DraftStartBanner({ at, auto, isCommish, plan }: { at: string; auto: boolean; isCommish: boolean; plan: string }) {
  const atMs = Date.parse(at);
  const now = useNow(Number.isFinite(atMs) ? atMs : null);
  if (!Number.isFinite(atMs)) return null;
  const left = atMs - now;
  const when = draftTimeLabel(at);
  const missed = left < -30 * 60_000;
  return (
    <div className={`mt-3 rounded-xl border px-3 py-2.5 ${missed ? "border-warning/50 bg-warning/10" : "border-primary/40 bg-primary/10"}`}>
      {missed ? (
        <>
          <p className="text-sm font-bold text-warning">The draft time ({when}) has passed</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{isCommish ? "Set a new time in League settings → Draft to start it automatically, or press Start below to start now." : "Waiting for the commissioner to start it or set a new time."}</p>
        </>
      ) : left > 0 ? (
        <>
          <p className="text-sm font-bold">{auto ? "Starts automatically" : "Draft time"} · {when}</p>
          <p className="num mt-0.5 text-[12px] font-semibold text-primary">in {countdownText(left)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{auto ? `Everyone in the app is brought here when it starts. It uses League settings: ${plan}.${isCommish ? " The choices below are only for starting it yourself now." : ""}` : isCommish ? "You start it when everyone's here. Turn on Start automatically in League settings → Draft to have it start on time by itself." : "The commissioner starts it."}</p>
        </>
      ) : (
        <>
          <p className="text-sm font-bold">{auto ? "Starting now…" : "It's draft time"}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{auto ? "The draft is starting. This screen switches to the draft in a few seconds." : isCommish ? "Press Start below when everyone's here." : "Waiting for the commissioner to start it."}</p>
        </>
      )}
    </div>
  );
}

