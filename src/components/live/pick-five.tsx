import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Gamepad2, Lock, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { bbTone } from "@/lib/bb-score";
import { myPickEntryQuery, pickCandidatesQuery } from "@/lib/daily-picks-queries";
import { saveMyPicks } from "@/lib/daily-picks.functions";
import { useAuth } from "@/lib/auth";
import { startEventLabel, type SportKey } from "@/lib/sports-config";

const LIMIT = 5;

function niceStart(iso: string | null) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/**
 * Pick five players you think will go off today. Each pick locks when that
 * player's game starts, and the day's score is the sum of their BB Scores.
 */
export function PickFive({ sport, date }: { sport: SportKey; date: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const candidates = useQuery(pickCandidatesQuery(sport, date));
  const entry = useQuery(myPickEntryQuery(sport, date, Boolean(user)));
  const [busy, setBusy] = useState<string | null>(null);

  const picked = useMemo(
    () => new Map((entry.data?.entry.selections ?? []).map((s) => [s.athleteId, s])),
    [entry.data],
  );
  const rows = candidates.data?.candidates ?? [];
  const total = entry.data?.entry.total ?? 0;

  const toggle = async (candidate: (typeof rows)[number]) => {
    if (!user) return;
    const current = [...picked.values()];
    const exists = picked.has(candidate.athleteId);
    if (!exists && current.length >= LIMIT) {
      toast.error(`You already have ${LIMIT} picks. Tap one to swap it out.`);
      return;
    }
    const next = exists
      ? current.filter((s) => s.athleteId !== candidate.athleteId)
      : [...current, candidate];

    setBusy(candidate.athleteId);
    try {
      const res = await saveMyPicks({
        data: {
          sport,
          date,
          picks: next.map((p) => ({
            athleteId: p.athleteId,
            name: p.name,
            team: p.team,
            position: p.position,
            gameId: p.gameId,
          })),
        },
      });
      if (!res.ok) toast.error(res.message ?? "Couldn't save that pick.");
      await queryClient.invalidateQueries({ queryKey: ["my-pick-entry", sport, date] });
    } catch {
      toast.error("Couldn't save that pick.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="panel overflow-hidden p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            <Gamepad2 className="h-3.5 w-3.5" /> Pick 5
          </p>
          <h2 className="mt-0.5 text-xl uppercase leading-none">Five who go off</h2>
        </div>
        <Link to="/live/leaderboard" className="text-[11px] font-semibold text-primary">
          Leaderboard
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-2 px-3 py-3 text-sm text-muted-foreground">
          No players to pick on this day. Try the calendar for the next slate.
        </p>
      ) : (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {rows.slice(0, 30).map((candidate) => {
            const mine = picked.get(candidate.athleteId);
            const isPicked = Boolean(mine);
            return (
              <button
                key={candidate.athleteId}
                type="button"
                disabled={busy !== null || (candidate.locked && !isPicked)}
                onClick={() => toggle(candidate)}
                className={`min-h-[94px] w-[140px] shrink-0 rounded-xl border p-2 text-left disabled:opacity-60 ${
                  isPicked ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2/70"
                }`}
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <img
                    src={candidate.headshot}
                    alt=""
                    loading="lazy"
                    className="h-8 w-8 rounded-full bg-surface-2 object-cover"
                    onError={(event) => {
                      event.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{candidate.name}</span>
                  {isPicked && <Star className="h-3.5 w-3.5 shrink-0 fill-primary text-primary" />}
                </div>
                <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                  {candidate.team} {candidate.position ? `· ${candidate.position}` : ""} · {candidate.matchup}
                </p>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                  {candidate.locked ? (
                    <>
                      <Lock className="h-3 w-3" /> Locked
                    </>
                  ) : (
                    <>
                      {startEventLabel(sport)} {niceStart(candidate.startTime)}
                    </>
                  )}
                </p>
                {mine?.score != null ? (
                  <span
                    className={`mt-1 inline-block rounded-md border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${bbTone(mine.score)}`}
                  >
                    {mine.score}
                  </span>
                ) : candidate.averageScore != null ? (
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    avg {candidate.averageScore}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {user ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          {picked.size}/{LIMIT} locked in{total ? ` · today's score ${total}` : ""}. Picks lock at each
          player's start time.
        </p>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary">
            Sign in
          </Link>{" "}
          to make your picks and get on the board.
        </p>
      )}
    </section>
  );
}
