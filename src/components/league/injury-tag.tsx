import { injuryInfo } from "@/lib/injury";

/** Small status chip (Q / D / O / IR / PUP / SUS) shown next to a player name. */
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
  const tone =
    info.tone === "bad"
      ? "border-destructive/40 bg-destructive/15 text-destructive"
      : "border-warning/40 bg-warning/15 text-warning";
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
