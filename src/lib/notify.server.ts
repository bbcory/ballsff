/**
 * Preference-aware push notifications.
 * Server-only: every send checks the recipient's notification_preferences row
 * (defaults apply when there is no row) and their quiet hours.
 *
 * Copy rule for every message below: the title names who/what in a few words,
 * the body adds the one detail that makes someone act. No raw IDs, no essays.
 */
import { sendPushToUsers, type PushMessage } from "./push.server";
import { notifStyle } from "./notification-style";
import { inLeague, BURST_WINDOW_MS, QUIET_HOURS_BYPASS, URGENT_CATEGORIES, allowPush, deliveryFor, digestMessage, groupByUser, inQuietWindow, localHour } from "./notify-burst";

export type NotifyCategory =
  | "chat_all"
  | "chat_mentions"
  | "direct_messages"
  | "trades"
  | "waivers"
  | "player_news"
  | "roster_moves"
  | "draft"
  | "draft_reminders"
  | "lineup_reminders"
  | "matchup_results"
  | "weekly_recap"
  | "playoffs"
  | "daily_picks"
  | "league_announcements"
  | "game_alerts"
  | "cards"
  | "friend_polls"
  | "lab_alerts"
  | "brackets"
  | "points"
  | "live_picks"
  | "rivalry"
  | "knockout"
  | "games"
  | "league_pickups"
  | "projection_moves";

export const NOTIFY_DEFAULTS: Record<NotifyCategory, boolean> = {
  chat_all: false,
  chat_mentions: true,
  direct_messages: true,
  trades: true,
  waivers: true,
  player_news: true,
  roster_moves: true,
  draft: true,
  draft_reminders: true,
  lineup_reminders: true,
  matchup_results: true,
  weekly_recap: true,
  playoffs: true,
  daily_picks: true,
  league_announcements: true,
  game_alerts: true,
  cards: true,
  friend_polls: true,
  lab_alerts: true,
  brackets: true,
  points: true,
  live_picks: true,
  rivalry: true,
  knockout: true,
  games: true,
  // Push is opt-in; the in-app entry always goes out (notifyLeaguePickup).
  league_pickups: false,
  // Same: the Monday projection-moves entry always lands in the app; push is opt-in.
  projection_moves: false,
};

type PrefRow = {
  user_id: string;
  push_enabled: boolean;
  quiet_hours_enabled: boolean;
  quiet_start: number;
  quiet_end: number;
  timezone_offset_minutes: number;
  time_zone?: string | null;
} & Record<NotifyCategory, boolean>;

function inQuietHours(row: PrefRow, category: NotifyCategory) {
  if (!row.quiet_hours_enabled || QUIET_HOURS_BYPASS.has(category)) return false;
  // The saved zone name follows daylight saving; the offset is only a fallback for older rows.
  const hour = localHour(new Date(), row.time_zone ?? null, row.timezone_offset_minutes);
  return inQuietWindow(hour, row.quiet_start, row.quiet_end);
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/**
 * Split recipients: `feed` = users who want this kind of alert at all (saved to
 * Activity), `push` = the subset who should get a phone buzz right now.
 */
async function audience(userIds: string[], category: NotifyCategory) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return { feed: [] as string[], push: [] as string[] };
  const db = await admin();
  const { data } = await db.from("notification_preferences").select("*").in("user_id", unique);
  const byUser = new Map((data ?? []).map((r) => [r.user_id, r as unknown as PrefRow]));
  const feed: string[] = [];
  const push: string[] = [];
  for (const id of unique) {
    const row = byUser.get(id);
    if (!row) {
      if (NOTIFY_DEFAULTS[category]) { feed.push(id); push.push(id); }
      continue;
    }
    const value = row[category];
    if (value === false || (value === undefined && !NOTIFY_DEFAULTS[category])) continue;
    feed.push(id);
    if (row.push_enabled && !inQuietHours(row, category)) push.push(id);
  }
  return { feed, push };
}

/** Drop users who already got too many non-urgent pushes in the burst window. */
async function underBurstCap(userIds: string[], category: NotifyCategory) {
  if (userIds.length === 0 || URGENT_CATEGORIES.has(category)) return userIds;
  const db = await admin();
  const since = new Date(Date.now() - BURST_WINDOW_MS).toISOString();
  const { data } = await db
    .from("user_notifications")
    .select("user_id")
    .in("user_id", userIds)
    .eq("pushed", true)
    .gte("created_at", since);
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
  return userIds.filter((id) => allowPush(category, counts.get(id) ?? 0));
}

async function saveFeed(
  rows: Array<{ user_id: string; category: string; title: string; body: string; path?: string; pushed: boolean }>,
) {
  if (rows.length === 0) return;
  const db = await admin();
  const { error } = await db.from("user_notifications").insert(
    rows.map((r) => ({ ...r, title: r.title.slice(0, 200), body: r.body.slice(0, 500), path: r.path ?? null })),
  );
  if (error) console.error("user_notifications insert failed", error.message);
}

/** Core entry point: every notification in the app goes through here. */
export async function notify(
  userIds: string[],
  category: NotifyCategory,
  message: PushMessage,
) {
  const { feed, push } = await audience(userIds, category);
  if (feed.length === 0) return { sent: 0 };
  const pushTo = await underBurstCap(push, category);
  // Send first, so a push that didn't go out isn't counted against the anti-spam cap.
  const result = pushTo.length > 0 ? await sendPushToUsers(pushTo, { ...deliveryFor(category, message.path), subtitle: notifStyle(category, message.title).label, ...message }) : { sent: 0 };
  const delivered = result.sent > 0 ? new Set(pushTo) : new Set<string>();
  await saveFeed(feed.map((user_id) => ({ user_id, category, title: message.title, body: message.body, ...(message.path ? { path: message.path } : {}), pushed: delivered.has(user_id) })));
  return result;
}

/**
 * Batch path for bursty sources (news): every item is saved to Activity, but
 * each user gets at most one bundled push per run.
 */
export async function notifyDigest(
  category: NotifyCategory,
  entries: Array<{ users: string[]; item: PushMessage }>,
  label: string,
) {
  const grouped = groupByUser(entries);
  const all = [...grouped.keys()];
  const { feed, push } = await audience(all, category);
  const pushTo = new Set(await underBurstCap(push, category));
  const rows: Parameters<typeof saveFeed>[0] = [];
  for (const user of feed) {
    for (const item of grouped.get(user) ?? []) rows.push({ user_id: user, category, ...item, pushed: false });
  }
  // Mark one row per pushed user so the burst cap counts the digest once.
  const marked = new Set<string>();
  for (const r of rows) if (pushTo.has(r.user_id) && !marked.has(r.user_id)) { r.pushed = true; marked.add(r.user_id); }
  await saveFeed(rows);
  let sent = 0;
  for (const user of pushTo) {
    const msg = digestMessage(grouped.get(user) ?? [], label);
    if (!msg) continue;
    const res = await sendPushToUsers([user], { ...deliveryFor(category, msg.path), subtitle: notifStyle(category, msg.title).label, ...msg });
    sent += res.sent;
  }
  return { sent };
}

/**
 * Repeating events (draft clock, lineup nudges, recaps, finals) call this first
 * so nobody gets the same alert twice. Returns false when it already went out.
 */
export async function once(key: string) {
  const db = await admin();
  const { error } = await db.from("notification_log").insert({ dedupe_key: key.slice(0, 300) });
  return !error;
}

/* ---------- Recipient helpers ---------- */

/** Includes existing creators on their next visit; repeated grants do not spam. */
export async function notifyCreatorAccess(userId: string) {
  if (!(await once(`creator-access-welcome-v1:${userId}`))) return;
  await notify([userId], "league_announcements", {
    title: "You now have Creator access",
    body: "You can use the Creator Center from your menu.",
    path: "/admin/creator",
  });
}

async function leagueMemberIds(leagueId: string, exclude?: string) {
  const db = await admin();
  const { data } = await db
    .from("league_members")
    .select("user_id")
    .eq("league_id", leagueId)
    .eq("status", "active")
    .eq("hidden", false);
  return (data ?? []).map((m) => m.user_id).filter((id) => id && id !== exclude) as string[];
}

/** The team's owner, plus everyone who runs it (owner + co-managers) in userIds. */
async function teamOwner(teamId: string) {
  const db = await admin();
  const [{ data }, co] = await Promise.all([
    db.from("teams_v2").select("owner_user_id, name").eq("id", teamId).maybeSingle(),
    (db as unknown as import("@supabase/supabase-js").SupabaseClient).from("team_managers").select("user_id").eq("team_id", teamId),
  ]);
  const userId = data?.owner_user_id ?? null;
  const userIds = [...new Set([userId, ...(co.data ?? []).map((r) => r.user_id as string)].filter(Boolean) as string[])];
  return { userId, userIds, name: data?.name ?? "A team" };
}

async function leagueName(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("leagues").select("name").eq("id", leagueId).maybeSingle();
  return data?.name ?? "Your league";
}

async function playerNames(ids: string[]) {
  const clean = [...new Set(ids.filter(Boolean))];
  if (clean.length === 0) return new Map<string, string>();
  const db = await admin();
  const { data } = await db.from("nfl_players").select("id, full_name").in("id", clean);
  return new Map((data ?? []).map((p) => [p.id as string, p.full_name as string]));
}

/** "Bijan Robinson, CeeDee Lamb and 2 more" — readable on a lock screen. */
function nameList(names: string[], max = 3) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  const joined =
    shown.length <= 1
      ? (shown[0] ?? "")
      : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
  return extra > 0 ? `${joined} +${extra} more` : joined;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/* ---------- Chat ---------- */

/** A new league chat message: everyone who opted into all chat, plus anyone mentioned. */
/** Drops people who muted this chat (chat_mutes, muted_until null = until they unmute). Fails open. */
async function withoutMuted(ids: string[], roomKey: string): Promise<string[]> {
  if (ids.length === 0) return ids;
  try {
    // chat_mutes (0219) isn't in the generated types yet.
    const db = (await admin()) as unknown as import("@supabase/supabase-js").SupabaseClient;
    const { data, error } = await db.from("chat_mutes").select("user_id, muted_until").eq("room_key", roomKey).in("user_id", ids);
    if (error) return ids;
    const now = new Date().toISOString();
    const muted = new Set(((data ?? []) as { user_id: string; muted_until: string | null }[]).filter((r) => !r.muted_until || r.muted_until > now).map((r) => r.user_id));
    return ids.filter((id) => !muted.has(id));
  } catch {
    return ids;
  }
}

export async function notifyLeagueChat(opts: {
  leagueId: string;
  authorId: string;
  authorName: string;
  body: string;
  mentions: string[];
}) {
  const preview = opts.body.slice(0, 120) || "Sent an attachment";
  const league = await leagueName(opts.leagueId);
  // A mention still reaches you in a muted chat; everything else respects the mute.
  const mentioned = opts.mentions.filter((id) => id !== opts.authorId);
  const others = await withoutMuted(
    (await leagueMemberIds(opts.leagueId, opts.authorId)).filter((id) => !mentioned.includes(id)),
    `league:${opts.leagueId}`,
  );
  const path = `/chat/league/${opts.leagueId}`;
  await Promise.all([
    mentioned.length
      ? notify(mentioned, "chat_mentions", {
          title: `${opts.authorName} mentioned you in ${league}`,
          body: preview,
          path,
        })
      : null,
    others.length
      ? notify(others, "chat_all", {
          title: `${opts.authorName} in ${league}`,
          body: preview,
          path,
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
  const db = await admin();
  const { data } = await db
    .from("dm_threads")
    .select("user_low, user_high")
    .eq("id", opts.threadId)
    .maybeSingle();
  if (!data) return;
  // Only someone in the conversation can alert the other person.
  if (data.user_low !== opts.authorId && data.user_high !== opts.authorId) return;
  const recipient = [data.user_low, data.user_high].find((id) => id && id !== opts.authorId);
  if (!recipient) return;
  if ((await withoutMuted([recipient], `dm:${opts.threadId}`)).length === 0) return;
  await notify([recipient], "direct_messages", {
    title: `${opts.authorName} messaged you`,
    body: opts.body.slice(0, 120) || "Sent an attachment",
    path: `/chat/${opts.threadId}`,
  });
}

/* ---------- Trades ---------- */

/** Who sends and gets what in a trade, by name. Works for 2–4 team deals. */
async function tradeFlows(tradeId: string) {
  const db = await admin();
  const [{ data: items }, { data: parties }] = await Promise.all([
    db.from("league_trade_items").select("player_key, player_id, pick_key, pick_id, from_team_id, to_team_id").eq("trade_id", tradeId),
    db.from("league_trade_parties").select("team_id, is_proposer, accepted_at").eq("trade_id", tradeId),
  ]);
  const ids = (items ?? []).map((i) => (i.player_key ?? i.player_id) as string).filter(Boolean);
  const names = await playerNames(ids);
  const missing = ids.filter((id) => !names.has(id));
  if (missing.length) {
    const { data } = await db.from("fantasy_players").select("id, full_name").in("id", missing);
    for (const p of data ?? []) names.set(p.id, p.full_name);
  }
  const sends = new Map<string, string[]>();
  const gets = new Map<string, string[]>();
  for (const i of items ?? []) {
    const pid = (i.player_key ?? i.player_id) as string | null;
    const pk = (i.pick_key ?? i.pick_id) as string | null;
    const label = pid ? (names.get(pid) ?? "a player") : pk?.startsWith("su:") ? `a round ${pk.split(":")[1]} startup pick` : "a draft pick";
    sends.set(i.from_team_id, [...(sends.get(i.from_team_id) ?? []), label]);
    gets.set(i.to_team_id, [...(gets.get(i.to_team_id) ?? []), label]);
  }
  const teamIds = (parties ?? []).length
    ? [...(parties ?? [])].sort((a, b) => Number(b.is_proposer) - Number(a.is_proposer)).map((p) => p.team_id)
    : [...new Set((items ?? []).flatMap((i) => [i.from_team_id, i.to_team_id]))];
  const waiting = (parties ?? []).filter((p) => !p.accepted_at).map((p) => p.team_id);
  return { sends, gets, teamIds, waiting };
}

function dealLabel(names: string[]) {
  return names.length > 2 ? `${names.length}-team trade` : "Trade";
}

/** A trade offer landed on someone's desk — every other team in the deal hears about it. */
export async function notifyTradeProposed(opts: {
  leagueId: string;
  tradeId?: string | null;
  fromTeamId: string;
  toTeamId?: string;
  proposerId: string;
}) {
  if (!opts.tradeId) return;
  const flows = await tradeFlows(opts.tradeId).catch(() => null);
  const teamIds = flows?.teamIds.length ? flows.teamIds : [opts.fromTeamId, opts.toTeamId].filter(Boolean) as string[];
  const owners = await Promise.all(teamIds.map((t) => teamOwner(t)));
  const from = owners[0]!;
  const others = owners.map((o, i) => ({ ...o, teamId: teamIds[i]! })).slice(1);
  const multi = teamIds.length > 2;
  for (const o of others) {
    const to = o.userIds.filter((id) => id !== opts.proposerId);
    if (!to.length) continue;
    const getN = flows?.gets.get(o.teamId) ?? [];
    const sendN = flows?.sends.get(o.teamId) ?? [];
    await notify(to, "trades", {
      title: multi ? `${teamIds.length}-team trade from ${from.name}` : `Trade offer from ${from.name}`,
      body: getN.length || sendN.length
        ? `You get ${nameList(getN) || "nothing"} for ${nameList(sendN) || "nothing"}.${multi ? " Every team has to accept." : ""}`
        : `${from.name} wants to make a deal — open it to see the pieces.`,
      path: inLeague("/trades?tab=deals", opts.leagueId),
    });
  }
}

/** Something happened on a trade — tell the right people, never the person who did it. */
export async function notifyTradeResolved(opts: {
  leagueId: string;
  tradeId?: string | null;
  fromTeamId: string;
  toTeamId: string;
  actorId: string;
  action: "accept" | "reject" | "cancel" | "approve" | "veto";
  /** Status after the action: pending (still waiting), in_review, executed… */
  status?: string | undefined;
}) {
  if (!opts.tradeId) return;
  const flows = await tradeFlows(opts.tradeId).catch(() => null);
  const teamIds = flows?.teamIds.length ? flows.teamIds : [opts.fromTeamId, opts.toTeamId];
  const owners = await Promise.all(teamIds.map((t) => teamOwner(t)));
  const names = owners.map((o) => o.name);
  const actor = owners.find((o) => o.userIds.includes(opts.actorId));
  const actorName = actor?.name ?? "The commissioner";
  const parties = [...new Set(owners.flatMap((o) => o.userIds))].filter((id) => id !== opts.actorId);
  const label = dealLabel(names);
  const pieces = flows
    ? " " + teamIds.map((t, i) => `${names[i]} gets ${nameList(flows.gets.get(t) ?? []) || "nothing"}`).join("; ") + "."
    : "";
  const status = opts.status ?? (opts.action === "accept" ? "executed" : opts.action);

  let title = "";
  let body = "";
  if (opts.action === "accept" && status === "pending") {
    const waitingNames = (flows?.waiting ?? []).map((t) => names[teamIds.indexOf(t)] ?? "a team");
    title = `${actorName} accepted the ${label.toLowerCase()}`;
    body = `Still waiting on ${nameList(waitingNames) || "the last team"}.`;
  } else if ((opts.action === "accept" || opts.action === "approve") && status === "in_review") {
    title = `${label} accepted — now in review`;
    body = `Every team said yes. It goes through when the review window ends.${pieces}`;
  } else if (opts.action === "accept" || opts.action === "approve") {
    title = opts.action === "approve" ? `${label} approved` : `${label} complete`;
    body = `Rosters are updated.${pieces}`;
  } else if (opts.action === "reject") {
    title = `${actorName} turned down the ${label.toLowerCase()}`;
    body = `No deal this time — you can send a new offer.`;
  } else if (opts.action === "cancel") {
    title = `${label} called off`;
    body = `${actorName} pulled the offer back.`;
  } else {
    title = `${label} vetoed`;
    body = `Rosters are unchanged.${pieces}`;
  }

  if (parties.length) await notify(parties, "trades", { title, body: body.trim(), path: inLeague("/trades?tab=deals", opts.leagueId) });

  if ((opts.action === "accept" || opts.action === "approve") && status === "executed") {
    const league = await leagueMemberIds(opts.leagueId);
    const rest = league.filter((id) => !parties.includes(id) && id !== opts.actorId);
    if (rest.length) {
      await notify(rest, "trades", {
        title: `${label}: ${names.join(" ↔ ")}`,
        body: pieces.trim() || `${names.join(" and ")} completed a trade.`,
        path: inLeague("/trades?tab=history", opts.leagueId),
      });
    }
  }
}

/** Offers sitting unanswered as the clock runs out. */
export async function notifyTradeExpiring(opts: {
  leagueId: string;
  tradeId: string;
  fromTeamId: string;
  toTeamId: string;
  hoursLeft: number;
}) {
  if (!(await once(`trade-expiring:${opts.tradeId}`))) return;
  const [from, to] = await Promise.all([teamOwner(opts.fromTeamId), teamOwner(opts.toTeamId)]);
  if (!to.userIds.length) return;
  await notify(to.userIds, "trades", {
    title: `Trade from ${from.name} expires soon`,
    body: `About ${Math.max(1, Math.round(opts.hoursLeft))}h left to accept or reject it.`,
    path: inLeague("/trades", opts.leagueId),
  });
}

/** An offer nobody answered in time closed on its own: both sides hear about it, once. */
export async function notifyTradeExpired(opts: { tradeId: string; fromTeamId: string; teamIds: string[] }) {
  if (!(await once(`trade-expired:${opts.tradeId}`))) return;
  const owners = await Promise.all(opts.teamIds.map((id) => teamOwner(id).then((o) => ({ id, ...o }))));
  const from = owners.find((o) => o.id === opts.fromTeamId);
  const others = owners.filter((o) => o.id !== opts.fromTeamId);
  if (from?.userIds.length) await notify(from.userIds, "trades", { title: "Your trade offer expired", body: `${others.map((o) => o.name).join(" and ") || "The other team"} didn't answer in time. Send it again if you still want it.`, path: "/trades?tab=deals" });
  const rest = [...new Set(others.flatMap((o) => o.userIds))].filter((id) => !from?.userIds.includes(id));
  if (rest.length) await notify(rest, "trades", { title: `Trade offer from ${from?.name ?? "a team"} expired`, body: "It closed without an answer. Nothing changed on your roster.", path: "/trades?tab=deals" });
}

/* ---------- Waivers ---------- */

/** Waiver results: winners and losers both get told, with the detail that matters. */
export async function notifyWaiverResults(
  results: { teamId: string; playerName: string; won: boolean; bid?: number | null; droppedName?: string | null }[],
) {
  for (const r of results) {
    const owner = await teamOwner(r.teamId);
    if (!owner.userIds.length) continue;
    const cost = typeof r.bid === "number" && r.bid > 0 ? ` for $${r.bid}` : "";
    const dropped = r.droppedName ? ` ${r.droppedName} was dropped.` : "";
    await notify(owner.userIds, "waivers", {
      title: r.won ? `Waiver won: ${r.playerName}` : `Waiver missed: ${r.playerName}`,
      body: r.won
        ? `${r.playerName} is on your roster${cost}.${dropped}`
        : `Another team had the better claim on ${r.playerName}.`,
      path: "/waivers",
    });
  }
}

/* ---------- Roster moves ---------- */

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
  const db = await admin();
  const [{ data: watchers }, names, league] = await Promise.all([
    db
      .from("player_watchlist")
      .select("user_id, player_id")
      .eq("league_id", opts.leagueId)
      .in("player_id", playerIds),
    playerNames(playerIds),
    leagueName(opts.leagueId),
  ]);
  const targets = (watchers ?? []).filter((w) => w.user_id !== opts.actorId);
  for (const w of targets) {
    const name = names.get(w.player_id) ?? "A player you follow";
    const added = w.player_id === opts.addedPlayerId;
    await notify([w.user_id], "roster_moves", {
      title: added ? `${name} was picked up` : `${name} was dropped`,
      body: added
        ? `${opts.teamName} added him in ${league} — he's off your watchlist board.`
        : `He's a free agent in ${league}. Add him before someone else does.`,
      path: inLeague(added ? "/watchlist" : "/players", opts.leagueId),
    });
  }
}

/**
 * League wire: someone in your league added or dropped a player. Every other member gets it
 * in the app (Activity + the slide-in banner); a push only goes to people who turned on
 * "League pickups" (off by default, column added in 0261).
 */
export async function notifyLeaguePickup(opts: {
  leagueId: string;
  actorId: string;
  teamName: string;
  added: string | null;
  dropped: string | null;
  viaWaiver?: boolean;
  byCommish?: boolean;
}) {
  if (!opts.added && !opts.dropped) return;
  const members = await leagueMemberIds(opts.leagueId, opts.actorId);
  if (!members.length) return;
  const db = await admin();
  const [league, { data: prefs }] = await Promise.all([
    leagueName(opts.leagueId),
    db.from("notification_preferences").select("*").in("user_id", members),
  ]);
  const title = opts.added
    ? `${opts.teamName} ${opts.viaWaiver ? "claimed" : "added"} ${opts.added}`
    : `${opts.teamName} dropped ${opts.dropped}`;
  const body = [opts.added && opts.dropped ? `Dropped ${opts.dropped}.` : opts.added ? null : "He's on waivers now.", league, opts.byCommish ? "(commissioner move)" : ""].filter(Boolean).join(" · ");
  const byUser = new Map((prefs ?? []).map((r) => [r.user_id as string, r as unknown as PrefRow & { league_pickups?: boolean }]));
  const wantPush = members.filter((id) => {
    const row = byUser.get(id);
    return Boolean(row && row.league_pickups === true && row.push_enabled && !inQuietHours(row, "league_pickups"));
  });
  const pushTo = await underBurstCap(wantPush, "league_pickups");
  const path = "/players?wire=1";
  const message: PushMessage = { title, body, path, group: `wire-${opts.leagueId}` };
  const result = pushTo.length ? await sendPushToUsers(pushTo, { ...deliveryFor("league_pickups", message.path), subtitle: notifStyle("league_pickups", title).label, ...message }) : { sent: 0 };
  const delivered = result.sent > 0 ? new Set(pushTo) : new Set<string>();
  await saveFeed(members.map((user_id) => ({ user_id, category: "league_pickups", title, body, path, pushed: delivered.has(user_id) })));
}

/**
 * Projection moves are ready (Monday 12 AM ET, or the Tuesday rollover): one entry per
 * manager per league. Always in the app; push only for people who switched it on.
 */
export async function notifyProjectionMovesReady(entries: { userId: string; leagueId: string; title: string; body: string }[]) {
  if (!entries.length) return;
  const db = await admin();
  const users = [...new Set(entries.map((e) => e.userId))];
  const prefs: Record<string, unknown>[] = [];
  for (let i = 0; i < users.length; i += 300) {
    const { data } = await db.from("notification_preferences").select("*").in("user_id", users.slice(i, i + 300));
    prefs.push(...((data ?? []) as Record<string, unknown>[]));
  }
  const byUser = new Map(prefs.map((r) => [r["user_id"] as string, r as unknown as PrefRow & { projection_moves?: boolean }]));
  const wantPush = users.filter((id) => {
    const row = byUser.get(id);
    return Boolean(row && row.projection_moves === true && row.push_enabled && !inQuietHours(row, "projection_moves"));
  });
  const pushTo = new Set(await underBurstCap(wantPush, "projection_moves"));
  const delivered = new Set<string>();
  for (const e of entries) {
    if (!pushTo.has(e.userId)) continue;
    const path = `/?league=${e.leagueId}&moves=1`;
    const result = await sendPushToUsers([e.userId], { ...deliveryFor("projection_moves", path), subtitle: notifStyle("projection_moves", e.title).label, title: e.title, body: e.body, path, group: `moves-${e.leagueId}` }).catch(() => ({ sent: 0 }));
    if (result.sent > 0) delivered.add(`${e.userId}:${e.leagueId}`);
  }
  await saveFeed(entries.map((e) => ({ user_id: e.userId, category: "projection_moves", title: e.title, body: e.body, path: `/?league=${e.leagueId}&moves=1`, pushed: delivered.has(`${e.userId}:${e.leagueId}`) })));
}

/* ---------- Draft ---------- */

/** Draft clock: you're up, or you're next. */
export async function notifyDraftTurn(opts: {
  leagueId: string;
  teamId: string;
  onTheClock: boolean;
  round: number;
  pickInRound: number;
  overallPick: number;
  secondsPerPick?: number;
  topQueuedName?: string | null;
  /** Keys the once-check to this draft, so a cancelled and restarted draft alerts again. */
  draftId?: string | undefined;
}) {
  if (!(await once(`draft-turn:${opts.leagueId}:${opts.draftId ? `${opts.draftId}:` : ""}${opts.overallPick}:${opts.onTheClock ? "now" : "next"}`))) {
    return;
  }
  const owner = await teamOwner(opts.teamId);
  if (!owner.userIds.length) return;
  const where = `Round ${opts.round}, Pick ${opts.pickInRound}`;
  const clock = opts.secondsPerPick ? `${Math.round(opts.secondsPerPick / 60) || 1} min on the clock` : "";
  const queued = opts.topQueuedName ? `${opts.topQueuedName} is top of your queue` : "";
  const detail = [clock, queued].filter(Boolean).join(" · ");
  await notify(owner.userIds, "draft", {
    title: opts.onTheClock ? `You're on the clock — ${where}` : `You're up next — ${where}`,
    body: opts.onTheClock
      ? detail || "Make your pick now."
      : queued || "Get your queue set before it's your turn.",
    path: `/draft?league=${opts.leagueId}`,
  });
}

/** The draft opened, or it just finished and the recap is ready. */
export async function notifyDraftState(opts: {
  leagueId: string;
  state: "live" | "complete";
  totalPicks?: number;
  /** Keys the once-check to this draft; looked up when not given (a restart alerts again). */
  draftId?: string | undefined;
}) {
  let draftId = opts.draftId;
  if (!draftId) {
    const { data } = await (await admin()).from("drafts").select("id").eq("league_id", opts.leagueId).maybeSingle();
    draftId = (data?.id as string | undefined) ?? undefined;
  }
  if (!(await once(`draft-state:${opts.leagueId}:${draftId ? `${draftId}:` : ""}${opts.state}`))) return;
  const [ids, league] = await Promise.all([
    leagueMemberIds(opts.leagueId),
    leagueName(opts.leagueId),
  ]);
  if (!ids.length) return;
  await notify(ids, "draft_reminders", {
    title: opts.state === "live" ? `${league} draft is live` : `${league} draft is complete`,
    body:
      opts.state === "live"
        ? "Jump in now — picks are running on the clock."
        : "Your full roster and draft grade are ready to look at.",
    path: opts.state === "live" ? `/draft?league=${opts.leagueId}` : "/draft-recap",
  });
}

/** The commissioner set, moved or cleared the draft time. Once per time. */
export async function notifyDraftScheduled(opts: { leagueId: string; at: string | null; previous: string | null; autoStart?: boolean | undefined }) {
  if (!(await once(`draft-sched:${opts.leagueId}:${opts.at ?? "cleared"}:${opts.previous ?? "none"}`))) return;
  const [ids, league] = await Promise.all([leagueMemberIds(opts.leagueId), leagueName(opts.leagueId)]);
  if (!ids.length) return;
  const { draftTimeLabel } = await import("./draft-schedule");
  if (!opts.at) {
    await notify(ids, "draft_reminders", { title: `${league}: draft time removed`, body: "The commissioner will set a new time.", path: `/draft?league=${opts.leagueId}` });
    return;
  }
  const when = `${draftTimeLabel(opts.at, "America/New_York")} ET`;
  await notify(ids, "draft_reminders", {
    title: opts.previous ? `${league} draft moved to ${when}` : `${league} draft: ${when}`,
    body: `${opts.autoStart ? "It starts automatically then." : "Be there when the commissioner starts it."} Set your queue and run a mock before then.`,
    path: `/draft?league=${opts.leagueId}`,
  });
}

/** 24 h / 1 h / 10 min before a scheduled draft. Once per reminder per time. */
export async function notifyDraftReminder(opts: { leagueId: string; at: string; kind: "day" | "hour" | "soon" }) {
  if (!(await once(`draft-remind:${opts.leagueId}:${opts.at}:${opts.kind}`))) return;
  const [ids, league] = await Promise.all([leagueMemberIds(opts.leagueId), leagueName(opts.leagueId)]);
  if (!ids.length) return;
  const { draftTimeLabel } = await import("./draft-schedule");
  const when = `${draftTimeLabel(opts.at, "America/New_York")} ET`;
  const copy = {
    day: { title: `${league} draft is tomorrow`, body: `${when}. Set your queue so autopick drafts your way if you're late.` },
    hour: { title: `${league} draft starts in 1 hour`, body: "Finish your queue and get somewhere you can stay for a while." },
    soon: { title: `${league} draft starts in 10 minutes`, body: "Open the draft room now." },
  }[opts.kind];
  await notify(ids, "draft_reminders", { ...copy, path: `/draft?league=${opts.leagueId}` });
}

/** A scheduled draft couldn't start by itself: tell the commissioners why. */
export async function notifyDraftAutoStartFailed(opts: { leagueId: string; at: string; reason: string }) {
  if (!(await once(`draft-autostart-fail:${opts.leagueId}:${opts.at}`))) return;
  const db = await admin();
  const { data } = await db.from("league_members").select("user_id, role").eq("league_id", opts.leagueId).in("role", ["commissioner", "co_commissioner"]);
  const ids = (data ?? []).map((m) => m.user_id as string).filter(Boolean);
  if (!ids.length) return;
  const league = await leagueName(opts.leagueId);
  await notify(ids, "draft_reminders", { title: `${league}: the draft didn't start by itself`, body: `${opts.reason} Start it from the Draft screen.`, path: `/draft?league=${opts.leagueId}` });
}

/** A draft order lottery was drawn: everyone but whoever ran it, opening the app plays the reveal. */
export async function notifyDraftOrderDrawn(opts: { leagueId: string; actorId: string; kind: "draft" | "rookie" }) {
  const [ids, league] = await Promise.all([leagueMemberIds(opts.leagueId, opts.actorId), leagueName(opts.leagueId)]);
  if (!ids.length) return;
  await notify(ids, "draft_reminders", {
    title: `${league}: the ${opts.kind === "rookie" ? "rookie draft" : "draft"} order is set`,
    body: "Open the app to watch the live lottery reveal and see where you pick.",
    path: inLeague("/draft-order", opts.leagueId),
  });
}

/* ---------- Watchlist ---------- */

/**
 * Someone dropped a player you're watching in this league: tell every watcher
 * (except whoever dropped him) once, with when he clears waivers.
 */
export async function notifyWatchedDrop(opts: {
  leagueId: string;
  playerId: string;
  playerName: string;
  actorId: string;
  waiverUntil: string | null;
}) {
  const db = await admin();
  const { data: rows } = await db
    .from("player_watchlist")
    .select("user_id")
    .eq("league_id", opts.leagueId)
    .eq("player_id", opts.playerId);
  const users = [...new Set((rows ?? []).map((r) => r.user_id as string))].filter((u) => u && u !== opts.actorId);
  if (!users.length) return;
  if (!(await once(`watch-drop:${opts.leagueId}:${opts.playerId}:${new Date().toISOString().slice(0, 13)}`))) return;
  const when = opts.waiverUntil
    ? new Date(opts.waiverUntil).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" })
    : null;
  await notify(users, "waivers", {
    title: `${opts.playerName} was dropped`,
    body: when ? `He's on waivers until ${when} ET — put in a claim.` : "He's a free agent now — add him before someone else does.",
    path: inLeague(when ? "/waivers" : `/players?q=${encodeURIComponent(opts.playerName)}`, opts.leagueId),
  }).catch(() => null);
}

/* ---------- Matchups ---------- */

/** Weekly lineup nudge for a specific owner. */
export async function notifyLineupIssue(opts: {
  userId: string;
  week: number;
  problem: string;
  dedupeKey?: string;
}) {
  if (opts.dedupeKey && !(await once(opts.dedupeKey))) return;
  await notify([opts.userId], "lineup_reminders", {
    title: `Fix your Week ${opts.week} lineup`,
    body: opts.problem,
    path: "/roster",
  });
}

/** Final score posted for a matchup. */
export async function notifyMatchupResult(opts: {
  leagueId: string;
  teamId: string;
  week: number;
  won: boolean;
  tie?: boolean;
  myScore: number;
  theirScore: number;
  opponentName: string;
  topPlayer?: { name: string; points: number } | null;
}) {
  if (!(await once(`matchup-final:${opts.leagueId}:${opts.week}:${opts.teamId}`))) return;
  const owner = await teamOwner(opts.teamId);
  if (!owner.userIds.length) return;
  const line = `${r1(opts.myScore)} – ${r1(opts.theirScore)}`;
  const title = opts.tie
    ? `Week ${opts.week} ended in a tie, ${line}`
    : opts.won
      ? `You won ${line}`
      : `You lost ${line}`;
  const top = opts.topPlayer
    ? ` ${opts.topPlayer.name} led you with ${r1(opts.topPlayer.points)}.`
    : "";
  await notify(owner.userIds, "matchup_results", {
    title,
    body: `Week ${opts.week} vs ${opts.opponentName}.${top}`.trim(),
    path: inLeague("/scores", opts.leagueId),
  });
}

/** The weekly recap just got written. */
export async function notifyRecapPosted(opts: {
  leagueId: string;
  week: number;
  headline: string;
}) {
  if (!(await once(`recap:${opts.leagueId}:${opts.week}`))) return;
  const ids = await leagueMemberIds(opts.leagueId);
  if (!ids.length) return;
  await notify(ids, "weekly_recap", {
    title: `Week ${opts.week} recap is up`,
    body: opts.headline.slice(0, 140),
    path: inLeague("/recap", opts.leagueId),
  });
}

/* ---------- Playoffs ---------- */

export async function notifyPlayoffSeeding(opts: {
  leagueId: string;
  seeds: { teamId: string; seed: number }[];
  missed: string[];
}) {
  if (!(await once(`playoff-seeds:${opts.leagueId}`))) return;
  const league = await leagueName(opts.leagueId);
  for (const s of opts.seeds) {
    const owner = await teamOwner(s.teamId);
    if (!owner.userIds.length) continue;
    await notify(owner.userIds, "playoffs", {
      title: `You're in the ${league} playoffs`,
      body: `${owner.name} locked the ${s.seed} seed. Bracket is set — check your first matchup.`,
      path: inLeague("/playoffs", opts.leagueId),
    });
  }
  for (const teamId of opts.missed) {
    const owner = await teamOwner(teamId);
    if (!owner.userIds.length) continue;
    await notify(owner.userIds, "playoffs", {
      title: "Season's over for you",
      body: `${owner.name} missed the ${league} playoffs. Draft picks and keepers are next.`,
      path: inLeague("/playoffs", opts.leagueId),
    });
  }
}

/** Rivalry of the Week: tell the two teams. Once per league week. */
export async function notifyRivalryWeek(opts: { leagueId: string; week: number; homeId: string; awayId: string; score: number; reason: string | null }) {
  if (!(await once(`rivalry-week:${opts.leagueId}:${opts.week}`))) return;
  const [home, away] = await Promise.all([teamOwner(opts.homeId), teamOwner(opts.awayId)]);
  for (const [me, them] of [[home, away], [away, home]] as const) {
    if (!me.userIds.length) continue;
    await notify(me.userIds, "rivalry", {
      title: `Rivalry week: ${me.name} vs ${them.name}`,
      body: `Rivalry of the Week in your league (score ${opts.score}).${opts.reason ? ` ${opts.reason.replace(/[.!]$/, "")}.` : ""}`,
      path: inLeague("/rivalries", opts.leagueId),
    });
  }
}

/** A playoff round is set: tell both teams what's on the line. Once per team per week. */
export async function notifyPlayoffRound(opts: { leagueId: string; week: number; teamId: string; opponentId: string; label: string; stakes: string }) {
  if (!(await once(`playoff-round:${opts.leagueId}:${opts.week}:${opts.teamId}`))) return;
  const [owner, opp] = await Promise.all([teamOwner(opts.teamId), teamOwner(opts.opponentId)]);
  if (!owner.userIds.length) return;
  await notify(owner.userIds, "playoffs", {
    title: `${opts.label}: ${owner.name} vs ${opp.name}`,
    body: opts.stakes,
    path: inLeague("/playoffs", opts.leagueId),
  });
}

/** Knocked out of the playoffs. Once per team per season. */
export async function notifyEliminated(opts: { leagueId: string; teamId: string; byId: string; label: string; season: number }) {
  if (!(await once(`playoff-out:${opts.leagueId}:${opts.season}:${opts.teamId}`))) return;
  const [owner, by] = await Promise.all([teamOwner(opts.teamId), teamOwner(opts.byId)]);
  if (!owner.userIds.length) return;
  await notify(owner.userIds, "playoffs", {
    title: "Your playoff run is over",
    body: `${owner.name} fell to ${by.name} in the ${opts.label}. Awards Night and your Season Wrapped open after the title game.`,
    path: inLeague("/playoffs", opts.leagueId),
  });
}

export async function notifyChampion(opts: { leagueId: string; teamId: string; score?: string }) {
  if (!(await once(`champion:${opts.leagueId}:${opts.teamId}`))) return;
  const [owner, league, ids] = await Promise.all([
    teamOwner(opts.teamId),
    leagueName(opts.leagueId),
    leagueMemberIds(opts.leagueId),
  ]);
  if (!ids.length) return;
  await notify(ids, "playoffs", {
    title: `${owner.name} wins ${league}`,
    body: opts.score ? `Final: ${opts.score}. Trophy room updated.` : "Trophy room updated.",
    path: inLeague("/trophy-room", opts.leagueId),
  });
}

/* ---------- League ---------- */

/** Commissioner announcement to the whole league. */
export async function notifyAnnouncement(opts: {
  leagueId: string;
  authorId: string;
  body: string;
}) {
  const ids = await leagueMemberIds(opts.leagueId, opts.authorId);
  if (ids.length === 0) return;
  await notify(ids, "league_announcements", {
    title: `${await leagueName(opts.leagueId)} — commissioner update`,
    body: opts.body.slice(0, 140),
    path: inLeague("/", opts.leagueId),
  });
}

/** The spotlighted matchup for the week. */
export async function notifyGameOfWeek(opts: {
  leagueId: string;
  week: number;
  homeTeamId: string;
  awayTeamName?: string | null;
  actorId: string;
}) {
  if (!(await once(`gow:${opts.leagueId}:${opts.week}:${opts.homeTeamId}`))) return;
  const [home, ids] = await Promise.all([
    teamOwner(opts.homeTeamId),
    leagueMemberIds(opts.leagueId, opts.actorId),
  ]);
  if (!ids.length) return;
  await notify(ids, "league_announcements", {
    title: `Game of the Week — Week ${opts.week}`,
    body: opts.awayTeamName
      ? `${opts.awayTeamName} at ${home.name} is the one to watch.`
      : `${home.name} is in the spotlight this week.`,
    path: inLeague("/", opts.leagueId),
  });
}

/** Someone new joined the league. */
export async function notifyMemberJoined(opts: {
  leagueId: string;
  newUserId: string;
  newUserName: string;
}) {
  const [ids, league] = await Promise.all([
    leagueMemberIds(opts.leagueId, opts.newUserId),
    leagueName(opts.leagueId),
  ]);
  if (!ids.length) return;
  await notify(ids, "league_announcements", {
    title: `${opts.newUserName} joined ${league}`,
    body: "Say hello in league chat.",
    path: inLeague("/chat", opts.leagueId),
  });
}

/* ---------- Daily Five ---------- */

/** How your five picks finished for the day. */
export async function notifyDailyPicksResult(opts: {
  userId: string;
  sport: string;
  date: string;
  total: number;
  rank?: number | null;
  entries?: number | null;
  bestPlayer?: { name: string; score: number } | null;
}) {
  if (!(await once(`daily-picks:${opts.userId}:${opts.sport}:${opts.date}`))) return;
  const place =
    opts.rank && opts.entries ? `#${opts.rank} of ${opts.entries} today` : "Results are in";
  const best = opts.bestPlayer
    ? ` ${opts.bestPlayer.name} led you with a ${Math.round(opts.bestPlayer.score)} BB Score.`
    : "";
  await notify([opts.userId], "daily_picks", {
    title: `${opts.sport.toUpperCase()} Daily Five: ${Math.round(opts.total)} points`,
    body: `${place}.${best}`,
    path: "/live/leaderboard",
  });
}

/** Your picks are about to lock for the day. */
export async function notifyDailyPicksLock(opts: {
  userId: string;
  sport: string;
  date: string;
  filled: number;
}) {
  if (!(await once(`daily-picks-lock:${opts.userId}:${opts.sport}:${opts.date}`))) return;
  await notify([opts.userId], "daily_picks", {
    title: `${opts.sport.toUpperCase()} picks lock soon`,
    body:
      opts.filled === 0
        ? "You haven't picked anyone yet — grab five players before the first game."
        : `You've only got ${opts.filled} of 5 in. Finish your lineup before first tip.`,
    path: "/live",
  });
}

/** Record Watch: league history about to be made in a live game. Sent once per item per week. */
export async function notifyRecordWatch(opts: {
  leagueId: string;
  season: number;
  week: number;
  key: string;
  /** Team owners to tell; empty means the whole league. */
  teamIds: string[];
  title: string;
  body: string;
}) {
  if (!(await once(`record-watch:${opts.leagueId}:${opts.season}:${opts.week}:${opts.key}`))) return;
  const users = opts.teamIds.length
    ? ((await Promise.all(opts.teamIds.map(teamOwner))).flatMap((o) => o.userIds))
    : await leagueMemberIds(opts.leagueId);
  if (users.length) await notify(users, "matchup_results", { title: opts.title, body: opts.body, path: inLeague("/war-room", opts.leagueId) });
}

/** League rule votes: a new vote opened, or one was decided. */
export async function notifyRuleVote(opts: {
  leagueId: string;
  proposalId: string;
  kind: "open" | "passed" | "failed";
  title: string;
  actorId?: string;
  yes?: number;
  no?: number;
}) {
  if (!(await once(`rule-vote:${opts.proposalId}:${opts.kind}`))) return;
  const ids = await leagueMemberIds(opts.leagueId, opts.actorId);
  if (!ids.length) return;
  const league = await leagueName(opts.leagueId);
  const message =
    opts.kind === "open"
      ? { title: `${league}: new rule vote`, body: `"${opts.title}" — cast your vote.` }
      : { title: `${league}: rule ${opts.kind}`, body: `"${opts.title}" ${opts.kind}, ${opts.yes ?? 0}–${opts.no ?? 0}.${opts.kind === "passed" ? " It's now in the rulebook." : ""}` };
  await notify(ids, "league_announcements", { ...message, path: inLeague("/rules", opts.leagueId) });
}

/** Trade re-grade check-in for one team in a deal (four weeks later, season end). */
export async function notifyTradeRegrade(opts: {
  leagueId: string;
  tradeId: string;
  teamId: string;
  milestone: string;
  title: string;
  body: string;
}) {
  if (!(await once(`trade-regrade:${opts.tradeId}:${opts.milestone}:${opts.teamId}`))) return;
  const owner = await teamOwner(opts.teamId);
  if (!owner.userIds.length) return;
  await notify(owner.userIds, "trades", { title: opts.title, body: opts.body, path: inLeague("/trades?tab=history", opts.leagueId) });
}
