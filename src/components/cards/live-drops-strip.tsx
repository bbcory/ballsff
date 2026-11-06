import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { dropsQuery } from "@/lib/cards-queries";
import { MOMENT_PALETTE } from "@/lib/card-art";
import { MOMENT_LABEL, dropPhase, timeLeft } from "@/lib/cards";
import { useNow } from "./drop-card";

/** Scores home: open Moment drops, one tap from claiming. Hidden when nothing is open. */
export function LiveDropsStrip({ sport }: { sport: string }) {
  const q = useQuery(dropsQuery());
  const now = useNow();
  const open = (q.data?.live ?? []).filter((d) => {
    const phase = dropPhase(d, now);
    return phase === "owners" || phase === "open" || phase === "soon";
  });
  if (!open.length) return null;
  const shown = [...open.filter((d) => d.sport === sport), ...open.filter((d) => d.sport !== sport)].slice(0, 8);
  return (
    <section className="mt-3">
      <Link to="/cards" search={{ view: "drops", u: undefined }} className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
        <Sparkles className="h-3.5 w-3.5" /> Moment Cards open
      </Link>
      <div className="-mx-2 flex gap-2 overflow-x-auto px-2 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {shown.map((d) => {
          const pal = MOMENT_PALETTE[d.rarity];
          return (
            <Link
              key={d.id}
              to="/cards"
              search={{ view: "drops", u: undefined }}
              className="w-44 shrink-0 rounded-xl border p-2.5"
              style={{ borderColor: `${pal.accent}66`, background: `linear-gradient(135deg, ${pal.bg[0]}, ${pal.bg[1]})`, color: pal.ink }}
            >
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: pal.accent }}>{MOMENT_LABEL[d.rarity]} · {d.sport.toUpperCase()}</p>
              <p className="mt-0.5 truncate font-display text-lg uppercase leading-tight">{d.athleteName}</p>
              <p className="truncate text-[11px]" style={{ color: pal.muted }}>{d.milestone || `BB ${d.bbScore.toFixed(1)}`}</p>
              <p className="mt-1 text-[11px] font-semibold">{dropPhase(d, now) === "soon" ? `Opens in ${timeLeft(d.opensAt, now)}` : `${Math.max(0, d.copies - d.claimed)} of ${d.copies} left · ${timeLeft(d.closesAt, now)}`}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
