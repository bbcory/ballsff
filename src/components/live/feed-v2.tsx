/**
 * New live feed (Nov 22, 2026) — SITE ADMIN PREVIEW ONLY until Cory switches it on.
 * Goal: clean and to the point (Real-style), about four plays per phone screen.
 *  - One compact card per play: logo, clock and down, a bold one-line result, the
 *    player with his game line. Score shows only when it changed.
 *  - Scoring plays: a gold rule on the left and the score label; takeaways a red rule.
 *  - Quiet plays (timeouts, quarter ends, plays with no player) are a single thin line.
 *  - Dots: gold = on your team in one of your leagues, red = on this week's opponent.
 *  - Tap a card: his game line and every team that has him in your leagues.
 * Field position stays in the header's slim field strip; nothing sits between the header
 * and the plays except one small filter switch.
 */
import { memo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";

import { EspnImg } from "@/components/espn-img";
import { playCue, resultHeadline, type LivePlay } from "@/components/live/play-row";
import { scoreBanner, touchdownHeadline } from "@/lib/score-banner";
import { periodText, sportHasClock, type SportKey } from "@/lib/sports-config";
import type { PlayerOwner } from "@/lib/live-fantasy.server";


export type OwnerMap = Record<string, PlayerOwner[]>;

const QUIET = /timeout|end of (quarter|half|game|period|regulation)|two-minute|official|injury|^end\b|start of/i;

function dotFor(owners: PlayerOwner[] | undefined): "mine" | "rival" | null {
  if (!owners?.length) return null;
  if (owners.some((o) => o.mine)) return "mine";
  if (owners.some((o) => o.rival)) return "rival";
  return null;
}

function Dot({ kind }: { kind: "mine" | "rival" | null }) {
  if (!kind) return null;
  return (
    <span
      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${kind === "mine" ? "bg-primary" : "bg-destructive"}`}
      aria-label={kind === "mine" ? "On your team" : "On your opponent's team this week"}
    />
  );
}

export const FeedCard = memo(function FeedCard({
  sport, play, home, away, logoFor, leadLine, owners, latest,
}: {
  sport: SportKey;
  play: LivePlay & { groupedSequences?: number[] };
  home: string;
  away: string;
  logoFor: (code: string) => string;
  leadLine: string;
  owners: PlayerOwner[] | undefined;
  latest: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cue = playCue(sport, play);
  const banner = scoreBanner(sport, play);
  const headline = banner?.label === "Touchdown" ? touchdownHeadline(play) : resultHeadline(sport, play, cue);
  const when = [periodText(sport, play.period, play.periodLabel), sportHasClock(sport) ? play.clock : ""].filter(Boolean).join(" ");
  const down = (play.downDistance ?? "").replace(/\s+at\s+.*$/i, "").trim();
  const spot = play.yardLine ?? "";
  const dot = dotFor(owners);
  const logo = logoFor(play.team);
  const takeaway = !banner && play.isTurnover;

  // Quiet plays: one thin line, no card.
  if (!banner && !play.athleteName && (QUIET.test(play.playType) || QUIET.test(play.text) || headline.length < 3)) {
    return (
      <li className="flex min-h-9 items-center gap-2 border-b border-border/50 px-3 py-1.5 text-[12px] text-muted-foreground">
        <span className="w-14 shrink-0 tabular-nums">{when}</span>
        <span className="min-w-0 flex-1 truncate">{headline || play.text}</span>
      </li>
    );
  }

  return (
    <li className={`border-b border-border/50 ${banner?.tone === "major" ? "border-l-[3px] border-l-primary" : takeaway ? "border-l-[3px] border-l-destructive" : "border-l-[3px] border-l-transparent"}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
          {logo ? <EspnImg src={logo} px={28} alt="" className="h-7 w-7 object-contain" /> : <span className="h-6 w-6 rounded-full bg-surface-2" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tabular-nums text-muted-foreground">
            {latest ? <span className="bb-pulse h-1.5 w-1.5 rounded-full bg-success" aria-label="Latest" /> : null}
            <span className="truncate">{[when, down, spot].filter(Boolean).join(" · ")}</span>
            {banner ? (
              <span className="ml-auto shrink-0 font-bold text-foreground">{away} {play.awayScore}–{play.homeScore} {home}</span>
            ) : null}
          </span>
          <span className="mt-0.5 flex items-baseline gap-2">
            <span className={`min-w-0 flex-1 truncate text-[16px] font-bold leading-snug ${banner?.tone === "major" ? "text-primary" : ""}`}>{headline}</span>
            {banner ? <span className="shrink-0 text-[11px] font-bold uppercase text-primary">{banner.label}{banner.points ? ` +${banner.points}` : ""}</span> : takeaway ? <span className="shrink-0 text-[11px] font-bold uppercase text-destructive">Turnover</span> : null}
          </span>
          {play.athleteName ? (
            <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
              <span className="truncate font-medium text-foreground/85">{play.athleteName}</span>
              <Dot kind={dot} />
              {leadLine ? <span className="truncate">· {leadLine}</span> : null}
            </span>
          ) : null}
        </span>
        {play.athleteId ? <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} /> : null}
      </button>
      {open && play.athleteId ? (
        <div className="mx-3 mb-2.5 ml-[46px] rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-[12px]">
          <p className="text-muted-foreground">{play.text}</p>
          {leadLine ? <p className="mt-1.5"><span className="text-muted-foreground">His game: </span><span className="font-semibold tabular-nums">{leadLine}</span></p> : null}
          <div className="mt-2 border-t border-border/60 pt-1.5">
            {owners?.length ? (
              <ul className="space-y-1">
                {owners.map((o) => (
                  <li key={`${o.leagueId}:${o.teamId}`} className="flex items-center gap-2">
                    <Dot kind={o.mine ? "mine" : o.rival ? "rival" : null} />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-muted-foreground">{o.league} · </span>
                      <span className="font-semibold">{o.mine ? "Your team" : o.team}</span>
                      {o.rival ? <span className="text-destructive"> · your opponent this week</span> : null}
                    </span>
                    <Link to="/roster" search={{ team: o.teamId, league: o.leagueId } as never} className="shrink-0 font-semibold text-primary">Roster</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Not on a team in your leagues.</p>
            )}
          </div>
        </div>
      ) : null}
    </li>
  );
});

/** The admin preview switch, kept on this device. */
export const FEED_V2_KEY = "bb-feed-v2-preview";
export function readFeedV2(): boolean {
  try { return localStorage.getItem(FEED_V2_KEY) === "1"; } catch { return false; }
}
export function writeFeedV2(on: boolean) {
  try { if (on) localStorage.setItem(FEED_V2_KEY, "1"); else localStorage.removeItem(FEED_V2_KEY); } catch { /* storage off */ }
}
