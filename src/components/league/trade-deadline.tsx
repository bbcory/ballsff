/**
 * Trade deadline countdown, in two places: a tile on league home and a banner across the
 * top of Trades. Both read one light query and tick on the phone; all wording and the
 * states come from lib/trade-deadline.ts. Nothing shows in a league with no deadline.
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Lock } from "lucide-react";

import { HomeTile } from "@/components/league/home/home-tile";
import { tradeDeadlineQuery } from "@/lib/engine-queries";
import { deadlineClock, type DeadlineClock } from "@/lib/trade-deadline";

const DAY = 86_400_000;

/** The countdown for a league, re-read every 30 s (every second inside the last hour). */
export function useTradeDeadline(leagueId: string | null): DeadlineClock & { closedFor: number } {
  const q = useQuery(tradeDeadlineQuery(leagueId));
  const [now, setNow] = useState(() => Date.now());
  // The server's clock decides; the phone only counts from it.
  const skew = q.data ? q.data.now - q.dataUpdatedAt : 0;
  const clock = deadlineClock(q.data, now + skew);
  const fast = clock.state === "hours" && clock.msLeft < 3_600_000;
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), fast ? 1_000 : 30_000);
    return () => clearInterval(t);
  }, [fast]);
  const closedFor = clock.state === "closed" && q.data?.closesAt ? now + skew - Date.parse(q.data.closesAt) : 0;
  return { ...clock, closedFor };
}

const TONE: Record<string, string> = { open: "", week: "text-primary", day: "text-warning", hours: "text-destructive", closed: "text-muted-foreground" };

/** Home tile: the time left, big. Stays for a week after the deadline as "Closed", then goes. */
export function TradeDeadlineTile({ leagueId }: { leagueId: string | null }) {
  const c = useTradeDeadline(leagueId);
  if (c.state === "none" || (c.state === "closed" && c.closedFor > 7 * DAY)) return null;
  return (
    <HomeTile
      to="/trades"
      label="Trade deadline"
      value={c.left}
      tone={TONE[c.state] ?? ""}
      sub={c.state === "closed" ? `Passed ${c.when.split(" at ")[0]}` : `Closes ${c.when.replace(" at ", " · ")}`}
    />
  );
}

const BAR: Record<string, string> = {
  open: "border-border bg-surface-2 text-foreground",
  week: "border-primary/50 bg-primary/10 text-foreground",
  day: "border-warning/60 bg-warning/15 text-foreground",
  hours: "border-destructive/60 bg-destructive/15 text-foreground",
  closed: "border-border bg-surface-2 text-muted-foreground",
};

/** Trades screen: one bar above every tab. */
export function TradeDeadlineBanner({ leagueId }: { leagueId: string | null }) {
  const c = useTradeDeadline(leagueId);
  if (c.state === "none") return null;
  const closed = c.state === "closed";
  return (
    <div role="status" className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 ${BAR[c.state] ?? BAR["open"]}`}>
      {closed ? <Lock className="h-5 w-5 shrink-0" /> : <Clock className={`h-5 w-5 shrink-0 ${TONE[c.state] ?? ""}`} />}
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Trade deadline</p>
        <p className="text-[12px] leading-snug">{closed ? c.line : `${c.line} Offers still open then can't be accepted.`}</p>
      </div>
      {!closed && <p className={`shrink-0 font-display text-[26px] leading-none tabular-nums ${TONE[c.state] ?? ""}`}>{c.left}</p>}
    </div>
  );
}
