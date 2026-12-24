import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { paintMoment, MOMENT_PALETTE, type CardArtSpec, type MomentArtSpec } from "@/lib/card-art";
import { tierProgress, type CardSport, type CardTier } from "@/lib/cards";
import { momentCardFace, outlineCss } from "@/lib/card4";
import { MOMENT_LABEL } from "@/lib/cards";
import { useFace } from "./face-canvas";
import { useCards4 } from "./use-cards4";
import { LiveCard } from "./live-card";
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
  levelUp,
}: {
  spec: CardArtSpec;
  width?: number;
  interactive?: boolean;
  /** Play the short reveal (after buying or leveling up). */
  reveal?: boolean;
  className?: string;
  /** Makes the card's "Best game" number open that game's box score. */
  bestGame?: GameRef | null;
  /** Play the level-up reveal from this tier up to the card's tier. */
  levelUp?: { from: CardTier; token: number; onDone?: () => void } | undefined;
}) {
  const on4 = useCards4();
  return (
    <LiveCard kind="player" spec={spec} width={width} interactive={interactive} reveal={reveal} className={className} levelUp={levelUp}>
      {bestGame && (
        <BoxScoreLink
          game={bestGame}
          label="Open the box score from his best game"
          className="absolute z-10 rounded-md outline-none ring-primary focus-visible:ring-2 active:bg-primary/15"
          style={on4 ? { left: "11%", top: "85.5%", width: "25%", height: "8%" } : { left: "28%", top: "86%", width: "22%", height: "8%" }}
        />
      )}
    </LiveCard>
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
  const face = momentCardFace(spec, MOMENT_LABEL[spec.rarity]);
  // the light follows your finger; the earlier painting stands in when the new art can't load
  const is4 = useFace(ref, face, width, interactive && !reduced ? { x: state.ry / 9, y: state.rx / 8 } : null);
  useEffect(() => {
    if (is4 === false && ref.current) void paintMoment(ref.current, spec, width);
  }, [key, width, is4]); // eslint-disable-line react-hooks/exhaustive-deps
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
          borderRadius: is4 ? outlineCss(face, width).borderRadius : width * 0.028,
          opacity: is4 ? 0.4 : 1,
          background: `radial-gradient(circle at ${state.x}% ${state.y}%, ${pal.accent}22, rgba(255,255,255,0) 50%)`,
          mixBlendMode: "screen",
        }}
      />
    </div>
  );
}
