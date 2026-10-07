import { Swords } from "lucide-react";

export function RivalryBanner({ name = "Rivalry Week", compact = false }: { name?: string | undefined; compact?: boolean }) {
  return (
    <div className={`rivalry-banner relative overflow-hidden border-warning/45 bg-warning/10 ${compact ? "rounded-md px-2 py-1" : "rounded-lg px-3 py-2"}`}>
      <span className="absolute inset-y-0 left-0 w-1 bg-warning" aria-hidden />
      <span className="relative flex items-center justify-center gap-1.5 font-bold uppercase text-warning">
        <Swords className={compact ? "h-3 w-3" : "h-4 w-4"} />
        <span className={compact ? "text-[10px]" : "text-xs"}>{name}</span>
      </span>
    </div>
  );
}