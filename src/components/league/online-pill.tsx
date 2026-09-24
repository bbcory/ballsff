import { useLeaguePresence } from "@/lib/presence";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function OnlinePill() {
  const { online, count } = useLeaguePresence();

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${count} member${count === 1 ? "" : "s"} online`}
        className="flex h-7 shrink-0 items-center gap-1 rounded-full border border-border bg-surface-2 px-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        {count}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Active now
        </p>
        {online.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody else is on right now.</p>
        ) : (
          <ul className="space-y-1.5">
            {online.map((u) => (
              <li key={u.userId} className="flex items-center gap-2 text-sm text-foreground">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate">{u.name}</span>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
