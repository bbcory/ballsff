import { injuryInfo } from "@/lib/injury";

/** Small status chip (Q / D / OUT / IR / PUP / SUS) shown next to a player name. */
export function InjuryTag({
  status,
  full = false,
  className = "",
}: {
  status: string | null | undefined;
  /** Show the full word instead of the short code. */
  full?: boolean;
  className?: string;
}) {
  const info = injuryInfo(status);
  if (!info) return null;
  // Three clearly different looks: out-type (solid red) / doubtful (orange) / questionable (yellow).
  const tone =
    info.level === "out"
      ? "border-destructive bg-destructive text-destructive-foreground"
      : info.level === "doubtful"
        ? "border-warning/60 bg-warning/20 text-warning"
        : "border-primary/40 bg-primary/10 text-primary";
  return (
    <span
      title={info.label}
      aria-label={info.label}
      className={`shrink-0 rounded border px-1 text-[10px] font-bold uppercase leading-4 tracking-wide ${tone} ${className}`}
    >
      {full ? info.label : info.code}
    </span>
  );
}
