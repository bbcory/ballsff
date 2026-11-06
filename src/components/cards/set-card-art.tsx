import { useEffect, useRef, type CSSProperties } from "react";
import {
  paintCardBack,
  paintMultiplierCard,
  paintPack,
  paintSetCard,
  type MultiplierArtSpec,
  type PackArtSpec,
  type SetCardArtSpec,
} from "@/lib/card-art";
import { packSport, type CardSetInfo, type PackKind } from "@/lib/packs";
import type { MultiplierView, SetCardView } from "@/lib/packs.server";
import { useReducedMotion, useTilt } from "./card-art-view";

export function specFromSetCard(c: SetCardView): SetCardArtSpec {
  return {
    design: c.design,
    setName: c.setName,
    setNumber: c.setNumber,
    setColor: c.setColor,
    sport: c.sport,
    name: c.name || "Player",
    position: c.position,
    team: c.team,
    opponent: c.opponent,
    jersey: c.jersey,
    teamColor: c.teamColor || undefined,
    gameDate: c.gameDate,
    finalScore: c.finalScore,
    statLine: c.statLine,
    bbScore: c.bbScore,
    finish: c.finish,
    serial: c.serial,
    printRun: c.printRun,
    stamps: c.stamps,
  };
}

export function specFromMultiplier(m: Pick<MultiplierView, "sport" | "stat" | "finish" | "strength">, set: Pick<CardSetInfo, "color" | "design"> | null): MultiplierArtSpec {
  return { sport: m.sport, stat: m.stat, finish: m.finish, strength: m.strength, setColor: set?.color ?? "#d4a32a", design: set?.design };
}

export function packSpec(set: CardSetInfo, kindOrSport: PackKind | "nfl"): PackArtSpec {
  const kind: PackKind = kindOrSport === "nfl" ? "nfl_off" : kindOrSport;
  return { design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, tagline: set.tagline, sport: packSport(kind), kind };
}

/** Shared shell: canvas + tilt light. `paint` draws into the canvas. */
function ArtCanvas({
  paintKey,
  paint,
  width,
  aspect,
  interactive,
  className = "",
  label,
  shine = 0.1,
  holo = false,
  style,
}: {
  paintKey: string;
  paint: (c: HTMLCanvasElement, w: number) => void;
  width: number;
  aspect: string;
  interactive: boolean;
  className?: string;
  label: string;
  shine?: number;
  holo?: boolean;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const { state, onMove, reset } = useTilt(interactive && !reduced);
  useEffect(() => {
    if (ref.current) paint(ref.current, width);
  }, [paintKey, width]); // eslint-disable-line react-hooks/exhaustive-deps
  const radius = width * 0.056;
  return (
    <div
      className={`relative w-full select-none ${className}`}
      style={{
        maxWidth: width,
        aspectRatio: aspect,
        transform: `perspective(900px) rotateX(${state.rx}deg) rotateY(${state.ry}deg)`,
        transition: state.active ? "transform 60ms linear" : "transform 400ms ease",
        ...(interactive ? { touchAction: "none" as const } : {}),
        ...style,
      }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <canvas ref={ref} className="block h-full w-full" role="img" aria-label={label} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ borderRadius: radius, background: `radial-gradient(circle at ${state.x}% ${state.y}%, rgba(255,255,255,${shine}), rgba(255,255,255,0) 55%)`, mixBlendMode: "screen" }}
      />
      {holo && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderRadius: radius,
            background: `linear-gradient(${105 + state.ry * 3}deg, rgba(255,120,200,0) 30%, rgba(255,150,220,0.16) 42%, rgba(140,220,255,0.18) 50%, rgba(190,255,200,0.14) 58%, rgba(255,255,255,0) 70%)`,
            mixBlendMode: "screen",
          }}
        />
      )}
    </div>
  );
}

export function SetCardArt({ spec, width = 260, interactive = true, className = "", style }: { spec: SetCardArtSpec; width?: number; interactive?: boolean; className?: string; style?: CSSProperties }) {
  const shine = spec.finish === "moment" ? 0.22 : spec.finish === "gold" ? 0.18 : spec.finish === "foil" ? 0.14 : 0.08;
  return (
    <ArtCanvas
      paintKey={JSON.stringify(spec)}
      paint={(c, w) => void paintSetCard(c, spec, w)}
      width={width}
      aspect="1000 / 1400"
      interactive={interactive}
      className={className}
      label={`${spec.name} ${spec.finish} ${spec.setName} card`}
      shine={shine}
      holo={spec.finish === "foil" || spec.finish === "moment"}
      {...(style ? { style } : {})}
    />
  );
}

export function MultiplierArt({ spec, width = 260, interactive = true, className = "" }: { spec: MultiplierArtSpec; width?: number; interactive?: boolean; className?: string }) {
  return (
    <ArtCanvas
      paintKey={JSON.stringify(spec)}
      paint={(c, w) => void paintMultiplierCard(c, spec, w)}
      width={width}
      aspect="1000 / 1400"
      interactive={interactive}
      className={className}
      label={`${spec.stat} multiplier card`}
      shine={0.12}
      holo={spec.finish !== "standard"}
    />
  );
}

export function PackArt({ spec, width = 220, interactive = true, className = "" }: { spec: PackArtSpec; width?: number; interactive?: boolean; className?: string }) {
  return (
    <ArtCanvas
      paintKey={JSON.stringify(spec)}
      paint={(c, w) => void paintPack(c, spec, w)}
      width={width}
      aspect="1000 / 1600"
      interactive={interactive}
      className={className}
      label={`${spec.setName} ${spec.sport.toUpperCase()} pack`}
      shine={0.2}
      holo
    />
  );
}

/** A canvas painted with the card back — used face-down in the reveal. */
export function CardBackCanvas({ set, width }: { set: Pick<CardSetInfo, "name" | "number" | "color">; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) void paintCardBack(ref.current, { setName: set.name, setNumber: set.number, setColor: set.color }, width);
  }, [set.name, set.number, set.color, width]);
  return <canvas ref={ref} className="block h-full w-full" aria-hidden />;
}
