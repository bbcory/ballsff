/** Small shared pieces for the draft room: position accents, heads, helpers. */
import { PlayerAvatar } from "@/components/league/player-avatar";
import { InjuryTag } from "@/components/league/injury-tag";

export { InjuryTag };

export const POS_ACCENT: Record<string, string> = {
  QB: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  RB: "border-success/40 bg-success/15 text-success",
  WR: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  TE: "border-warning/40 bg-warning/15 text-warning",
  K: "border-border bg-surface-2 text-muted-foreground",
  DEF: "border-border bg-surface-2 text-muted-foreground",
  PG: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  SG: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  SF: "border-success/40 bg-success/15 text-success",
  PF: "border-warning/40 bg-warning/15 text-warning",
  C: "border-destructive/40 bg-destructive/15 text-destructive",
};

export const TIER_ACCENT: Record<number, string> = {
  1: "border-success/40 bg-success/15 text-success",
  2: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  3: "border-warning/40 bg-warning/15 text-warning",
  4: "border-border bg-surface-2 text-muted-foreground",
};

export function PosChip({ position, className = "" }: { position: string; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1 text-[10px] font-bold uppercase leading-4 tracking-wide ${
        POS_ACCENT[position] ?? POS_ACCENT["K"]
      } ${className}`}
    >
      {position}
    </span>
  );
}

export function TierChip({ tier, label }: { tier: number; label: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1 text-[10px] font-bold uppercase leading-4 tracking-wide ${TIER_ACCENT[tier] ?? TIER_ACCENT[4]}`}
    >
      {label}
    </span>
  );
}

export function PlayerHead({
  name,
  headshot,
  position,
  nflTeam,
  size = 44,
  round = false,
}: {
  name: string;
  headshot: string | null;
  position: string;
  nflTeam: string;
  size?: number;
  round?: boolean;
}) {
  return (
    <span className={round ? "" : "shrink-0"}>
      <span className={round ? "block" : "inline-block"}>
        <PlayerAvatar
          headshot={headshot}
          name={name}
          position={position}
          proTeam={nflTeam}
          size={size}
        />
      </span>
    </span>
  );
}

export function InjuryDot({ status }: { status: string }) {
  if (!status) return null;
  return <InjuryTag status={status} />;
}

/** Where a team picks in a given round of a snake or linear draft. */
export function pickInRound(
  teamIndex: number,
  teamCount: number,
  round: number,
  type: string,
): number {
  if (type !== "snake") return teamIndex + 1;
  return round % 2 === 1 ? teamIndex + 1 : teamCount - teamIndex;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  // Slow drafts: hours, then minutes, so the number still fits the clock ring.
  if (s >= 3600) return `${Math.floor(s / 3600)}h`;
  if (s >= 600) return `${Math.floor(s / 60)}m`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return m > 0 ? `${m}:${String(rest).padStart(2, "0")}` : String(rest);
}
