/** Career home — Legacy, always in sight: the vote today, what he has, the records he's after. Arcade careers. */
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import type { CareerSave } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { legacyCard } from "@/lib/career/legacy-card";

const num = (v: number) => v.toLocaleString("en-US");

export function LegacyCard({ kit, save, onOpen }: { kit: Kit; save: CareerSave; onOpen: () => void }) {
  const card = useMemo(() => legacyCard(save.sport, save.facts, kit.world.history(save.world)), [kit, save.sport, save.facts, save.world]);
  if (!card) return null;
  return (
    <button type="button" onClick={onOpen} className="rx-panel mt-3 block w-full px-4 py-3 text-left">
      <span className="flex items-center justify-between">
        <b className="font-display text-xl leading-none">Legacy</b>
        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
      </span>
      <span className="mt-1.5 block text-[15px]">
        Hall of Fame vote today: <b className="tabular-nums">{card.vote}%</b> <span className="text-muted-foreground">(80% gets in)</span>
      </span>
      {card.won.length > 0 && <span className="block text-[13px] text-muted-foreground">{card.won.map((w) => `${w.t}: ${w.n}`).join(" · ")}</span>}
      {card.chases.map((c) => (
        <span key={c.label} className="mt-2 block">
          <span className="flex items-baseline justify-between gap-2 text-[13px]">
            <span>{c.label}</span>
            <span className="tabular-nums">
              <b>{num(c.have)}</b> <span className="text-muted-foreground">of {num(c.record)}</span>
            </span>
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (c.have / c.record) * 100)}%` }} />
          </span>
          <span className="block text-[12px] text-muted-foreground">{c.left ? `${num(c.left)} to the record${c.seasons ? `, about ${c.seasons} more season${c.seasons > 1 ? "s" : ""} at your pace` : ""}` : "The record is yours"}</span>
        </span>
      ))}
      {card.missing.length > 0 && <span className="mt-2 block text-[13px] text-muted-foreground">{card.short} more legacy points for a strong case. {card.missing.join(" · ")}</span>}
    </button>
  );
}
