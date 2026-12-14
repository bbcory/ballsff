/**
 * How a shared item looks inside a chat: one designed card per kind, built
 * from the snapshot in the message. Games keep their score live until the
 * final. Tapping opens the exact screen; league-private items you can't open
 * stay a snapshot. Cards and Moments draw their real art.
 */
import { Component, useMemo, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Award,
  BarChart3,
  ChevronRight,
  Crown,
  Gamepad2,
  Layers,
  ListOrdered,
  Lock,
  Radio,
  Sparkles,
  Swords,
  Table2,
  Ticket,
  Trophy,
  User,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useActiveLeague } from "@/lib/active-league";
import { canOpenShare, isLiveStatus, KIND_TAG, type ShareAttachment, type ShareKind, type ShareSide } from "@/lib/chat-share";
import { listTime } from "@/lib/chat-layout";
import type { CardArtSpec, MomentArtSpec, SetCardArtSpec } from "@/lib/card-art";
import { MomentArt, PlayerCardArt } from "@/components/cards/card-art-view";
import { SetCardArt } from "@/components/cards/set-card-art";

const ICON: Record<ShareKind, LucideIcon> = {
  play: Zap,
  game: Radio,
  boxscore: Table2,
  matchup: Swords,
  team: Users,
  trade: ArrowLeftRight,
  card: Layers,
  moment: Sparkles,
  player: User,
  games: Gamepad2,
  bracket: Trophy,
  standings: ListOrdered,
  power: BarChart3,
  stub: Ticket,
  badge: Award,
  level: Crown,
};

/** Card art is drawn from stored data; if anything in it is off, fall back to the text card. */
class ArtBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type LiveGame = {
  status: string;
  status_detail: string;
  away_score: number;
  home_score: number;
};

/** Live score for a shared game (sides[0] = away, sides[1] = home), refreshed until the final. */
function useLiveGame(share: ShareAttachment) {
  const live = share.live;
  return useQuery({
    queryKey: ["chat-share-live", live?.sport, live?.gameId],
    enabled: Boolean(live),
    staleTime: 15_000,
    refetchInterval: (q) => {
      const row = q.state.data as LiveGame | null | undefined;
      if (row && !isLiveStatus(row.status) && row.status !== "pre") return false;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return false;
      return row?.status === "pre" ? 120_000 : 20_000;
    },
    queryFn: async (): Promise<LiveGame | null> => {
      if (!live) return null;
      let q = supabase
        .from("sport_games")
        .select("status, status_detail, away_score, home_score")
        .eq("sport", live.sport)
        .eq("external_id", live.gameId);
      if (live.competition) q = q.eq("competition", live.competition);
      const { data } = await q.limit(1).maybeSingle();
      return (data as LiveGame | null) ?? null;
    },
  });
}

function SideRow({ side, score, lead }: { side: ShareSide; score: string | null; lead: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      {side.logo ? (
        <img decoding="async" src={side.logo} alt="" className="h-7 w-7 shrink-0 rounded-full object-contain" loading="lazy" />
      ) : (
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold uppercase text-muted-foreground"
          style={side.color ? { boxShadow: `inset 0 0 0 2px ${side.color}` } : undefined}
        >
          {(side.short ?? side.name).slice(0, 3)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[14.5px] ${lead ? "font-bold text-foreground" : "font-medium text-foreground/80"}`}>{side.name}</span>
        {side.sub && <span className="block truncate text-[11.5px] text-muted-foreground">{side.sub}</span>}
      </span>
      {score != null && <span className={`num text-[22px] leading-none ${lead ? "font-bold text-foreground" : "font-semibold text-muted-foreground"}`}>{score}</span>}
    </div>
  );
}

function CardArt({ share }: { share: ShareAttachment }) {
  const art = share.art;
  if (!art) return null;
  const width = art.kind === "player" ? 168 : 176;
  return (
    <div className="flex justify-center bg-gradient-to-b from-surface-2/60 to-transparent px-3 pb-1 pt-3">
      <ArtBoundary fallback={null}>
        {art.kind === "player" && <PlayerCardArt spec={art.spec as unknown as CardArtSpec} width={width} interactive={false} />}
        {art.kind === "set" && <SetCardArt spec={art.spec as unknown as SetCardArtSpec} width={width} interactive={false} />}
        {art.kind === "moment" && <MomentArt spec={art.spec as unknown as MomentArtSpec} width={width} interactive={false} />}
      </ArtBoundary>
    </div>
  );
}

export function ShareCard({ share, preview = false }: { share: ShareAttachment; preview?: boolean }) {
  const router = useRouter();
  const { leagues } = useActiveLeague();
  const myLeagueIds = useMemo(() => leagues.map((l) => l.id), [leagues]);
  const canOpen = canOpenShare(share, myLeagueIds);
  const live = useLiveGame(share);
  const Icon = ICON[share.kind];

  const game = live.data;
  const sides = share.sides;
  const scores: [string | null, string | null] = game
    ? [String(game.away_score), String(game.home_score)]
    : [sides?.[0]?.score ?? null, sides?.[1]?.score ?? null];
  const status = game?.status;
  const badge = game
    ? isLiveStatus(status)
      ? game.status_detail || "Live"
      : status === "pre"
        ? (share.badge ?? game.status_detail)
        : "Final"
    : share.badge;
  const isLive = Boolean(game && isLiveStatus(status));
  const n = (s: string | null) => (s == null ? NaN : Number(s));
  const leadIdx = sides
    ? Number.isFinite(n(scores[0])) && Number.isFinite(n(scores[1])) && n(scores[0]) !== n(scores[1])
      ? n(scores[0]) > n(scores[1]) ? 0 : 1
      : sides[0]!.win ? 0 : sides[1]!.win ? 1 : -1
    : -1;

  const open = () => {
    if (preview) return;
    if (!canOpen) {
      toast("You're not in that league, so this one stays a snapshot.");
      return;
    }
    // Paths carry their own search ("?sport=nba"), so push the whole URL.
    router.history.push(share.path);
  };

  const showTitle = !sides || share.kind === "trade";
  const when = share.kind === "card" || share.kind === "moment" ? `Pulled ${listTime(share.at)}${listTime(share.at) === "now" ? "" : " ago"}` : null;

  return (
    <div
      role={preview ? undefined : "button"}
      tabIndex={preview ? undefined : 0}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter") open(); }}
      className={`w-[284px] max-w-full overflow-hidden rounded-[20px] border border-border bg-surface-1 text-left text-foreground shadow-sm ${preview ? "" : "cursor-pointer transition-transform active:scale-[0.985]"}`}
    >
      <div className="h-1 w-full" style={{ background: share.accent ?? "var(--primary)" }} aria-hidden />
      <div className="flex items-center gap-1.5 px-3.5 pt-2.5">
        <Icon className="h-3.5 w-3.5 text-primary" />
        <span className="min-w-0 flex-1 truncate text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {share.kicker ?? KIND_TAG[share.kind]}
        </span>
        {badge && (
          <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${isLive ? "bg-destructive/15 text-destructive" : "bg-surface-2 text-muted-foreground"}`}>
            {isLive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" aria-hidden />}
            {badge}
          </span>
        )}
      </div>

      {share.art && <CardArt share={share} />}

      <div className="space-y-2.5 px-3.5 pb-3 pt-2">
        {sides && share.kind !== "trade" && (
          <div className="space-y-2">
            <SideRow side={sides[0]!} score={scores[0]} lead={leadIdx === 0} />
            <SideRow side={sides[1]!} score={scores[1]} lead={leadIdx === 1} />
          </div>
        )}

        {showTitle && (
          <div className="flex items-start gap-3">
            {share.image && !share.art && (
              <img decoding="async" src={share.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-full bg-surface-2 object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px] font-semibold leading-snug">{share.title}</p>
              {share.subtitle && <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{share.subtitle}</p>}
            </div>
          </div>
        )}
        {!showTitle && share.subtitle && <p className="text-[12px] text-muted-foreground">{share.subtitle}</p>}

        {share.stats && (
          <div className={`grid gap-1.5 ${share.stats.length >= 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {share.stats.map((s) => (
              <div key={s.label} className="rounded-xl bg-surface-2 px-2 py-1.5 text-center">
                <p className="num truncate text-[15px] font-bold leading-tight">{s.value}</p>
                <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {share.columns && (
          <div className={`grid gap-2 ${share.columns.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
            {share.columns.map((col) => (
              <div key={col.title} className="min-w-0 rounded-xl bg-surface-2 p-2">
                <p className="truncate pb-1 text-[10.5px] font-bold uppercase tracking-wide text-primary">{col.title}</p>
                <div className="space-y-1">
                  {col.rows.length === 0 && <p className="text-[12px] text-muted-foreground">Nothing</p>}
                  {col.rows.map((r, i) => (
                    <div key={`${r.label}-${i}`} className="flex items-center gap-1.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium">{r.label}</span>
                        {r.sub && <span className="block truncate text-[10.5px] text-muted-foreground">{r.sub}</span>}
                      </span>
                      {r.value && <span className="num shrink-0 rounded-md bg-background/60 px-1.5 text-[11.5px] font-bold">{r.value}</span>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {share.rows && (
          <div className="divide-y divide-border/60 rounded-xl bg-surface-2 px-2.5">
            {share.rows.map((r, i) => (
              <div key={`${r.label}-${i}`} className={`flex items-center gap-2 py-1.5 ${r.highlight ? "text-primary" : ""}`}>
                {r.image && <img decoding="async" src={r.image} alt="" loading="lazy" className="h-6 w-6 shrink-0 rounded-full bg-background object-cover" />}
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[12.5px] ${r.highlight ? "font-bold" : "font-medium"}`}>{r.label}</span>
                  {r.sub && <span className="block truncate text-[10.5px] text-muted-foreground">{r.sub}</span>}
                </span>
                <span className="num shrink-0 text-[12.5px] font-semibold">{r.value}</span>
              </div>
            ))}
          </div>
        )}

        {!preview && (
          <div className="flex items-center gap-1 pt-0.5 text-[11.5px]">
            {canOpen ? (
              <>
                <span className="font-semibold text-primary">Open</span>
                <ChevronRight className="h-3.5 w-3.5 text-primary" />
              </>
            ) : (
              <>
                <Lock className="h-3 w-3 text-muted-foreground" />
                <span className="text-muted-foreground">Snapshot · not in your leagues</span>
              </>
            )}
            <span className="flex-1" />
            <span className="text-muted-foreground">{when ?? listTime(share.at)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
