import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { paintCard, paintMoment, TIER_PALETTE, MOMENT_PALETTE, type CardArtSpec, type MomentArtSpec } from "@/lib/card-art";
import { tierIndex, tierProgress, type CardSport } from "@/lib/cards";
import type { DropRow, LockerCard, OwnedMoment } from "@/lib/cards.functions";

/** A game to open from a card: its page lands on the player's team box score. */
export interface GameRef { sport: CardSport; gameId: string; date: string | null; team: string }

export function BoxScoreLink({ game, className = "", label, style, children }: { game: GameRef; className?: string; label: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <Link
      {...(style ? { style } : {})}
      to="/live/$gameId"
      params={{ gameId: game.gameId }}
      search={{ sport: game.sport, date: game.date ?? undefined, ...(game.team ? { box: game.team } : {}) }}
      aria-label={label}
      className={className}
    >
      {children}
    </Link>
  );
}

export function bestGameRef(card: LockerCard): GameRef | null {
  return card.bestGameId ? { sport: card.sport, gameId: card.bestGameId, date: card.bestGameDate, team: card.team } : null;
}

export function momentGameRef(m: OwnedMoment | DropRow): GameRef {
  return { sport: m.sport, gameId: m.gameId, date: m.gameDate, team: m.team };
}

export function specFromCard(card: LockerCard, opts: { season?: string | undefined; owner?: string | undefined } = {}): CardArtSpec {
  return {
    sport: card.sport,
    name: card.name || "Player",
    position: card.position,
    team: card.team,
    jersey: card.jersey,
    tier: card.tier,
    progress: tierProgress(card.xp).pct,
    xp: card.xp,
    mint: card.mint,
    minted: card.minted,
    season: opts.season ?? card.displaySeason,
    games: card.games,
    bestScore: card.bestScore,
    moments: card.moments.map((m) => m.rarity),
    owner: opts.owner,
    teamColor: card.teamColor || undefined,
  };
}

export function specFromMoment(m: OwnedMoment | DropRow, copyNo: number | null): MomentArtSpec {
  return {
    sport: m.sport,
    name: m.athleteName,
    position: m.position,
    team: m.team,
    opponent: m.opponent,
    gameDate: m.gameDate,
    finalScore: m.finalScore,
    rarity: m.rarity,
    bbScore: m.bbScore,
    milestone: m.milestone,
    headline: m.headline,
    statLine: m.statLine,
    copyNo,
    copies: m.copies,
  };
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const on = () => setReduced(q.matches);
    q.addEventListener?.("change", on);
    return () => q.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

/** Tilt + moving shine, shared by cards and Moments. Touch-drag works on phones. */
export function useTilt(enabled: boolean) {
  const [state, setState] = useState({ rx: 0, ry: 0, x: 50, y: 30, active: false });
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setState({ rx: (0.5 - py) * 16, ry: (px - 0.5) * 18, x: px * 100, y: py * 100, active: true });
  };
  const reset = () => setState({ rx: 0, ry: 0, x: 50, y: 30, active: false });
  return { state, onMove, reset };
}

export function PlayerCardArt({
  spec,
  width = 260,
  interactive = true,
  reveal = false,
  className = "",
  bestGame = null,
}: {
  spec: CardArtSpec;
  width?: number;
  interactive?: boolean;
  /** Play the short reveal (after buying or leveling up). */
  reveal?: boolean;
  className?: string;
  /** Makes the card's "Best game" number open that game's box score. */
  bestGame?: GameRef | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const { state, onMove, reset } = useTilt(interactive && !reduced);
  const key = JSON.stringify(spec);

  useEffect(() => {
    if (ref.current) void paintCard(ref.current, spec, width);
    // spec is compared by value through `key`
  }, [key, width]); // eslint-disable-line react-hooks/exhaustive-deps

  const level = tierIndex(spec.tier);
  const radius = width * 0.056;
  const pal = TIER_PALETTE[spec.tier];
  const wrap: CSSProperties = {
    width: "100%",
    maxWidth: width,
    aspectRatio: "1000 / 1400",
    transform: `perspective(900px) rotateX(${state.rx}deg) rotateY(${state.ry}deg)`,
    transition: state.active ? "transform 60ms linear" : "transform 400ms ease",
    ...(interactive ? { touchAction: "none" as const } : {}),
  };

  return (
    <div className={`w-full ${reveal && !reduced ? "animate-[cardReveal_900ms_cubic-bezier(.2,.8,.2,1)_both]" : ""} ${className}`} style={{ maxWidth: width }}>
    <div
      className="relative select-none"
      style={wrap}
      onPointerMove={onMove}
      onPointerLeave={reset}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <canvas ref={ref} className="block h-full w-full" aria-label={`${spec.name} ${spec.tier} card`} role="img" />
      {/* Light that follows the tilt; stronger as tiers climb. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: radius,
          background: `radial-gradient(circle at ${state.x}% ${state.y}%, rgba(255,255,255,${0.06 + level * 0.025}), rgba(255,255,255,0) 55%)`,
          mixBlendMode: "screen",
        }}
      />
      {level >= 4 && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderRadius: radius,
            background: `linear-gradient(${105 + state.ry * 3}deg, rgba(255,120,200,0) 30%, rgba(255,150,220,0.12) 42%, rgba(140,220,255,0.14) 50%, rgba(190,255,200,0.1) 58%, rgba(255,255,255,0) 70%)`,
            mixBlendMode: "screen",
          }}
        />
      )}
      {bestGame && (
        <BoxScoreLink
          game={bestGame}
          label="Open the box score from his best game"
          className="absolute z-10 rounded-md outline-none ring-primary focus-visible:ring-2 active:bg-primary/15"
          style={{ left: "35%", top: "82%", width: "27%", height: "12%" }}
        />
      )}
      {spec.tier === "legend" && !reduced && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-[cardAurora_9s_ease-in-out_infinite]"
          style={{
            borderRadius: radius,
            background: "linear-gradient(120deg, rgba(255,90,150,0) 20%, rgba(255,120,160,0.16) 40%, rgba(140,110,255,0.16) 60%, rgba(255,90,150,0) 80%)",
            backgroundSize: "250% 250%",
            mixBlendMode: "screen",
          }}
        />
      )}
      {spec.tier === "goat" && !reduced && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-[cardSparkle_3.2s_ease-in-out_infinite]"
          style={{
            borderRadius: radius,
            backgroundImage: `radial-gradient(1.5px 1.5px at 20% 30%, ${pal.accent}, transparent), radial-gradient(1.5px 1.5px at 70% 18%, ${pal.accent}, transparent), radial-gradient(2px 2px at 82% 62%, ${pal.accent}, transparent), radial-gradient(1.5px 1.5px at 35% 74%, ${pal.accent}, transparent), radial-gradient(1px 1px at 55% 45%, #fff, transparent), radial-gradient(1.5px 1.5px at 12% 88%, ${pal.accent}, transparent)`,
          }}
        />
      )}
    </div>
    </div>
  );
}

export function MomentArt({
  spec,
  width = 340,
  interactive = true,
  className = "",
  game = null,
}: {
  spec: MomentArtSpec;
  width?: number;
  interactive?: boolean;
  className?: string;
  /** Makes the whole Moment open that game's box score. */
  game?: GameRef | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const { state, onMove, reset } = useTilt(interactive && !reduced);
  const key = JSON.stringify(spec);
  useEffect(() => {
    if (ref.current) void paintMoment(ref.current, spec, width);
  }, [key, width]); // eslint-disable-line react-hooks/exhaustive-deps
  const pal = MOMENT_PALETTE[spec.rarity];
  return (
    <div
      className={`relative select-none ${className}`}
      style={{
        width: "100%",
        maxWidth: width,
        aspectRatio: "1400 / 1000",
        transform: `perspective(1000px) rotateX(${state.rx * 0.6}deg) rotateY(${state.ry * 0.6}deg)`,
        transition: state.active ? "transform 60ms linear" : "transform 400ms ease",
        ...(interactive ? { touchAction: "none" as const } : {}),
      }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <canvas ref={ref} className="block h-full w-full" role="img" aria-label={`${spec.name} ${spec.rarity} Moment Card`} />
      {game && <BoxScoreLink game={game} label={`Open the box score from ${spec.name}'s game`} className="absolute inset-0 z-10 rounded-[2.8%] outline-none ring-primary focus-visible:ring-2" />}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: width * 0.028,
          background: `radial-gradient(circle at ${state.x}% ${state.y}%, ${pal.accent}22, rgba(255,255,255,0) 50%)`,
          mixBlendMode: "screen",
        }}
      />
    </div>
  );
}
