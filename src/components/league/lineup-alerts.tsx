import { AlertTriangle } from "lucide-react";

import type { PlayerRow } from "@/lib/lineup.server";

export interface LineupSlotView {
  slot: string;
  player: PlayerRow | null;
}

const OUT = /^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i;

function accepts(slot: string, position: string) {
  if (slot === "FLEX") return ["RB", "WR", "TE"].includes(position);
  return slot === position;
}

/**
 * Roster intelligence: quick checks a manager would otherwise have to eyeball —
 * empty starting spots, byes, injuries and an obviously better bench option.
 */
export function lineupAlerts(slots: LineupSlotView[], bench: PlayerRow[]) {
  const starters = slots.filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const alerts: { tone: "bad" | "warn" | "info"; text: string }[] = [];

  for (const s of starters) {
    if (!s.player) {
      alerts.push({ tone: "bad", text: `Your ${s.slot} spot is empty.` });
      continue;
    }
    if (s.player.gameStatus === "bye") {
      alerts.push({ tone: "bad", text: `${s.player.name} is on a bye week.` });
      continue;
    }
    if (OUT.test(s.player.injury)) {
      alerts.push({ tone: "bad", text: `${s.player.name} is listed ${s.player.injury.toUpperCase()}.` });
      continue;
    }
    if (/^(Q|QUESTIONABLE)$/i.test(s.player.injury)) {
      alerts.push({ tone: "warn", text: `${s.player.name} is questionable.` });
    }
  }

  const healthyBench = bench.filter((p) => p.gameStatus !== "bye" && !OUT.test(p.injury));
  for (const s of starters) {
    if (!s.player || s.player.gameStatus !== "pre") continue;
    const better = healthyBench
      .filter((p) => accepts(s.slot, p.position) && p.gameStatus === "pre")
      .sort((a, b) => b.projected - a.projected)[0];
    if (better && better.projected - s.player.projected >= 3) {
      alerts.push({
        tone: "info",
        text: `${better.name} projects ${(better.projected - s.player.projected).toFixed(1)} more than ${s.player.name}.`,
      });
    }
  }

  return alerts.slice(0, 6);
}

const TONE: Record<string, string> = {
  bad: "text-destructive",
  warn: "text-warning",
  info: "text-muted-foreground",
};

export function LineupAlerts({ slots, bench }: { slots: LineupSlotView[]; bench: PlayerRow[] }) {
  const alerts = lineupAlerts(slots, bench);
  if (alerts.length === 0) return null;
  return (
    <section className="panel mb-4 p-3">
      <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <AlertTriangle className="h-3.5 w-3.5" /> Lineup check
      </h2>
      <ul className="space-y-1">
        {alerts.map((a, i) => (
          <li key={i} className={`text-sm leading-snug ${TONE[a.tone]}`}>
            {a.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
