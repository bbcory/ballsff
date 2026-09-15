/**
 * Preference-aware push notifications.
 * Server-only: every send checks the recipient's notification_preferences row
 * (defaults apply when there is no row) and their quiet hours.
 */
import { sendPushToUsers, type PushMessage } from "./push.server";

export type NotifyCategory =
  | "chat_all"
  | "chat_mentions"
  | "direct_messages"
  | "trades"
  | "waivers"
  | "player_news"
  | "roster_moves"
  | "draft"
  | "lineup_reminders"
  | "matchup_results"
  | "league_announcements"
  | "game_alerts";

export const NOTIFY_DEFAULTS: Record<NotifyCategory, boolean> = {
  chat_all: false,
  chat_mentions: true,
  direct_messages: true,
  trades: true,
  waivers: true,
  player_news: true,
  roster_moves: true,
  draft: true,
  lineup_reminders: true,
  matchup_results: true,
  league_announcements: true,
  game_alerts: true,
};

type PrefRow = {
  user_id: string;
  push_enabled: boolean;
  quiet_hours_enabled: boolean;
  quiet_start: number;
  quiet_end: number;
  timezone_offset_minutes: number;
} & Record<NotifyCategory, boolean>;

function inQuietHours(row: PrefRow) {
  if (!row.quiet_hours_enabled) return false;
  const local = new Date(Date.now() + row.timezone_offset_minutes * 60_000);
  const hour = local.getUTCHours();
  const { quiet_start: start, quiet_end: end } = row;
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** Filter a recipient list down to users who want this kind of alert right now. */
async function allowedRecipients(userIds: string[], category: NotifyCategory) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("notification_preferences")
    .select("*")
    .in("user_id", unique);
  const byUser = new Map((data ?? []).map((r) => [r.user_id, r as unknown as PrefRow]));
  return unique.filter((id) => {
    const row = byUser.get(id);
    if (!row) return NOTIFY_DEFAULTS[category];
    if (!row.push_enabled) return false;
    if (!row[category]) return false;
    return !inQuietHours(row);
  });
}

/** Core entry point: every notification in the app goes through here. */
export async function notify(
  userIds: string[],
  category: NotifyCategory,
  message: PushMessage,
) {
  const recipients = await allowedRecipients(userIds, category);
  if (recipients.length === 0) return { sent: 0 };
  return sendPushToUsers(recipients, message);
}

/* ---------- Recipient helpers ---------- */

async function leagueMemberIds(leagueId: string, exclude?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("league_members")
    .select("user_id")
    .eq("league_id", leagueId)
    .eq("status", "active");
  return (data ?? []).map((m) => m.user_id).filter((id) => id && id !== exclude) as string[];
}

async function teamOwner(teamId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("teams_v2")
    .select("owner_user_id, name")
    .eq("id", teamId)
    .maybeSingle();
  return { userId: data?.owner_user_id ?? null, name: data?.name ?? "A team" };
}

async function leagueName(leagueId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("leagues")
    .select("name")
    .eq("id", leagueId)
    .maybeSingle();
  return data?.name ?? "Your league";
}

/* ---------- Event helpers ---------- */

/** A new league chat message: everyone who opted into all chat, plus anyone mentioned. */
export async function notifyLeagueChat(opts: {
  leagueId: string;
  authorId: string;
  authorName: string;
  body: string;
  mentions: string[];
}) {
  const preview = opts.body.slice(0, 120) || "Sent an attachment";
  const mentioned = opts.mentions.filter((id) => id !== opts.authorId);
  const others = (await leagueMemberIds(opts.leagueId, opts.authorId)).filter(
    (id) => !mentioned.includes(id),
  );
  await Promise.all([
    mentioned.length
      ? notify(mentioned, "chat_mentions", {
          title: `${opts.authorName} mentioned you`,
          body: preview,
          path: "/chat",
        })
      : null,
    others.length
      ? notify(others, "chat_all", {
          title: `${opts.authorName} in ${await leagueName(opts.leagueId)}`,
          body: preview,
          path: "/chat",
        })
      : null,
  ]);
}

/** A direct message to the other person in the thread. */
export async function notifyDirectMessage(opts: {
  threadId: string;
  authorId: string;
  authorName: string;
  body: string;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("dm_threads")
    .select("user_low, user_high")
    .eq("id", opts.threadId)
    .maybeSingle();
  if (!data) return;
  const recipient = [data.user_low, data.user_high].find((id) => id && id !== opts.authorId);
  if (!recipient) return;
  await notify([recipient], "direct_messages", {
    title: opts.authorName,
    body: opts.body.slice(0, 120) || "Sent an attachment",
    path: `/chat/${opts.threadId}`,
  });
}

/** A trade offer landed on someone's desk. */
export async function notifyTradeProposed(opts: {
  leagueId: string;
  fromTeamId: string;
  toTeamId: string;
  proposerId: string;
}) {
  const [from, to] = await Promise.all([teamOwner(opts.fromTeamId), teamOwner(opts.toTeamId)]);
  if (!to.userId || to.userId === opts.proposerId) return;
  await notify([to.userId], "trades", {
    title: "New trade offer",
    body: `${from.name} sent you a trade proposal.`,
    path: "/trades",
  });
}

/** A trade was answered — tell both sides, and the league when it goes through. */
export async function notifyTradeResolved(opts: {
  leagueId: string;
  fromTeamId: string;
  toTeamId: string;
  actorId: string;
  action: "accept" | "reject" | "cancel" | "approve" | "veto";
}) {
  const [from, to] = await Promise.all([teamOwner(opts.fromTeamId), teamOwner(opts.toTeamId)]);
  const parties = [from.userId, to.userId].filter(
    (id): id is string => Boolean(id) && id !== opts.actorId,
  );
  const wording: Record<typeof opts.action, string> = {
    accept: "Your trade was accepted.",
    reject: "Your trade was rejected.",
    cancel: "A trade you were part of was cancelled.",
    approve: "A trade was approved by the commissioner.",
    veto: "A trade was vetoed by the commissioner.",
  };
  if (parties.length) {
    await notify(parties, "trades", {
      title: "Trade update",
      body: wording[opts.action],
      path: "/trades",
    });
  }
  if (opts.action === "accept" || opts.action === "approve") {
    const league = await leagueMemberIds(opts.leagueId);
    const rest = league.filter((id) => !parties.includes(id) && id !== opts.actorId);
    if (rest.length) {
      await notify(rest, "trades", {
        title: "Trade completed",
        body: `${from.name} and ${to.name} completed a trade.`,
        path: "/trades",
      });
    }
  }
}

/** Waiver results: winners and losers both get told. */
export async function notifyWaiverResults(
  results: { teamId: string; playerName: string; won: boolean }[],
) {
  for (const r of results) {
    const owner = await teamOwner(r.teamId);
    if (!owner.userId) continue;
    await notify([owner.userId], "waivers", {
      title: r.won ? "Waiver claim won" : "Waiver claim missed",
      body: r.won
        ? `You picked up ${r.playerName}.`
        : `Someone else got ${r.playerName}.`,
      path: "/waivers",
    });
  }
}

/** Someone added or dropped a player — matters to people watching that player. */
export async function notifyRosterMove(opts: {
  leagueId: string;
  actorId: string;
  teamName: string;
  addedPlayerId?: string | null;
  droppedPlayerId?: string | null;
}) {
  const playerIds = [opts.addedPlayerId, opts.droppedPlayerId].filter(
    (id): id is string => Boolean(id),
  );
  if (playerIds.length === 0) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: watchers }, { data: players }] = await Promise.all([
    supabaseAdmin
      .from("player_watchlist")
      .select("user_id, player_id")
      .eq("league_id", opts.leagueId)
      .in("player_id", playerIds),
    supabaseAdmin.from("nfl_players").select("id, full_name").in("id", playerIds),
  ]);
  const nameOf = new Map((players ?? []).map((p) => [p.id, p.full_name]));
  const targets = (watchers ?? []).filter((w) => w.user_id !== opts.actorId);
  for (const w of targets) {
    const name = nameOf.get(w.player_id) ?? "A player you follow";
    const added = w.player_id === opts.addedPlayerId;
    await notify([w.user_id], "roster_moves", {
      title: added ? "Watched player rostered" : "Watched player dropped",
      body: added
        ? `${opts.teamName} added ${name}.`
        : `${opts.teamName} dropped ${name} — they're available.`,
      path: "/players",
    });
  }
}

/** Draft clock: you're up, or you're next. */
export async function notifyDraftTurn(opts: {
  teamId: string;
  onTheClock: boolean;
  pickLabel: string;
}) {
  const owner = await teamOwner(opts.teamId);
  if (!owner.userId) return;
  await notify([owner.userId], "draft", {
    title: opts.onTheClock ? "You're on the clock" : "You're up next",
    body: opts.onTheClock
      ? `Make your pick — ${opts.pickLabel}.`
      : `Get ready — ${opts.pickLabel} is next.`,
    path: "/draft",
  });
}

/** Weekly lineup nudge for a specific owner. */
export async function notifyLineupIssue(opts: {
  userId: string;
  problem: string;
}) {
  await notify([opts.userId], "lineup_reminders", {
    title: "Check your lineup",
    body: opts.problem,
    path: "/roster",
  });
}

/** Final score posted for a matchup. */
export async function notifyMatchupResult(opts: {
  teamId: string;
  won: boolean;
  score: string;
}) {
  const owner = await teamOwner(opts.teamId);
  if (!owner.userId) return;
  await notify([owner.userId], "matchup_results", {
    title: opts.won ? "You won this week" : "Final score",
    body: opts.score,
    path: "/scores",
  });
}

/** Commissioner announcement to the whole league. */
export async function notifyAnnouncement(opts: {
  leagueId: string;
  authorId: string;
  body: string;
}) {
  const ids = await leagueMemberIds(opts.leagueId, opts.authorId);
  if (ids.length === 0) return;
  await notify(ids, "league_announcements", {
    title: `${await leagueName(opts.leagueId)} announcement`,
    body: opts.body.slice(0, 140),
    path: "/",
  });
}
