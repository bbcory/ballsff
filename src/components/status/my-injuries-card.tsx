/**
 * "Your injury report" on league home: the signed-in manager's rostered players who are on the
 * report (this sport, across their leagues), worst first, each with its expected return.
 * Hidden when nobody is hurt. Rows open the player on the Status page.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, HeartPulse } from "lucide-react";
import { useAuth } from "@/lib/auth";
import type { SportKey } from "@/lib/sports-config";
import { getMyStatusRoster } from "@/lib/status-board.functions";
import { statusBoardQuery, statusExtrasQuery } from "@/lib/status-queries";
import { LEVEL_LABEL, LEVEL_ORDER, isStatusSport, levelTone, type StatusExtra } from "@/lib/status-board";
import { matchInjury } from "@/lib/injury-library";
import { injuryOutlook } from "@/lib/injury-outlook";

const TONE = {
  red: "border-destructive bg-destructive text-destructive-foreground",
  orange: "border-warning/60 bg-warning/20 text-warning",
  yellow: "border-primary/40 bg-primary/10 text-primary",
} as const;

export function MyInjuriesCard({ sport }: { sport: SportKey }) {
  const { user } = useAuth();
  const ok = Boolean(user) && isStatusSport(sport);
  const mine = useQuery({ queryKey: ["status-my-roster", sport, user?.id ?? ""], queryFn: () => getMyStatusRoster({ data: { sport } }), enabled: ok, staleTime: 10 * 60_000 });
  const ids = new Set(mine.data?.ids ?? []);
  const board = useQuery({ ...statusBoardQuery(sport), enabled: ok && ids.size > 0 });
  const extras = useQuery({ ...statusExtrasQuery(sport), enabled: ok && ids.size > 0 });
  const rows = (board.data?.rows ?? [])
    .filter((r) => ids.has(r.athleteId))
    .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  if (!rows.length) return null;
  const out = rows.filter((r) => r.level === "out").length;
  return (
    <section className="panel mb-3 p-3">
      <Link to="/status" search={{ sport, group: "status", player: undefined }} className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-destructive"><HeartPulse className="h-3.5 w-3.5" /> Your injury report</h2>
        <span className="flex items-center text-[11px] font-semibold text-primary">{out ? `${out} out · ` : ""}{rows.length} listed <ChevronRight className="h-3.5 w-3.5" /></span>
      </Link>
      <div className="mt-2 divide-y divide-border/50">
        {rows.slice(0, 5).map((r) => {
          const ex = (extras.data?.extras as Record<string, StatusExtra> | undefined)?.[r.athleteId];
          const entry = matchInjury(r.reason, r.detail);
          const o = injuryOutlook({ key: entry?.key ?? null, sport, level: r.level, status: r.status, text: `${r.status} ${r.reason} ${r.detail}`, since: ex?.since ?? null, returnDate: r.returnDate, history: ex?.recovery ? { low: ex.recovery.low, median: ex.recovery.median, high: ex.recovery.high, cases: ex.recovery.cases } : null });
          return (
            <Link key={r.athleteId} to="/status" search={{ sport, group: "status", player: r.athleteId }} className="flex items-center gap-2.5 py-2">
              <span className={`w-[52px] shrink-0 rounded border px-1 text-center text-[9px] font-bold uppercase leading-4 ${TONE[levelTone(r.level)]}`}>{r.status === "Injured Reserve" ? "IR" : LEVEL_LABEL[r.level].slice(0, 6)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{r.name} <span className="font-normal text-muted-foreground">{r.position}</span></span>
                <span className="block truncate text-[11px] text-muted-foreground">{entry?.name ?? (r.reason || "Undisclosed")}{o.label && o.basis !== "none" ? ` · ${o.label}` : ""}</span>
              </span>
              {o.short && <span className="shrink-0 text-[10px] font-bold text-primary">{o.short}</span>}
            </Link>
          );
        })}
      </div>
      {rows.length > 5 && <p className="pt-1 text-[10px] text-muted-foreground">+{rows.length - 5} more on the Status page</p>}
    </section>
  );
}
