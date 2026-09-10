import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Lock, RotateCcw, Search, X } from "lucide-react";

import { espnLeagueQuery, espnPlayerCatalogQuery } from "@/lib/espn-queries";
import { PageHeader } from "@/components/league/page-header";
import { PlayerAvatar } from "@/components/league/player-avatar";
import {
  buildValuation,
  evaluateTrade,
  isTradeable,
  type PlayerValue,
  type ValuationPlayer,
} from "@/lib/trade-value";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/trade-calc")({
  head: () => ({
    meta: [
      { title: "Trade Calculator — Balls League" },
      {
        name: "description",
        content:
          "League-specific trade calculator using live ESPN projections, TE-premium scoring and value-over-replacement math.",
      },
      { property: "og:title", content: "Trade Calculator — Balls League" },
      {
        property: "og:description",
        content: "Value any two sides of a trade with our exact league settings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradeCalcPage,
});

const GATE_KEY = "balls-trade-calc";
const GATE_PASSWORD = "trade1";

function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim().toLowerCase() === GATE_PASSWORD) {
          window.sessionStorage.setItem(GATE_KEY, "1");
          onUnlock();
        } else {
          setError(true);
        }
      }}
      className="panel mx-auto mt-10 max-w-sm space-y-4 px-6 py-8 text-center"
    >
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
        <Lock className="h-5 w-5 text-primary" />
      </span>
      <div>
        <h2 className="text-lg font-bold">Trade Calculator</h2>
        <p className="mt-1 text-sm text-muted-foreground">Enter the password to open the calculator.</p>
      </div>
      <Input
        type="password"
        autoFocus
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(false);
        }}
        placeholder="Password"
        className="h-11 bg-surface-2 text-center"
      />
      {error && <p className="text-xs font-semibold text-destructive">That password is not right.</p>}
      <Button type="submit" className="w-full">
        Unlock
      </Button>
    </form>
  );
}

function fmt(n: number) {
  return Math.round(n).toLocaleString();
}

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function mod(n: number) {
  return `×${n.toFixed(2)}`;
}

function PlayerRow({
  value,
  onRemove,
}: {
  value: PlayerValue;
  onRemove: () => void;
}) {
  const p = value.player;
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-2 px-3 py-2">
      <PlayerAvatar playerId={p.playerId} name={p.name} position={p.position} proTeam={p.proTeam} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{p.name}</span>
        <span className="block truncate text-[11px] uppercase tracking-widest text-muted-foreground">
          {[p.position, p.proTeam, p.injury].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="num shrink-0 text-sm font-bold text-primary">{fmt(value.finalTV)}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${p.name}`}
        className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function TradeCalcPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setUnlocked(window.sessionStorage.getItem(GATE_KEY) === "1");
    setChecked(true);
  }, []);

  const league = useQuery(espnLeagueQuery);
  const week = league.data?.currentWeek ?? 1;
  const catalog = useQuery({ ...espnPlayerCatalogQuery(week), enabled: unlocked });

  const [sideA, setSideA] = useState<number[]>([]);
  const [sideB, setSideB] = useState<number[]>([]);
  const [target, setTarget] = useState<"a" | "b">("a");
  const [query, setQuery] = useState("");

  const pool: ValuationPlayer[] = useMemo(
    () =>
      (catalog.data?.players ?? []).map((p) => ({
        playerId: p.playerId,
        name: p.name,
        position: p.position,
        proTeam: p.proTeam,
        injury: p.injury,
        seasonProjection: p.seasonProjection,
        projReceptions: p.projReceptions ?? 0,
        byeWeek: p.byeWeek ?? 0,
      })),
    [catalog.data],
  );

  const values = useMemo(() => buildValuation(pool, week), [pool, week]);

  const term = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!term) return [];
    return pool
      .filter((p) => isTradeable(p.position))
      .filter((p) => !sideA.includes(p.playerId) && !sideB.includes(p.playerId))
      .filter((p) => p.name.toLowerCase().includes(term) || p.proTeam.toLowerCase().includes(term))
      .sort((a, b) => (values.get(b.playerId)?.finalTV ?? 0) - (values.get(a.playerId)?.finalTV ?? 0))
      .slice(0, 12);
  }, [pool, term, sideA, sideB, values]);

  const pick = (ids: number[]) =>
    ids.map((id) => values.get(id)).filter((v): v is PlayerValue => Boolean(v));

  const valuesA = pick(sideA);
  const valuesB = pick(sideB);
  const result = evaluateTrade(valuesA, valuesB);

  const total = Math.max(1, result.a.adjusted + result.b.adjusted);
  const shareA = (result.a.adjusted / total) * 100;

  const verdictLine =
    valuesA.length === 0 || valuesB.length === 0
      ? "Add players to both sides"
      : result.favors === null
        ? "Fair"
        : `${result.verdict} — Side ${result.favors.toUpperCase()}`;

  const addPlayer = (id: number) => {
    if (target === "a") setSideA((s) => [...s, id]);
    else setSideB((s) => [...s, id]);
    setQuery("");
  };

  if (!checked) return null;
  if (!unlocked) return <Gate onUnlock={() => setUnlocked(true)} />;

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Trade Calculator"
        description="Values built from live ESPN projections using our exact league settings — 10-team, 1QB, TE receptions at 1.25."
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSideA([]);
              setSideB([]);
              setQuery("");
            }}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
          </Button>
        }
      />

      {catalog.isLoading ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Loading the ESPN player board…</p>
      ) : catalog.data?.error ? (
        <p className="panel px-6 py-14 text-center text-sm text-destructive">{catalog.data.error}</p>
      ) : (
        <>
          {/* Verdict */}
          <div className="panel mb-4 px-4 py-5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Verdict</p>
            <p
              className={`mt-1 text-2xl font-extrabold uppercase tracking-tight ${
                valuesA.length === 0 || valuesB.length === 0
                  ? "text-muted-foreground"
                  : result.verdict === "Fair"
                    ? "text-success"
                    : result.verdict === "Lopsided"
                      ? "text-destructive"
                      : "text-primary"
              }`}
            >
              {verdictLine}
            </p>
            <p className="num mt-1 text-xs text-muted-foreground">Gap {pct(result.gap)}</p>

            <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-2">
              <span className="bg-primary" style={{ width: `${shareA}%` }} />
              <span className="flex-1 bg-success/70" />
            </div>
            <div className="mt-2 flex justify-between text-[11px] uppercase tracking-widest text-muted-foreground">
              <span>
                Side A <span className="num font-bold text-foreground">{fmt(result.a.adjusted)}</span>
              </span>
              <span>
                <span className="num font-bold text-foreground">{fmt(result.b.adjusted)}</span> Side B
              </span>
            </div>
          </div>

          {/* Search */}
          <div className="panel mb-4 px-4 py-4">
            <div className="mb-3 flex gap-1.5">
              {(["a", "b"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTarget(s)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold uppercase tracking-widest transition-colors ${
                    target === s
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Add to Side {s.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search players…"
                className="h-11 bg-surface-2 pl-9"
              />
            </div>
            {term && (
              <div className="mt-2 space-y-1.5">
                {results.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted-foreground">No tradeable players match.</p>
                ) : (
                  results.map((p) => (
                    <button
                      key={p.playerId}
                      type="button"
                      onClick={() => addPlayer(p.playerId)}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface-2 px-3 py-2 text-left transition-colors hover:border-primary/50"
                    >
                      <PlayerAvatar
                        playerId={p.playerId}
                        name={p.name}
                        position={p.position}
                        proTeam={p.proTeam}
                        size={28}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block truncate text-[11px] uppercase tracking-widest text-muted-foreground">
                          {[p.position, p.proTeam, p.injury].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="num shrink-0 text-sm font-bold text-primary">
                        {fmt(values.get(p.playerId)?.finalTV ?? 0)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">
              Kickers and defenses are left out — they never move a verdict in this league.
            </p>
          </div>

          {/* Sides */}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {([
              { key: "a" as const, label: "Side A", values: valuesA, totals: result.a, set: setSideA, ids: sideA },
              { key: "b" as const, label: "Side B", values: valuesB, totals: result.b, set: setSideB, ids: sideB },
            ]).map((side) => (
              <div key={side.key} className="panel px-4 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    {side.label}
                  </span>
                  <span className="num text-sm font-bold">{fmt(side.totals.adjusted)}</span>
                </div>
                <div className="space-y-1.5">
                  {side.values.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                      Nothing here yet.
                    </p>
                  ) : (
                    side.values.map((v) => (
                      <PlayerRow
                        key={v.player.playerId}
                        value={v}
                        onRemove={() => side.set(side.ids.filter((id) => id !== v.player.playerId))}
                      />
                    ))
                  )}
                </div>
                <dl className="mt-3 space-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <div className="flex justify-between">
                    <dt>Raw total</dt>
                    <dd className="num">{fmt(side.totals.raw)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>
                      Package multiplier ({side.totals.count} {side.totals.count === 1 ? "player" : "players"})
                    </dt>
                    <dd className="num">{mod(side.totals.packageMult)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Waiver fill</dt>
                    <dd className="num">+{fmt(side.totals.waiverFill)}</dd>
                  </div>
                  <div className="flex justify-between font-semibold text-foreground">
                    <dt>Adjusted total</dt>
                    <dd className="num">{fmt(side.totals.adjusted)}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          {/* Breakdown */}
          {valuesA.length + valuesB.length > 0 && (
            <div className="panel mb-4 overflow-x-auto">
              <div className="min-w-[560px]">
                <div className="flex items-center gap-2 bg-surface-2 px-4 py-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  <span className="flex-1">Player</span>
                  <span className="w-16 text-right">Pts</span>
                  <span className="w-16 text-right">VORP</span>
                  <span className="w-16 text-right">Base</span>
                  <span className="w-14 text-right">Games</span>
                  <span className="w-14 text-right">Health</span>
                  <span className="w-12 text-right">TE+</span>
                  <span className="w-16 text-right">Value</span>
                </div>
                {[...valuesA, ...valuesB].map((v) => (
                  <div
                    key={v.player.playerId}
                    className="flex items-center gap-2 border-t border-border px-4 py-2 text-xs"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {v.player.name}
                      <span className="ml-1.5 text-[10px] uppercase text-muted-foreground">{v.player.position}</span>
                    </span>
                    <span className="num w-16 text-right">{v.leaguePoints.toFixed(1)}</span>
                    <span className="num w-16 text-right">{v.vorp.toFixed(1)}</span>
                    <span className="num w-16 text-right">{fmt(v.baseTV)}</span>
                    <span className="num w-14 text-right">{mod(v.gamesMod)}</span>
                    <span className="num w-14 text-right">{mod(v.availMod)}</span>
                    <span className="num w-12 text-right">{mod(v.teFlexOpt)}</span>
                    <span className="num w-16 text-right font-bold text-primary">{fmt(v.finalTV)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* How it works */}
          <div className="panel px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              How it works
            </p>
            <p>
              Each player starts from their ESPN season projection, with tight ends getting an extra 0.25 points per
              projected catch for our 1.25 PPR rule. We subtract the points a replacement starter would give you (QB12,
              RB25, WR27, TE13) to get value over replacement, then scale everyone against the most valuable player in
              the league.
            </p>
            <p className="mt-2">
              That number is then adjusted for games left in the season (byes included), injury status, weekly
              consistency and a small bonus for elite tight ends. Sides get a bump for concentrating value in fewer
              players, and the side sending more bodies gets credit for the roster spot they have to refill. Kickers
              and defenses are worth zero.
            </p>
          </div>
        </>
      )}
    </>
  );
}
