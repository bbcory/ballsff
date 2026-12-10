/**
 * Growth: personal invite links with a reward for both people, and open leagues
 * anyone can browse and join. The invite reward pays once the new person has
 * checked in on 3 different days, so throwaway accounts earn nothing.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

export const INVITE_REWARD = 500;
export const INVITE_MAX_REWARDS = 10;
const CHECKINS_NEEDED = 3;

/** Record who invited a brand-new account (by the inviter's username). Ignored for older accounts or self-invites. */
export async function recordReferral(newUserId: string, refUsername: string) {
  const conn = await db();
  const key = refUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (!key) return { recorded: false };
  const [{ data: ref }, { data: me }] = await Promise.all([
    conn.from("profiles").select("user_id").eq("username_key", key).maybeSingle(),
    conn.from("profiles").select("created_at").eq("user_id", newUserId).maybeSingle(),
  ]);
  if (!ref?.user_id || ref.user_id === newUserId) return { recorded: false };
  if (me?.created_at && Date.now() - Date.parse(me.created_at) > 2 * 86_400_000) return { recorded: false };
  const { error } = await conn.from("referrals").insert({ referred_user_id: newUserId, referrer_user_id: ref.user_id });
  return { recorded: !error };
}

/** Called after a daily check-in: pays both sides once the new person has 3 check-ins. */
export async function maybeRewardReferral(userId: string) {
  const conn = await db();
  const { data: r } = await conn.from("referrals").select("referrer_user_id, rewarded_at").eq("referred_user_id", userId).maybeSingle();
  if (!r || r.rewarded_at) return { paid: false };
  const { count } = await conn.from("predict_ledger").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("ref_type", "points_daily");
  if ((count ?? 0) < CHECKINS_NEEDED) return { paid: false };
  // Claim the row first so it can only pay once.
  const { data: claimed } = await conn.from("referrals").update({ rewarded_at: new Date().toISOString() }).eq("referred_user_id", userId).is("rewarded_at", null).select("referrer_user_id");
  if (!claimed?.length) return { paid: false };
  const { awardOnce } = await import("./points.server");
  const { count: already } = await conn.from("referrals").select("referred_user_id", { count: "exact", head: true }).eq("referrer_user_id", r.referrer_user_id).not("rewarded_at", "is", null);
  await awardOnce(conn, userId, INVITE_REWARD, "Joined with a friend's invite", "invite_joined", userId, false);
  if ((already ?? 0) <= INVITE_MAX_REWARDS) {
    await awardOnce(conn, r.referrer_user_id, INVITE_REWARD, "A friend you invited joined", "invite_reward", userId, false);
    try { await conn.rpc("points_bonus_packs", { _uid: r.referrer_user_id, _delta: 1 }); } catch { /* bonus pack is a nice-to-have */ }
    try {
      const n = await import("./notify.server");
      const { data: who } = await conn.from("profiles").select("display_name, username").eq("user_id", userId).maybeSingle();
      await n.notify([r.referrer_user_id], "points", { title: "Your invite paid off", body: `${who?.display_name || who?.username || "Your friend"} is in. +${INVITE_REWARD} BB Points and a bonus pack for you.`, path: "/points" });
    } catch { /* best effort */ }
  }
  return { paid: true };
}

export async function inviteSummary(userId: string) {
  const conn = await db();
  const [{ data: prof }, { data: rows }] = await Promise.all([
    conn.from("profiles").select("username").eq("user_id", userId).maybeSingle(),
    conn.from("referrals").select("referred_user_id, created_at, rewarded_at").eq("referrer_user_id", userId).order("created_at", { ascending: false }).limit(50),
  ]);
  const ids = ((rows ?? []) as any[]).map((r) => r.referred_user_id);
  const { data: names } = ids.length ? await conn.from("profiles").select("user_id, display_name, username").in("user_id", ids) : { data: [] };
  const nm = new Map(((names ?? []) as any[]).map((p) => [p.user_id, p.display_name || p.username || "Friend"]));
  return {
    username: (prof?.username ?? "") as string,
    reward: INVITE_REWARD,
    maxRewards: INVITE_MAX_REWARDS,
    friends: ((rows ?? []) as any[]).map((r) => ({ name: nm.get(r.referred_user_id) ?? "Friend", joinedAt: r.created_at as string, rewarded: !!r.rewarded_at })),
  };
}

/* ------------------------------------------------------------ open leagues */

export async function listOpenLeagues() {
  const conn = await db();
  const { data: leagues, error } = await conn.from("leagues").select("id, name, sport, league_format, scoring_format, season_year, open_note, status").eq("open_listing", true).eq("is_test_league", false).limit(100);
  if (error || !leagues?.length) return [];
  const ids = (leagues as any[]).map((l) => l.id);
  const [{ data: teams }, { data: drafts }] = await Promise.all([
    conn.from("teams_v2").select("league_id, owner_user_id").in("league_id", ids),
    conn.from("league_settings").select("league_id, draft_json").in("league_id", ids),
  ]);
  const open = new Map<string, { total: number; empty: number }>();
  for (const t of (teams ?? []) as any[]) {
    const e = open.get(t.league_id) ?? { total: 0, empty: 0 };
    e.total++; if (!t.owner_user_id) e.empty++;
    open.set(t.league_id, e);
  }
  const draftAt = new Map(((drafts ?? []) as any[]).map((d) => [d.league_id, (d.draft_json?.scheduled_at ?? null) as string | null]));
  return (leagues as any[])
    .map((l) => ({ id: l.id as string, name: l.name as string, sport: l.sport as string, format: l.league_format as string, scoring: l.scoring_format as string, season: l.season_year as number, note: (l.open_note ?? "") as string, teams: open.get(l.id)?.total ?? 0, openTeams: open.get(l.id)?.empty ?? 0, draftAt: draftAt.get(l.id) ?? null, status: l.status as string }))
    .filter((l) => l.openTeams > 0)
    .sort((a, b) => b.openTeams - a.openTeams);
}

export async function setOpenListing(leagueId: string, userId: string, open: boolean, note: string) {
  const conn = await db();
  const { data: m } = await conn.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!m || !["commissioner", "co_commissioner"].includes(m.role)) throw new Error("Only the commissioner can list the league.");
  const { hasBlockedTerm } = await import("./word-filter");
  const clean = note.trim().slice(0, 140);
  if (clean && hasBlockedTerm(clean)) throw new Error("Reword the note.");
  const { error } = await conn.from("leagues").update({ open_listing: open, open_note: clean }).eq("id", leagueId);
  if (error) throw new Error(/open_listing/.test(error.message) ? "Open leagues turn on after the next app update." : error.message);
  return { ok: true };
}

/** Join an open league: uses its invite code server-side, so the code never has to be shared. */
export async function joinOpenLeague(leagueId: string, userId: string) {
  const conn = await db();
  const { data: l } = await conn.from("leagues").select("invite_code, open_listing").eq("id", leagueId).maybeSingle();
  if (!l?.open_listing) throw new Error("This league isn't open anymore.");
  const { joinLeagueByCode } = await import("./engine.server");
  return joinLeagueByCode(userId, l.invite_code as string);
}

/* ---------- Where sign-ups come from ---------- */

/** Remember the link tag a new account arrived with (`?src=`). One small row per account; never changed afterwards. */
export async function recordSource(newUserId: string, source: string) {
  const { cleanSource } = await import("./growth-source");
  const src = cleanSource(source);
  if (!src) return { recorded: false };
  const conn = await db();
  const at = new Date().toISOString();
  const { error } = await conn.from("lab_cache").upsert({ key: `growth-src:${newUserId}`, payload: { src, at }, built_at: at }, { onConflict: "key", ignoreDuplicates: true });
  return { recorded: !error };
}

/** Site admin: sign-ups for the last 8 weeks, split by where they came from. */
export async function growthSummary() {
  const { growthWeeks } = await import("./growth-source");
  const conn = await db();
  const since = new Date(Date.now() - 63 * 86_400_000).toISOString();
  const page = async <T,>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null }>) => {
    const out: T[] = [];
    for (let from = 0; from < 20_000; from += 1000) { const { data } = await q(from, from + 999); out.push(...(data ?? [])); if ((data ?? []).length < 1000) break; }
    return out;
  };
  const [profiles, tags, refs, total] = await Promise.all([
    page<{ user_id: string; created_at: string }>((a, b) => conn.from("profiles").select("user_id, created_at").gte("created_at", since).order("created_at").range(a, b)),
    page<{ key: string; payload: { src?: string } | null }>((a, b) => conn.from("lab_cache").select("key, payload").like("key", "growth-src:%").gte("built_at", since).order("key").range(a, b)),
    page<{ referred_user_id: string }>((a, b) => conn.from("referrals").select("referred_user_id").order("referred_user_id").range(a, b)),
    conn.from("profiles").select("user_id", { count: "exact", head: true }).then((r: { count: number | null }) => r.count ?? 0, () => 0),
  ]);
  const sources = new Map(tags.flatMap((t) => (t.payload?.src ? [[t.key.slice("growth-src:".length), String(t.payload.src)] as const] : [])));
  const weeks = growthWeeks({ signups: profiles.map((p) => ({ userId: p.user_id, createdAt: p.created_at })), sources, invited: new Set(refs.map((r) => r.referred_user_id)), now: Date.now() });
  return { weeks, totalAccounts: total as number };
}

