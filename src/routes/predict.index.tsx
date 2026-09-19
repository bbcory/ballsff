import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Clock } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { Bank, AgeGate } from "@/components/predict/bank";
import { MarketSheet } from "@/components/predict/market-sheet";
import { boardQuery } from "@/lib/predict-queries";
import { PREDICT_SPORTS } from "@/lib/predict-config";
import { sportConfig, type SportKey } from "@/lib/sports-config";
import type { MarketRow } from "@/lib/predict.functions";

export const Route = createFileRoute("/predict/")({
  head: () => ({
    meta: [
      { title: `Predict | ${APP_NAME}` },
      {
        name: "description",
        content:
          "Free daily picks, points plays and mini games across NFL, NBA, NHL and MLB — all on the BB Line, all for points.",
      },
      { property: "og:title", content: `Predict | ${APP_NAME}` },
      { property: "og:description", content: "Call the game. Build a streak. No money, all points." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PredictBoard,
});

function kickoffLabel(iso: string) {
  const when = new Date(iso);
  const mins = Math.round((when.getTime() - Date.now()) / 60_000);
  if (mins <= 0) return "Live";
  if (mins < 60) return `${mins}m`;
  return when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function MarketButton({ market, onPick }: { market: MarketRow; onPick: () => void }) {
  const locked = market.status !== "open";
  const picked = market.myPick;
  return (
    <button
      type="button"
      disabled={locked || Boolean(picked)}
      onClick={onPick}
      className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left ${
        picked ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2"
      } disabled:opacity-70`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold">{market.subtitle || market.title}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {picked
            ? `You: ${picked.side === market.sideAKey ? market.sideA : market.sideB}${
                picked.mode === "play" ? ` · ${picked.stake} pts` : " · free"
              }`
            : `${market.sideA} ${market.multA.toFixed(2)}x · ${market.sideB} ${market.multB.toFixed(2)}x`}
        </p>
      </div>
      {!picked && !locked && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
      {locked && !picked && <span className="text-[10px] uppercase text-muted-foreground">Locked</span>}
    </button>
  );
}

function PredictBoard() {
  const { user } = useAuth();
  const [sport, setSport] = useState<SportKey>("nfl");
  const [open, setOpen] = useState<MarketRow | null>(null);

  const board = useQuery({ ...boardQuery(sport), enabled: Boolean(user) });
  const wallet = board.data?.wallet;
  const slate = useMemo(() => board.data?.slate ?? [], [board.data]);

  if (!user) {
    return (
      <PredictShell title="Predict" subtitle="Points, streaks, bragging rights">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  return (
    <PredictShell title="Predict" subtitle="Call the game. Build a streak.">
      <div className="space-y-3">
        {wallet && !wallet.ageAck && <AgeGate onDone={() => void board.refetch()} />}
        {wallet && wallet.ageAck && <Bank wallet={wallet} />}

        <div className="flex gap-1 overflow-x-auto">
          {PREDICT_SPORTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSport(s)}
              className={`h-8 shrink-0 rounded-md px-3 text-[12px] font-semibold uppercase ${
                sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {sportConfig(s).label}
            </button>
          ))}
        </div>

        {board.isLoading && <p className="py-8 text-center text-[12px] text-muted-foreground">Loading the board…</p>}

        {!board.isLoading && !slate.length && (
          <div className="rounded-xl border border-border/70 bg-surface-2 p-4 text-center">
            <p className="text-[13px] font-semibold">Nothing posted for {sportConfig(sport).label} yet.</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Lines go up once the next slate is a few days out. Try another sport or run a mini game.
            </p>
            <Link
              to="/predict/mini"
              className="mt-3 inline-flex h-9 items-center rounded-md border border-border px-4 text-[12px] font-semibold"
            >
              Mini games
            </Link>
          </div>
        )}

        {slate.map((game) => (
          <div key={game.key} className="rounded-xl border border-border/70 bg-surface-1 p-3">
            <div className="mb-2 flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-display text-[15px] uppercase">
                {game.away.code} at {game.home.code}
              </p>
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {kickoffLabel(game.startTime)}
              </span>
            </div>
            <div className="space-y-1.5">
              {game.markets.map((m) => (
                <MarketButton key={m.id} market={m} onPick={() => setOpen(m)} />
              ))}
            </div>
          </div>
        ))}

        <p className="pb-2 text-center text-[11px] text-muted-foreground">
          Lines are the BB Line — our own numbers, not a sportsbook. Points have no cash value.
        </p>
      </div>

      {open && wallet && <MarketSheet market={open} wallet={wallet} onClose={() => setOpen(null)} />}
    </PredictShell>
  );
}
