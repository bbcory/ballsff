import { haptic } from "@/lib/haptics";
import { timeSave } from "@/lib/speed-marks";
import { useEffect, useMemo, useState } from "react";
import { packageValue } from "@/lib/trade-engine";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InjuryTag, PlayerHead, PosChip } from "@/components/draft/shared";
import { PickSlotChip, slotText, usePickSlots } from "@/components/dynasty/pick-slot-chip";
import { proposeLeagueTrade } from "@/lib/engine.functions";
import { gradeTrade } from "@/lib/trade.functions";
import { suggestPackagesFn } from "@/lib/trade-block.functions";
import { logAction } from "@/lib/activity";
import type { LineupImpact, TradeGrade, TradePlayerValue } from "@/lib/trade-value";
import type { PackageSuggestion, TradeHubData } from "@/lib/trade-block-types";
import { ValueGrade } from "./value-grade";
import { useTradeOfferDisplay } from "@/lib/trade-offer-display";
import { ManagerLink } from "@/components/account/manager-link";

export interface OfferDraft {
  otherTeam: string;
  send: string[];
  receive: string[];
  sendPicks: string[];
  receivePicks: string[];
}

export const emptyDraft: OfferDraft = {
  otherTeam: "",
  send: [],
  receive: [],
  sendPicks: [],
  receivePicks: [],
};

type WorkspaceProps = {
  leagueId: string;
  hub: TradeHubData;
  teamA: string;
  teamB: string;
  sideA: string[];
  sideB: string[];
  picksA?: string[];
  picksB?: string[];
  onTeamAChange?: (teamId: string) => void;
  onTeamBChange: (teamId: string) => void;
  onSideAChange: (ids: string[]) => void;
  onSideBChange: (ids: string[]) => void;
  onPicksAChange?: (ids: string[]) => void;
  onPicksBChange?: (ids: string[]) => void;
  lockTeamA?: boolean;
  allowProposal?: boolean;
  /** The Trade Calculator: always shows the grade, whatever the trade-offer switches say. */
  alwaysGrade?: boolean;
  onSent?: () => void;
};

function playerValue(hub: TradeHubData, id: string) {
  return hub.players.find((player) => player.playerId === id)?.value ?? 0;
}

function teamName(hub: TradeHubData, id: string) {
  return hub.teams.find((team) => team.id === id)?.name ?? "Team";
}

/** Same consolidation-aware package math the server grades with (trade-engine). */
function packageTotal(hub: TradeHubData, ids: string[]) {
  return packageValue(ids.map((id) => playerValue(hub, id)));
}

function packagePieces(ids: string[], picks: string[]) {
  return ids.length + picks.length;
}

function contributionLabel(value: number, total: number) {
  if (value <= 0 || total <= 0) return null;
  const share = value / total;
  if (share >= 0.55) return "Primary driver";
  if (share >= 0.25) return "Major share";
  return "Supporting value";
}

export function TradeWorkspace({
  leagueId,
  hub,
  teamA,
  teamB,
  sideA,
  sideB,
  picksA = [],
  picksB = [],
  onTeamAChange,
  onTeamBChange,
  onSideAChange,
  onSideBChange,
  onPicksAChange,
  onPicksBChange,
  lockTeamA = false,
  allowProposal = true,
  alwaysGrade = false,
  onSent,
}: WorkspaceProps) {
  const qc = useQueryClient();
  const gradeFn = useServerFn(gradeTrade);
  const propose = useServerFn(proposeLeagueTrade);
  const suggest = useServerFn(suggestPackagesFn);
  const [searchA, setSearchA] = useState("");
  const [searchB, setSearchB] = useState("");
  const [positionA, setPositionA] = useState("ALL");
  const [positionB, setPositionB] = useState("ALL");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [ideas, setIdeas] = useState<PackageSuggestion[]>([]);
  const [openPlayer, setOpenPlayer] = useState<string | null>(null);
  // Phone: one roster at a time, and the verdict + send live in a review sheet.
  const [active, setActive] = useState<"a" | "b">("a");
  const [review, setReview] = useState(false);

  const bothPlayers = sideA.length > 0 && sideB.length > 0;
  const totalA = packageTotal(hub, sideA);
  const totalB = packageTotal(hub, sideB);
  const myTeamId = hub.myTeamId;
  const userIsA = Boolean(myTeamId && teamA === myTeamId);
  const userIsB = Boolean(myTeamId && teamB === myTeamId);
  const canPropose = Boolean(allowProposal && myTeamId && (userIsA || userIsB));
  const completePackage = packagePieces(sideA, picksA) > 0 && packagePieces(sideB, picksB) > 0;
  // Site admin can hide the grade while building a real offer (Admin → App features → Trade offers),
  // so the Trade Calculator stays the place to judge a deal. The calculator itself (no proposal) always grades.
  const display = useTradeOfferDisplay();
  const hideGrade = canPropose && !alwaysGrade && !display.builderGrade;

  const gradeQuery = useQuery({
    queryKey: ["trade-workspace-grade", leagueId, teamA, teamB, sideA, sideB, picksA, picksB],
    queryFn: () =>
      gradeFn({ data: { leagueId, teamAId: teamA, teamBId: teamB, sendA: sideA, sendB: sideB, picksA, picksB } }),
    enabled: Boolean(teamA && teamB && teamA !== teamB && completePackage && !hideGrade),
    staleTime: 60_000,
  });
  const grade = hideGrade ? undefined : gradeQuery.data;

  useEffect(() => {
    if (!myTeamId || !userIsA || sideB.length === 0 || hideGrade) {
      setIdeas([]);
      return;
    }
    const gap = Math.round((totalB - totalA) * 10) / 10;
    if (gap <= 1) {
      setIdeas([]);
      return;
    }
    let active = true;
    void suggest({ data: { leagueId, myTeamId, wantValue: gap, excludeIds: sideA } })
      .then((result) => {
        if (active) setIdeas(result.options);
      })
      .catch(() => {
        if (active) setIdeas([]);
      });
    return () => {
      active = false;
    };
  }, [leagueId, myTeamId, sideA, sideB, suggest, totalA, totalB, userIsA, hideGrade]);

  const reset = () => {
    onSideAChange([]);
    onSideBChange([]);
    onPicksAChange?.([]);
    onPicksBChange?.([]);
    setNote("");
    setOpenPlayer(null);
  };

  async function sendOffer() {
    if (!myTeamId || !canPropose || !completePackage) return;
    const fromIsA = teamA === myTeamId;
    setBusy(true);
    try {
      await timeSave("Trade offer", propose({
        data: {
          leagueId,
          fromTeamId: myTeamId,
          toTeamId: fromIsA ? teamB : teamA,
          sendPlayerIds: fromIsA ? sideA : sideB,
          receivePlayerIds: fromIsA ? sideB : sideA,
          sendPickIds: fromIsA ? picksA : picksB,
          receivePickIds: fromIsA ? picksB : picksA,
          note,
        },
      }));
      logAction("Trade proposed");
      haptic("success");
      toast.success("Offer sent");
      setReview(false);
      reset();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["engine", "trades", leagueId] }),
        qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] }),
      ]);
      onSent?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send that offer.");
    } finally {
      setBusy(false);
    }
  }

  const sides = [
    {
      key: "a" as const,
      teamId: teamA,
      otherTeamId: teamB,
      ids: sideA,
      picks: picksA,
      search: searchA,
      position: positionA,
      setTeam: onTeamAChange,
      setIds: onSideAChange,
      setPicks: onPicksAChange,
      setSearch: setSearchA,
      setPosition: setPositionA,
      locked: lockTeamA,
    },
    {
      key: "b" as const,
      teamId: teamB,
      otherTeamId: teamA,
      ids: sideB,
      picks: picksB,
      search: searchB,
      position: positionB,
      setTeam: onTeamBChange,
      setIds: onSideBChange,
      setPicks: onPicksBChange,
      setSearch: setSearchB,
      setPosition: setPositionB,
      locked: false,
    },
  ];

  const mineKey = userIsB ? "b" : "a";
  const sideName = (key: "a" | "b") => (canPropose ? (key === mineKey ? "You give" : "You get") : teamName(hub, key === "a" ? teamA : teamB));
  const pieces = { a: packagePieces(sideA, picksA), b: packagePieces(sideB, picksB) };

  return (
    <div className="space-y-3">
      <DealStrip
        hub={hub}
        leagueId={leagueId}
        columns={sides.map((side) => ({
          key: side.key,
          title: sideName(side.key),
          team: teamName(hub, side.teamId),
          ids: side.ids,
          picks: side.picks,
          removePlayer: (id: string) => side.setIds(side.ids.filter((item) => item !== id)),
          removePick: (id: string) => side.setPicks?.(side.picks.filter((item) => item !== id)),
        }))}
        onReset={reset}
      />

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-1 p-1 md:hidden">
        {sides.map((side) => (
          <button
            key={side.key}
            type="button"
            onClick={() => setActive(side.key)}
            className={`flex h-11 min-w-0 flex-col items-center justify-center rounded-lg px-2 ${active === side.key ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            <span className="max-w-full truncate text-[12px] font-bold leading-tight">{teamName(hub, side.teamId)}</span>
            <span className="text-[9px] font-semibold uppercase tracking-wide opacity-80">{sideName(side.key)} · {pieces[side.key]}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {sides.map(({ key: sideKey, ...side }) => (
          <div key={sideKey} className={active === sideKey ? "" : "hidden md:block"}>
            <RosterSelector hub={hub} leagueId={leagueId} showGrades={!hideGrade} {...side} />
          </div>
        ))}
      </div>

      {ideas.length > 0 && (
        <section className="rounded-lg border border-primary/35 bg-primary/[0.06] p-3">
          <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Packages that balance it
          </h2>
          <div className="space-y-1.5">
            {ideas.map((idea) => (
              <Button
                key={idea.playerIds.join("|")}
                type="button"
                variant="outline"
                className="h-auto w-full justify-between px-2.5 py-2"
                onClick={() => onSideAChange([...new Set([...sideA, ...idea.playerIds])])}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {idea.playerIds.slice(0, 3).map((id) => {
                    const player = hub.players.find((item) => item.playerId === id);
                    return player ? (
                      <PlayerHead
                        key={id}
                        name={player.name}
                        headshot={player.headshot}
                        position={player.position}
                        nflTeam={player.nflTeam}
                        size={26}
                        round
                      />
                    ) : null;
                  })}
                  <span className="truncate text-xs">{idea.names.join(" + ")}</span>
                </span>
                <span className="shrink-0 text-[9px] uppercase text-muted-foreground">
                  {idea.label}
                </span>
              </Button>
            ))}
          </div>
        </section>
      )}

      {/* Always in reach: what's in the deal and the way to the verdict. */}
      <div className="sticky bottom-2 z-20">
        <div className="flex items-center gap-2 rounded-2xl border border-primary/40 bg-surface-1/95 p-2 shadow-lg backdrop-blur">
          <div className="min-w-0 flex-1 pl-1">
            <p className="truncate text-[12px] font-bold">
              {sideName("a")} {pieces.a} · {sideName("b")} {pieces.b}
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              {!completePackage ? "Add at least one player or pick on each side." : hideGrade ? "Ready to review." : gradeQuery.isFetching ? "Grading the deal…" : grade ? grade.analysis.summary : "Ready to review."}
            </p>
          </div>
          <Button className="h-11 shrink-0 px-4" disabled={!completePackage} onClick={() => setReview(true)}>
            {canPropose ? "Review offer" : "See the grade"}
          </Button>
        </div>
      </div>

      <Sheet open={review} onOpenChange={setReview}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-2xl px-3 pb-[calc(var(--safe-bottom)+1rem)]">
          <SheetHeader className="mb-2 text-left">
            <SheetTitle className="text-base">{canPropose ? "Review your offer" : "Trade grade"}</SheetTitle>
          </SheetHeader>
          <div className="space-y-3">
            <PackageSummary
              hub={hub}
              teamA={teamA}
              teamB={teamB}
              sideA={sideA}
              sideB={sideB}
              picksA={picksA}
              picksB={picksB}
              grade={grade}
              loading={!hideGrade && gradeQuery.isFetching}
              hideGrade={hideGrade}
              onRemoveA={(id) => onSideAChange(sideA.filter((item) => item !== id))}
              onRemoveB={(id) => onSideBChange(sideB.filter((item) => item !== id))}
              onReset={() => { setReview(false); reset(); }}
            />
            {canPropose && (
              <section className="rounded-lg border border-primary/40 bg-surface-1 p-3">
                <p className="text-[11px] text-muted-foreground">The offer goes to {teamName(hub, userIsA ? teamB : teamA)}.</p>
                <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a note (optional)" className="mt-2 h-10 bg-surface-2" />
                <Button className="mt-2 h-12 w-full" disabled={busy || !completePackage} onClick={() => void sendOffer()}>
                  <Send className="mr-1.5 h-4 w-4" />
                  {busy ? "Sending…" : "Send offer"}
                </Button>
              </section>
            )}
            {grade && completePackage && <TradeAnalysis grade={grade} openPlayer={openPlayer} setOpenPlayer={setOpenPlayer} />}
            {hideGrade && (
              <p className="rounded-lg border border-border bg-surface-1 px-3 py-2.5 text-center text-[11px] text-muted-foreground">
                Want to know who wins it? Run it through the Trade Calculator first.
              </p>
            )}
            {!hideGrade && <details className="rounded-lg border border-border bg-surface-1">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between px-3 text-xs font-semibold [&::-webkit-details-marker]:hidden">
                How this grade works <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </summary>
              <p className="border-t border-border px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
                The grade uses this league's scoring, rest-of-season projections, replacement value, your rankings, public market context, and the players who would actually enter each starting lineup. Each player receives a league-relative Value Grade from 1–99, with the league's most valuable player set at 99. Short-term starters, handcuffs and players returning from IR keep real value. Taking back extra players over the roster limit still accounts for whoever would have to be dropped.
              </p>
            </details>}
            {!canPropose && <p className="rounded-lg border border-border bg-surface-1 px-3 py-2.5 text-center text-[11px] text-muted-foreground">Comparison only. Include your team to turn this package into an offer.</p>}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** What's in the deal, small enough to stay above the rosters: two columns of removable chips. */
function DealStrip({ hub, leagueId, columns, onReset }: {
  hub: TradeHubData;
  leagueId: string | null;
  columns: { key: string; title: string; team: string; ids: string[]; picks: string[]; removePlayer: (id: string) => void; removePick: (id: string) => void }[];
  onReset: () => void;
}) {
  const any = columns.some((c) => c.ids.length + c.picks.length > 0);
  const slots = usePickSlots(leagueId);
  return (
    <section className="rounded-xl border border-border bg-surface-1 p-2">
      <div className="grid grid-cols-2 gap-2">
        {columns.map((c) => (
          <div key={c.key} className="min-w-0">
            <p className="truncate text-[9px] font-bold uppercase tracking-widest text-primary">{c.title}</p>
            <p className="truncate text-[11px] text-muted-foreground">{c.team}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {c.ids.map((id) => {
                const player = hub.players.find((item) => item.playerId === id);
                return (
                  <button key={id} type="button" onClick={() => c.removePlayer(id)} aria-label={`Remove ${player?.name ?? "player"}`} className="flex h-7 max-w-full items-center gap-1 rounded-full border border-primary/40 bg-primary/10 pl-2 pr-1.5 text-[11px] font-semibold">
                    <span className="truncate">{player?.name ?? "Player"}</span>
                    <X className="h-3 w-3 shrink-0 text-muted-foreground" />
                  </button>
                );
              })}
              {c.picks.map((id) => (
                <button key={id} type="button" onClick={() => c.removePick(id)} aria-label="Remove pick" className="flex h-7 max-w-full items-center gap-1 rounded-full border border-border bg-surface-2 pl-2 pr-1.5 text-[11px] font-semibold">
                  <span className="truncate">{hub.picks.find((pick) => pick.pickId === id)?.label ?? "Pick"}</span>
                  {slotText(slots.get(id)) && <span className="shrink-0 font-mono text-[10px] text-dynasty">{slotText(slots.get(id))}</span>}
                  <X className="h-3 w-3 shrink-0 text-muted-foreground" />
                </button>
              ))}
              {c.ids.length + c.picks.length === 0 && <span className="text-[11px] text-muted-foreground">Nothing yet</span>}
            </div>
          </div>
        ))}
      </div>
      {any && (
        <button type="button" onClick={onReset} className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          <RotateCcw className="h-3 w-3" /> Start over
        </button>
      )}
    </section>
  );
}

function PackageSummary({
  hub,
  teamA,
  teamB,
  sideA,
  sideB,
  picksA,
  picksB,
  grade,
  loading,
  onRemoveA,
  onRemoveB,
  onReset,
  hideGrade = false,
}: {
  hub: TradeHubData;
  teamA: string;
  teamB: string;
  sideA: string[];
  sideB: string[];
  picksA: string[];
  picksB: string[];
  grade: TradeGrade | undefined;
  loading: boolean;
  hideGrade?: boolean;
  onRemoveA: (id: string) => void;
  onRemoveB: (id: string) => void;
  onReset: () => void;
}) {
  const total = Math.max(
    1,
    (grade?.a.blended ?? packageTotal(hub, sideA)) + (grade?.b.blended ?? packageTotal(hub, sideB)),
  );
  const share = ((grade?.a.blended ?? packageTotal(hub, sideA)) / total) * 100;
  const verdict =
    !sideA.length || !sideB.length
      ? "Build both sides"
      : hideGrade
        ? "Your offer"
        : loading && !grade
        ? "Grading…"
        : grade
          ? grade.verdict
          : "Ready to grade";
  const favoredName = grade?.favors ? teamName(hub, grade.favors === "a" ? teamA : teamB) : null;
  const tone =
    !grade || grade.verdict === "Fair"
      ? "text-success"
      : grade.verdict === "Slight edge"
        ? "text-value-mid"
        : grade.verdict === "Clear win"
          ? "text-warning"
          : "text-destructive";
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface-1 shadow-sm">
      <div className="relative border-b border-border bg-[image:var(--gradient-trade-hq)] px-3 pb-3 pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{hideGrade ? "Trade" : "Trade verdict"}</p>
          <Button type="button" variant="ghost" size="icon" className="-mr-1 -mt-1 h-8 w-8" onClick={onReset} aria-label="Reset trade">
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
        <div className="text-center">
          <p className={`font-display uppercase leading-none ${grade ? `text-4xl ${tone}` : "text-2xl text-foreground"} ${loading ? "animate-pulse" : ""}`}>
            {verdict}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {grade
              ? favoredName && grade.verdict !== "Fair"
                ? `Edge: ${favoredName}`
                : "Both sides get comparable value"
              : hideGrade && sideA.length && sideB.length
                ? "Check who gets what before you send it"
                : "Add players or picks to both sides"}
          </p>
        </div>
        {grade && (
          <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div className="min-w-0">
              <p className="num text-3xl font-black leading-none tabular-nums text-primary">{grade.valueShare.a}%</p>
              <p className="truncate text-[10px] font-bold uppercase text-muted-foreground">{teamName(hub, teamA)}</p>
            </div>
            <span className="pb-3 text-[9px] font-bold uppercase text-muted-foreground">value</span>
            <div className="min-w-0 text-right">
              <p className="num text-3xl font-black leading-none tabular-nums text-success">{grade.valueShare.b}%</p>
              <p className="truncate text-[10px] font-bold uppercase text-muted-foreground">{teamName(hub, teamB)}</p>
            </div>
          </div>
        )}
      </div>
      {/* Two side cards with a swap badge between them. */}
      <div className="relative grid grid-cols-2 gap-2 p-2">
        <PackageSide hub={hub} teamId={teamA} ids={sideA} picks={picksA} onRemove={onRemoveA} tone="primary" />
        <PackageSide hub={hub} teamId={teamB} ids={sideB} picks={picksB} onRemove={onRemoveB} tone="success" />
        <span className="pointer-events-none absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background shadow-sm" aria-hidden>
          <ArrowLeftRight className="h-3.5 w-3.5 text-primary" />
        </span>
      </div>
      {grade && (
        <div className="border-t border-border px-3 py-2">
          <div className="relative flex h-2.5 overflow-hidden rounded-full bg-surface-2">
            <span className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-foreground/70" aria-hidden />
            <span className="bg-primary transition-[width]" style={{ width: `${share}%` }} />
            <span className="flex-1 bg-success/70" />
          </div>
          <div className="mt-1 flex justify-between text-[10px] font-semibold text-muted-foreground">
            <span className="truncate">{teamName(hub, teamA)}</span>
            <span className="truncate text-right">{teamName(hub, teamB)}</span>
          </div>
        </div>
      )}
    </section>
  );
}

function PackageSide({
  hub,
  teamId,
  ids,
  picks,
  onRemove,
  tone,
}: {
  hub: TradeHubData;
  teamId: string;
  ids: string[];
  picks: string[];
  onRemove: (id: string) => void;
  tone: "primary" | "success";
}) {
  const count = ids.length + picks.length;
  return (
    <div className={`min-w-0 rounded-xl border bg-surface-2/40 p-2.5 ${tone === "primary" ? "border-primary/30" : "border-success/30"}`}>
      <div className="flex min-w-0 items-center gap-1.5">
        <ManagerLink teamId={teamId} />
        <p className="min-w-0 flex-1 truncate text-[12px] font-bold leading-tight">{teamName(hub, teamId) || "Pick a team"}</p>
      </div>
      <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
        Sends{count ? ` · ${count}` : ""}
      </p>
      <div className="mt-2 flex min-h-12 flex-wrap content-start gap-1.5">
        {count === 0 ? (
          <span className="flex min-h-12 w-full items-center justify-center rounded-lg border border-dashed border-border text-center text-[11px] text-muted-foreground">
            Tap players below
          </span>
        ) : (
          ids.map((id) => {
            const player = hub.players.find((item) => item.playerId === id);
            return player ? (
              <Button
                key={id}
                type="button"
                variant="outline"
                className="h-8 max-w-full gap-1 rounded-full py-0 pl-1 pr-1.5"
                onClick={() => onRemove(id)}
              >
                <PlayerHead
                  name={player.name}
                  headshot={player.headshot}
                  position={player.position}
                  nflTeam={player.nflTeam}
                  size={24}
                  round
                />
                <span className="max-w-20 truncate text-[10px]">
                  {player.name.split(" ").at(-1)}
                </span>
                <X className="h-3 w-3" />
              </Button>
            ) : null;
          })
        )}
        {picks.map((id) => (
          <span key={id} className="rounded border border-border px-1.5 py-1 text-[9px]">
            {hub.picks.find((pick) => pick.pickId === id)?.label ?? "Pick"}
          </span>
        ))}
      </div>
    </div>
  );
}

function RosterSelector({
  hub,
  leagueId,
  teamId,
  otherTeamId,
  ids,
  picks,
  search,
  position,
  setTeam,
  setIds,
  setPicks,
  setSearch,
  setPosition,
  locked,
  showGrades = true,
}: {
  showGrades?: boolean;
  hub: TradeHubData;
  leagueId: string | null;
  teamId: string;
  otherTeamId: string;
  ids: string[];
  picks: string[];
  search: string;
  position: string;
  setTeam: ((id: string) => void) | undefined;
  setIds: (ids: string[]) => void;
  setPicks: ((ids: string[]) => void) | undefined;
  setSearch: (value: string) => void;
  setPosition: (value: string) => void;
  locked: boolean;
}) {
  const roster = useMemo(
    () => hub.players.filter((player) => player.teamId === teamId),
    [hub.players, teamId],
  );
  const maxValue = Math.max(1, ...hub.players.map((player) => player.value));
  const positions = ["ALL", ...new Set(roster.flatMap((player) => player.position.split("/")))];
  const visible = roster
    .filter(
      (player) =>
        (position === "ALL" || player.position.split("/").includes(position)) &&
        player.name.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(ids.includes(b.playerId)) - Number(ids.includes(a.playerId)) ||
        b.value - a.value ||
        a.name.localeCompare(b.name),
    );
  const toggle = (id: string) =>
    setIds(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  const teamPicks = hub.dynasty ? hub.picks.filter((pick) => pick.teamId === teamId) : [];
  const hasPicks = teamPicks.length > 0;
  const [tab, setTab] = useState<"players" | "picks">("players");
  const [all, setAll] = useState(false);
  // First screenful by value; searching or filtering shows every match.
  const shown = all || search.trim() || position !== "ALL" ? visible : visible.slice(0, 10);
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface-1">
      <div className="border-b border-border p-3">
        <div className="flex items-center gap-2">
          {locked ? (
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-md border border-border bg-surface-2 px-3 text-sm font-semibold">
              <span className="truncate">{teamName(hub, teamId)}</span>
            </div>
          ) : (
            <Select value={teamId} onValueChange={(value) => setTeam?.(value)}>
              <SelectTrigger className="h-10 min-w-0 flex-1 bg-surface-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hub.teams
                  .filter((team) => team.id !== otherTeamId && (hub.tradeable == null || hub.tradeable.includes(team.id)))
                  .map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
          <span className="shrink-0 text-right">
            <span className="block text-sm font-bold tabular-nums">{ids.length}</span>
            <span className="block text-[9px] uppercase text-muted-foreground">selected</span>
          </span>
        </div>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Find a player"
            className="h-9 bg-surface-2 pl-8 text-xs"
          />
        </div>
        <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5">
          {positions.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={position === item ? "default" : "outline"}
              className="h-7 shrink-0 px-2 text-[10px]"
              onClick={() => setPosition(item)}
            >
              {item === "DEF" ? "D/ST" : item}
            </Button>
          ))}
        </div>
      </div>
      {hasPicks && (
        <div className="grid grid-cols-2 gap-1 border-b border-border p-1.5">
          {(["players", "picks"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`h-9 rounded-lg text-[11px] font-bold uppercase tracking-wide ${tab === t ? "bg-surface-2 text-foreground" : "text-muted-foreground"}`}>
              {t === "players" ? `Players · ${ids.length}` : `Draft picks · ${picks.length}`}
            </button>
          ))}
        </div>
      )}
      {/* The page scrolls, not this box: a list inside a list fought every swipe. Only the round
          button adds or removes a player, so scrolling over a row never changes the deal. */}
      {tab === "players" && (
        <div className="divide-y divide-border">
          {visible.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-muted-foreground">No players match this filter.</p>
          ) : (
            shown.map((player) => {
              const selected = ids.includes(player.playerId);
              const untouchable = player.status === "untouchable";
              return (
                <div key={player.playerId} className={`grid min-h-14 grid-cols-[2.5rem_minmax(0,1fr)_auto_2.75rem] items-center gap-2 border-l-[3px] px-2 py-1.5 ${selected ? "border-l-primary bg-primary/10" : "border-l-transparent"}`}>
                  <PlayerHead name={player.name} headshot={player.headshot} position={player.position} nflTeam={player.nflTeam} size={38} round />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1">
                      <span className="truncate text-[13px] font-semibold">{player.name}</span>
                      {player.injury && <InjuryTag status={player.injury} />}
                    </span>
                    <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <PosChip position={player.position} />
                      <span>{player.nflTeam || "FA"}</span>
                      {untouchable && <span className="font-bold uppercase text-destructive">Untouchable</span>}
                    </span>
                  </span>
                  {showGrades ? <ValueGrade value={player.value} maxValue={maxValue} compact /> : <span aria-hidden />}
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={selected ? `Remove ${player.name}` : `Add ${player.name}`}
                    onClick={() => toggle(player.playerId)}
                    className={`grid h-11 w-11 place-items-center rounded-full border ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}
                  >
                    {selected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </button>
                </div>
              );
            })
          )}
          {visible.length > shown.length && (
            <button type="button" onClick={() => setAll(true)} className="h-11 w-full text-[11px] font-semibold uppercase tracking-widest text-primary">
              Show all {visible.length} players
            </button>
          )}
        </div>
      )}
      {tab === "picks" && hasPicks && (
        <div className="p-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {teamPicks.map((pick) => {
              const on = picks.includes(pick.pickId);
              return (
                <div key={pick.pickId} className={`flex min-h-14 flex-col items-stretch overflow-hidden rounded-lg border ${on ? "border-primary bg-primary/15" : "border-border bg-surface-2"}`}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicks?.(on ? picks.filter((id) => id !== pick.pickId) : [...picks, pick.pickId])}
                    className={`flex min-h-9 flex-1 items-center justify-center px-1 text-center text-[11px] font-semibold leading-tight ${on ? "text-primary" : ""}`}
                  >
                    {on && <Check className="mr-1 h-3 w-3 shrink-0" />}{pick.label}
                  </button>
                  {/* Where it projects in the rookie draft; tap for why. */}
                  <span className="flex justify-center pb-1 empty:hidden"><PickSlotChip leagueId={leagueId} pickId={pick.pickId} /></span>
                </div>
              );
            })}
          </div>
          {teamPicks.some((pick) => pick.pickId.startsWith("su:")) && (
            <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
              Until the startup draft is done, each team has to get back as many players and startup picks as it sends, so nobody drafts too many. Rookie picks don't count.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function TradeAnalysis({
  grade,
  openPlayer,
  setOpenPlayer,
}: {
  grade: TradeGrade;
  openPlayer: string | null;
  setOpenPlayer: (id: string | null) => void;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface-1">
      <div className="border-b border-border p-3">
        <p className="text-[9px] font-bold uppercase text-primary">Deal read</p>
        <p className="mt-1 text-xs leading-relaxed text-foreground">{grade.analysis.summary}</p>
      </div>
      {grade.dynasty && <DynastyRead grade={grade} />}
      <div className="grid md:grid-cols-2">
        {([grade.a, grade.b] as const).map((side, index) => (
          <div
            key={side.teamId}
            className={index === 1 ? "border-t border-border md:border-l md:border-t-0" : ""}
          >
            <div className="border-b border-border p-3">
              <p className="text-[10px] font-bold uppercase">{side.teamName} takeaway</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {index === 0 ? grade.analysis.a : grade.analysis.b}
              </p>
            </div>
            <ImpactSummary impact={index === 0 ? grade.impact.a : grade.impact.b} />
            <div className="border-y border-border bg-surface-2/60 px-3 py-2">
              <p className="text-[9px] font-bold uppercase text-muted-foreground">Value check</p>
              <p className="mt-0.5 text-[11px] text-foreground">
                League fit, public market, and the blended model are included in every Value Grade
                below.
              </p>
            </div>
            <div className="divide-y divide-border">
              {side.players.map((player) => (
                <PlayerValueRow
                  key={player.id}
                  player={player}
                  open={openPlayer === player.id}
                  onToggle={() => setOpenPlayer(openPlayer === player.id ? null : player.id)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ImpactSummary({ impact }: { impact: LineupImpact }) {
  const up = impact.deltaPerWeek >= 0;
  return (
    <div className="min-w-0 p-3">
      <p className="truncate text-[10px] font-bold uppercase">Lineup impact</p>
      <p className={`text-lg font-bold tabular-nums ${up ? "text-success" : "text-destructive"}`}>
        {up ? "+" : ""}
        {impact.deltaPerWeek.toFixed(1)}{" "}
        <span className="text-[9px] font-normal uppercase">pts/wk</span>
      </p>
      <p className="text-[10px] text-muted-foreground">
        Starters {impact.beforePerWeek.toFixed(1)} → {impact.afterPerWeek.toFixed(1)}
      </p>
      {impact.warning && <p className="mt-1 text-[10px] text-warning">{impact.warning}</p>}
    </div>
  );
}

function PlayerValueRow({
  player,
  open,
  onToggle,
}: {
  player: TradePlayerValue;
  open: boolean;
  onToggle: () => void;
}) {
  const parts = player.breakdown
    ? [
        { label: "This week", value: player.breakdown.week },
        { label: "Rest of season", value: player.breakdown.ros },
        { label: "Insurance", value: player.breakdown.insurance },
      ].filter((item) => item.value > 0)
    : [];
  const total = parts.reduce((sum, item) => sum + item.value, 0);
  return (
    <div>
      <Button
        type="button"
        variant="ghost"
        className="grid h-auto min-h-14 w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] gap-2 rounded-none px-2.5 py-1.5 text-left"
        onClick={onToggle}
      >
        <PlayerHead
          name={player.name}
          headshot={player.headshot}
          position={player.position}
          nflTeam={player.nflTeam}
          size={38}
          round
        />
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold">{player.name}</span>
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <PosChip position={player.position} />
            <span>{player.role === "insurance" ? "Depth" : player.role}</span>
            {player.boardRank ? <span>· #{player.boardRank}</span> : null}
          </span>
        </span>
        <span className="flex items-center gap-1">
          <ValueGrade value={player.vor} compact />
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          />
        </span>
      </Button>
      {open && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-border bg-surface-2/50 px-3 py-2 text-[10px]">
          {parts.length > 0 && (
            <div className="col-span-2 mb-1 flex flex-wrap gap-1">
              {parts.map((item) => (
                <span
                  key={item.label}
                  className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground"
                >
                  {item.label} · {contributionLabel(item.value, total)}
                </span>
              ))}
            </div>
          )}
          <dt className="text-muted-foreground">Expected points left</dt>
          <dd className="text-right font-semibold">{player.ros.toFixed(1)}</dd>
          <dt className="text-muted-foreground">Replacement level</dt>
          <dd className="text-right font-semibold">{player.replacement.toFixed(1)}</dd>
          <dt className="text-muted-foreground">Market agreement</dt>
          <dd className="text-right font-semibold">
            {player.offMarket ? "Different view" : "Aligned"}
          </dd>
          {player.injury && (
            <>
              <dt className="text-muted-foreground">Status</dt>
              <dd className="text-right font-semibold">{player.injury}</dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}

/** Trade Hub wrapper: the user's team is fixed on the left. */
export function OfferBuilder({
  leagueId,
  myTeamId,
  hub,
  draft,
  setDraft,
  onSent,
}: {
  leagueId: string;
  myTeamId: string;
  hub: TradeHubData | undefined;
  draft: OfferDraft;
  /** Takes a draft or a change to the newest one. Always pass a change: several can run in one go (reset, send). */
  setDraft: (next: OfferDraft | ((prev: OfferDraft) => OfferDraft)) => void;
  onSent: () => void;
}) {
  // After the deadline only some teams can trade (eliminated-team trading): the builder only offers those,
  // and a team that can't trade gets a lock instead of a builder (Dec 18, 2026, Cory).
  const allowed = hub?.tradeable ?? null;
  const canPick = (id: string) => id !== myTeamId && (allowed === null || allowed.includes(id));
  const iCanTrade = allowed === null || allowed.includes(myTeamId);
  useEffect(() => {
    if (!hub?.teams.length || !iCanTrade) return;
    if (!draft.otherTeam || !canPick(draft.otherTeam)) {
      const opponent = hub.teams.find((team) => canPick(team.id));
      if (opponent && opponent.id !== draft.otherTeam) setDraft((d) => ({ ...d, otherTeam: opponent.id, receive: [], receivePicks: [] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.otherTeam, hub?.teams, hub?.tradeable, myTeamId, setDraft, iCanTrade]);
  if (hub && !iCanTrade) {
    const others = (allowed ?? []).filter((id) => id !== myTeamId).length;
    return (
      <div className="rounded-lg border border-border bg-surface-1 px-4 py-8 text-center">
        <Lock className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-sm font-bold">Trades are locked for your team</p>
        <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
          {allowed && allowed.length
            ? `The deadline has passed. Only teams whose season is over can trade, with each other (${others} team${others === 1 ? "" : "s"} right now). If you're knocked out, this opens for you.`
            : "The trade deadline has passed."}
        </p>
      </div>
    );
  }
  if (hub && iCanTrade && allowed !== null && !hub.teams.some((t) => canPick(t.id))) {
    return (
      <div className="rounded-lg border border-border bg-surface-1 px-4 py-8 text-center">
        <Lock className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-sm font-bold">No one to trade with yet</p>
        <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">You can trade with teams whose season is over. None besides you right now; more open up as teams get knocked out.</p>
      </div>
    );
  }
  if (!hub || !draft.otherTeam || !canPick(draft.otherTeam))
    return (
      <p className="rounded-lg border border-border bg-surface-1 px-4 py-10 text-center text-sm text-muted-foreground">
        Loading the trade builder…
      </p>
    );
  return (
    <TradeWorkspace
      leagueId={leagueId}
      hub={hub}
      teamA={myTeamId}
      teamB={draft.otherTeam}
      sideA={draft.send}
      sideB={draft.receive}
      picksA={draft.sendPicks}
      picksB={draft.receivePicks}
      lockTeamA
      onTeamBChange={(teamId) =>
        setDraft((d) => ({ ...d, otherTeam: teamId, receive: [], receivePicks: [] }))
      }
      onSideAChange={(ids) => setDraft((d) => ({ ...d, send: ids }))}
      onSideBChange={(ids) => setDraft((d) => ({ ...d, receive: ids }))}
      onPicksAChange={(ids) => setDraft((d) => ({ ...d, sendPicks: ids }))}
      onPicksBChange={(ids) => setDraft((d) => ({ ...d, receivePicks: ids }))}
      onSent={onSent}
    />
  );
}

/** Dynasty leagues: each side's gain on dynasty value today and two seasons out. */
function DynastyRead({ grade }: { grade: TradeGrade }) {
  const d = grade.dynasty!;
  const tone = (v: string) =>
    v === "wins-both" ? "text-success" : v === "loses-both" ? "text-destructive" : v === "even" ? "text-muted-foreground" : "text-primary";
  const fmt = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n)).toLocaleString()}`;
  return (
    <div className="border-b border-border bg-dynasty/5 p-3">
      <p className="text-[9px] font-bold uppercase text-dynasty">Dynasty read · now vs two seasons out</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {([[grade.a.teamName, d.a], [grade.b.teamName, d.b]] as const).map(([name, side]) => (
          <div key={name} className="rounded-lg border border-border bg-surface-2/60 p-2">
            <p className="truncate text-[11px] font-bold">{name}</p>
            <p className={`mt-0.5 text-[12px] font-bold ${tone(side.verdict)}`}>{side.label}</p>
            <p className="mt-1 text-[10px] tabular-nums text-muted-foreground">Now {fmt(side.nowGain)} · Later {fmt(side.futureGain)}</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-1"><div className="h-full rounded-full bg-dynasty" style={{ width: `${side.share}%` }} /></div>
            <p className="mt-0.5 text-[9px] text-muted-foreground">{side.share}% of the dynasty value</p>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[9px] text-muted-foreground">Dynasty value with age curves; picks count toward later, valued by their projected spot.</p>
    </div>
  );
}

