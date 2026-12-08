import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { LoadingLine } from "@/components/loading";
import { NotifIcon, TONE_CLASS } from "@/components/notifications/notif-icon";
import { notifStyle, shortAgo, splitPath } from "@/lib/notification-style";

export type ActivityRow = {
  id: string;
  category: string;
  title: string;
  body: string;
  path: string | null;
  read_at: string | null;
  created_at: string;
};

export function useActivity() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["user-activity", user?.id],
    enabled: Boolean(user),
    refetchInterval: 180_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_notifications")
        .select("id, category, title, body, path, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return (data ?? []) as ActivityRow[];
    },
  });
}

type ActivityFilter = "all" | "league" | "trades" | "chat" | "games" | "news" | "cards";
const FILTER_LABELS: Record<ActivityFilter, string> = { all: "All", league: "League", trades: "Trades", chat: "Chat", games: "Games", news: "News", cards: "Cards & Points" };
const FILTER_CATEGORIES: Record<Exclude<ActivityFilter, "all">, string[]> = {
  league: ["waivers", "roster_moves", "league_pickups", "projection_moves", "draft", "draft_reminders", "lineup_reminders", "matchup_results", "weekly_recap", "playoffs", "league_announcements"],
  trades: ["trades"],
  chat: ["chat_all", "chat_mentions", "direct_messages", "friend_polls"],
  games: ["game_alerts", "daily_picks"],
  news: ["player_news", "lab_alerts"],
  cards: ["cards"],
};

/** Every alert you've been sent, pushed or quietly saved, newest first. */
export function ActivitySection() {
  const q = useActivity();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeLeagueId, leagues, switchLeague } = useActiveLeague();
  const all = q.data ?? [];
  const unread = all.filter((r) => !r.read_at).length;
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [shown, setShown] = useState(40);
  const list = all.filter((r) => filter === "all" || FILTER_CATEGORIES[filter].includes(r.category)).slice(0, shown);
  const filteredTotal = all.filter((r) => filter === "all" || FILTER_CATEGORIES[filter].includes(r.category)).length;

  async function markAll() {
    await supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    qc.invalidateQueries({ queryKey: ["user-activity", user?.id] });
  }
  async function markOne(id: string) {
    await supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["user-activity", user?.id] });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface">
      <h2 className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider">
        <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary"><Bell className="size-3.5" /></span>
        Activity
        {unread > 0 && (
          <button type="button" onClick={markAll} className="ml-auto text-[10px] font-bold normal-case text-primary">
            Mark all read
          </button>
        )}
      </h2>
      {all.length > 0 && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-2" role="tablist" aria-label="Filter activity">
          {(Object.keys(FILTER_LABELS) as ActivityFilter[]).map((f) => (
            <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => { setFilter(f); setShown(40); }}
              className={`h-7 shrink-0 rounded-full px-2.5 text-[11px] font-semibold ${filter === f ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              {FILTER_LABELS[f]}
            </button>
          ))}
        </div>
      )}
      {q.isLoading ? (
        <LoadingLine className="px-4 pb-4 text-sm text-muted-foreground">Loading…</LoadingLine>
      ) : list.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">Alerts you receive will collect here.</p>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-border overflow-y-auto border-t border-border">
          {list.map((r) => (
            <li key={r.id}>
              {(() => {
                const st = notifStyle(r.category, r.title);
                const { to, search, league } = splitPath(r.path);
                return (
                  <Link to={to} search={search as never} onClick={() => { if (league && league !== activeLeagueId && leagues.some((l) => l.id === league)) switchLeague(league); if (!r.read_at) void markOne(r.id); }} className={`flex gap-3 px-4 py-3 transition-colors ${r.read_at ? "" : "bg-primary/[0.04]"}`}>
                    <span className={r.read_at ? "opacity-60" : ""}><NotifIcon icon={st.icon} tone={st.tone} size={34} pulse={!r.read_at} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]">
                        <span className={r.read_at ? "text-muted-foreground" : TONE_CLASS[st.tone].text}>{st.label}</span>
                        <span className="text-muted-foreground">· {shortAgo(r.created_at)}</span>
                      </p>
                      <p className={`truncate text-sm ${r.read_at ? "text-muted-foreground" : "font-semibold text-foreground"}`}>{r.title}</p>
                      {r.body && <p className="line-clamp-2 text-xs text-muted-foreground">{r.body}</p>}
                    </div>
                  </Link>
                );
              })()}
            </li>
          ))}
          {filteredTotal > shown && (
            <li>
              <button type="button" onClick={() => setShown((n) => n + 40)} className="w-full py-3 text-center text-xs font-semibold text-primary">Show more</button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
