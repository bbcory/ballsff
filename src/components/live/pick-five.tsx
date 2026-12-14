import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Lock, Search, UserRoundPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FeedSection } from "@/components/live/live-feed-ui";
import { BBScoreInfo } from "@/components/live/bb-score-info";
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
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [position, setPosition] = useState("ALL");

  const picked = useMemo(
    () => new Map((entry.data?.entry.selections ?? []).map((s) => [s.athleteId, s])),
    [entry.data],
  );
  const rows = candidates.data?.candidates ?? [];
  const positions = useMemo(() => {
    const seen = new Map<string, number>();
    for (const row of rows) {
      const pos = (row.position ?? "").toUpperCase();
      if (!pos) continue;
      seen.set(pos, (seen.get(pos) ?? 0) + 1);
    }
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([pos]) => pos);
  }, [rows]);
  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((candidate) => {
      if (position !== "ALL" && (candidate.position ?? "").toUpperCase() !== position) return false;
      if (!term) return true;
      return `${candidate.name} ${candidate.team} ${candidate.position}`.toLowerCase().includes(term);
    });
  }, [rows, search, position]);
  const total = entry.data?.entry.total ?? 0;
  const selected = [...picked.values()];

  const toggle = async (candidate: (typeof rows)[number]) => {
    if (!user) {
      toast.info("Sign in to make your Pick Five.");
      return;
    }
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
    const queryKey = ["my-pick-entry", sport, date];
    const previous = entry.data;
    queryClient.setQueryData(queryKey, {
      entry: {
        date,
        sport,
        total,
        scoredAt: entry.data?.entry.scoredAt ?? null,
        selections: next.map((pick) => ({
          athleteId: pick.athleteId,
          name: pick.name,
          team: pick.team,
          position: pick.position,
          gameId: pick.gameId,
          startTime: pick.startTime,
          score: "score" in pick ? pick.score : null,
        })),
      },
    });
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
      if (!res.ok) {
        queryClient.setQueryData(queryKey, previous);
        toast.error(res.message ?? "Couldn't save that player.");
      } else {
        queryClient.setQueryData(queryKey, { entry: res.entry });
      }
    } catch {
      queryClient.setQueryData(queryKey, previous);
      toast.error("Couldn't save that player.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <FeedSection
      title="Who goes off today?"
      action={<Link to="/live/leaderboard">Leaderboard</Link>}
    >
      <div className="flex items-center gap-2 border-y border-border/60 bg-surface-2/35 px-2 py-2">
        <div className="grid min-w-0 flex-1 grid-cols-5 gap-1">
          {Array.from({ length: LIMIT }, (_, index) => {
            const pick = selected[index];
            const candidate = pick ? rows.find((row) => row.athleteId === pick.athleteId) : undefined;
            return (
              <div key={pick?.athleteId ?? `empty-${index}`} className="min-w-0 text-center">
                <div className={`mx-auto flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border ${pick ? "border-primary/50 bg-primary/10" : "border-border bg-muted/50"}`}>
                  {candidate?.headshot ? (
                    <img loading="lazy" decoding="async" src={candidate.headshot} alt="" className="h-full w-full object-cover" />
                  ) : pick ? (
                    <span className="text-[9px] font-semibold">{pick.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</span>
                  ) : (
                    <UserRoundPlus className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </div>
                <p className="mt-1 truncate text-[9px] font-semibold">{pick?.name.split(" ").at(-1) ?? "Empty"}</p>
                {pick?.score != null ? <span className={`text-[9px] font-bold ${bbTone(pick.score)}`}>{pick.score}</span> : null}
              </div>
            );
          })}
        </div>
        <Button size="sm" onClick={() => setPickerOpen(true)} disabled={candidates.isLoading || rows.length === 0}>
          {picked.size ? "Edit" : "Pick"}
        </Button>
      </div>
      <div className="mt-1.5 flex items-center gap-0.5 px-0.5 text-[11px] text-muted-foreground">
        <p className="min-w-0 flex-1">
          Choose five players. Their final BB Scores combine for your daily total
          {total ? ` · ${total} points so far` : ""}.
        </p>
        <BBScoreInfo className="shrink-0" />
      </div>

      {!user ? (
        <p className="mt-1 text-[11px] text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary">Sign in</Link> to make your five.
        </p>
      ) : rows.length === 0 && !candidates.isLoading ? (
        <p className="mt-1 text-[11px] text-muted-foreground">No players are available on this slate yet.</p>
      ) : null}

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="top-auto bottom-0 max-h-[88dvh] w-full max-w-none translate-y-0 overflow-hidden rounded-t-xl border-x-0 border-b-0 p-0 sm:left-1/2 sm:top-1/2 sm:max-w-lg sm:-translate-y-1/2 sm:rounded-lg sm:border">
          <DialogHeader className="border-b border-border px-4 pb-3 pt-4 text-left">
            <DialogTitle>Pick your five</DialogTitle>
            <DialogDescription>
              {picked.size}/{LIMIT} selected · each player locks when their game starts
            </DialogDescription>
          </DialogHeader>
          <div className="px-3 pt-2">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search players or teams" className="h-9 pl-8 text-sm" />
            </label>
            {positions.length > 1 ? (
              <div className="-mx-3 mt-2 flex gap-1 overflow-x-auto px-3 pb-1">
                {["ALL", ...positions].map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase ${position === pos ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}
                  >
                    {pos === "ALL" ? "All" : pos}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,var(--safe-bottom))]">
            {visibleRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No players match that search.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border/60 border-y border-border/60">
                {visibleRows.map((candidate) => {
                  const mine = picked.get(candidate.athleteId);
                  const isPicked = Boolean(mine);
                  return (
                    <li key={candidate.athleteId}>
                      <button
                        type="button"
                        disabled={busy !== null || (candidate.locked && !isPicked)}
                        onClick={() => void toggle(candidate)}
                        className={`flex min-h-14 w-full items-center gap-2 px-1 py-2 text-left disabled:opacity-50 ${isPicked ? "bg-primary/10" : ""}`}
                      >
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-muted">
                          {candidate.headshot ? <img decoding="async" src={candidate.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
                        </div>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            {candidate.rank != null ? (
                              <span className="shrink-0 rounded bg-muted px-1 text-[9px] font-bold text-muted-foreground">#{candidate.rank}</span>
                            ) : null}
                            <span className="min-w-0 truncate text-[13px] font-semibold">{candidate.name}</span>
                          </span>
                          <span className="block truncate text-[10px] uppercase text-muted-foreground">{candidate.team} {candidate.position ? `· ${candidate.position}` : ""} · {candidate.matchup}</span>
                          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            {candidate.locked ? <><Lock className="h-3 w-3" /> Locked</> : `${startEventLabel(sport)} ${niceStart(candidate.startTime)}`}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          {mine?.score != null ? <span className={`block text-[12px] font-bold ${bbTone(mine.score)}`}>{mine.score}</span> : candidate.averageScore != null ? <span className="block text-[10px] text-muted-foreground">avg {candidate.averageScore}</span> : null}
                          <span className={`mt-1 flex h-6 w-6 items-center justify-center rounded-full border ${isPicked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                            {isPicked ? <Check className="h-3.5 w-3.5" /> : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </FeedSection>
  );
}
