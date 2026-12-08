/**
 * How each notification category looks in the app (pure, tested): the group label, an
 * icon key and a tone. One table so the slide-down banner, the Activity list and the
 * small pop-up messages all match.
 */

export type NotifTone = "gold" | "live" | "win" | "info" | "chat" | "cards";
export type NotifIconKey = "trophy" | "list" | "trade" | "chat" | "game" | "news" | "cards" | "radio" | "clock" | "bell" | "gift" | "users";

export interface NotifStyle {
  label: string;
  icon: NotifIconKey;
  tone: NotifTone;
}

const BY_CATEGORY: Record<string, NotifStyle> = {
  draft: { label: "Draft", icon: "list", tone: "live" },
  draft_reminders: { label: "Draft", icon: "clock", tone: "gold" },
  trades: { label: "Trade", icon: "trade", tone: "gold" },
  waivers: { label: "Waivers", icon: "users", tone: "info" },
  roster_moves: { label: "Roster", icon: "users", tone: "info" },
  league_pickups: { label: "League wire", icon: "users", tone: "info" },
  projection_moves: { label: "Projections", icon: "news", tone: "info" },
  lineup_reminders: { label: "Lineup", icon: "clock", tone: "gold" },
  matchup_results: { label: "Matchup", icon: "trophy", tone: "win" },
  weekly_recap: { label: "Recap", icon: "trophy", tone: "win" },
  playoffs: { label: "Playoffs", icon: "trophy", tone: "gold" },
  league_announcements: { label: "League", icon: "bell", tone: "gold" },
  chat_all: { label: "Chat", icon: "chat", tone: "chat" },
  chat_mentions: { label: "Mention", icon: "chat", tone: "chat" },
  direct_messages: { label: "Message", icon: "chat", tone: "chat" },
  friend_polls: { label: "Poll", icon: "chat", tone: "chat" },
  game_alerts: { label: "Live", icon: "radio", tone: "live" },
  live: { label: "Live", icon: "radio", tone: "live" },
  daily_picks: { label: "Picks", icon: "game", tone: "info" },
  player_news: { label: "News", icon: "news", tone: "info" },
  lab_alerts: { label: "The Lab", icon: "news", tone: "info" },
  cards: { label: "Cards", icon: "cards", tone: "cards" },
};

export function notifStyle(category: string | null | undefined, title = ""): NotifStyle {
  const base = BY_CATEGORY[String(category ?? "")] ?? { label: "Alert", icon: "bell" as const, tone: "gold" as const };
  // Gifts read as gifts whatever category carried them.
  if (/\bgift\b/i.test(title)) return { label: "Gift", icon: "gift", tone: "cards" };
  return base;
}

/** "now", "4m", "2h", "3d". */
export function shortAgo(iso: string, now = Date.now()): string {
  const m = Math.round((now - Date.parse(iso)) / 60000);
  if (!Number.isFinite(m) || m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/** Split an app path like "/draft?league=x" into what the router wants. */
export function splitPath(path: string | null | undefined): { to: string; search: Record<string, string>; league: string | null } {
  const [p, qs] = String(path || "/").split("?");
  const search: Record<string, string> = qs ? Object.fromEntries(new URLSearchParams(qs)) : {};
  // `pl` names the league the notification is about (lib/notify-burst inLeague). It is taken out of
  // the address here and handed back, so whoever opens the link switches league first.
  const league = search["pl"] ?? null;
  delete search["pl"];
  return { to: p || "/", search, league };
}
