/**
 * Automatic Discord posts (I/O). Each post is claimed in discord_posts before
 * it's sent, so it goes out exactly once; if Discord refuses, the claim is
 * released and the next run tries again. Channels without a webhook secret
 * are skipped silently. Posts never ping anyone (allowed_mentions none).
 */
import { DISCORD_CHANNELS, cleanDiscordMessage, isDiscordWebhook, retryAfterMs, type DiscordChannelKey } from "./discord-post";
import type { DiscordPayload, PlannedPost } from "./discord-auto";

type Db = any;

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

function webhookFor(channel: DiscordChannelKey): string | null {
  const c = DISCORD_CHANNELS.find((x) => x.key === channel);
  const url = c ? process.env[c.secret] : undefined;
  return isDiscordWebhook(url) ? url.trim() : null;
}

function clip(s: string | undefined, n: number) {
  return s && s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** Discord limits: title 256, description 4096, field value 1024, 25 fields. */
function safePayload(p: DiscordPayload) {
  return {
    ...(p.content ? { content: cleanDiscordMessage(p.content) } : {}),
    ...(p.embeds
      ? {
          embeds: p.embeds.slice(0, 10).map((e) => ({
            ...e,
            title: clip(e.title, 256),
            description: clip(e.description, 4096),
            fields: e.fields?.slice(0, 25).map((f) => ({ ...f, name: clip(f.name, 256)!, value: clip(f.value, 1024)! })),
          })),
        }
      : {}),
    allowed_mentions: { parse: [] as string[] },
  };
}

async function send(url: string, payload: DiscordPayload): Promise<{ ok: boolean; id: string | null; gone: boolean }> {
  const body = JSON.stringify(safePayload(payload));
  const go = () => fetch(`${url}?wait=true`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
  let res = await go();
  if (res.status === 429) {
    const j: unknown = await res.json().catch(() => null);
    await new Promise((r) => setTimeout(r, retryAfterMs(j, res.headers.get("retry-after"))));
    res = await go();
  }
  if (!res.ok) {
    console.error("[discord-auto] post failed", res.status, (await res.text().catch(() => "")).slice(0, 200));
    return { ok: false, id: null, gone: res.status === 401 || res.status === 404 };
  }
  const m = (await res.json().catch(() => null)) as { id?: string } | null;
  return { ok: true, id: m?.id ?? null, gone: false };
}

/** Claim, send, record. Returns true when a message went out. */
export async function postOnce(db: Db, post: PlannedPost): Promise<boolean> {
  const url = webhookFor(post.channel);
  if (!url) return false;
  const { data: claimed, error } = await db.from("discord_posts").upsert({ key: post.key, channel: post.channel }, { onConflict: "key", ignoreDuplicates: true }).select("key");
  if (error || !claimed?.length) return false;
  const r = await send(url, post.payload).catch(() => ({ ok: false, id: null, gone: false }));
  if (!r.ok) {
    await db.from("discord_posts").delete().eq("key", post.key);
    return false;
  }
  if (r.id) await db.from("discord_posts").update({ message_id: r.id }).eq("key", post.key);
  return true;
}

/** Mark keys as done without sending (first-run baseline for What's New). */
async function markDone(db: Db, rows: Array<{ key: string; channel: DiscordChannelKey }>) {
  if (rows.length) await db.from("discord_posts").upsert(rows, { onConflict: "key", ignoreDuplicates: true });
}

async function posted(db: Db, keys: string[]): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const { data } = await db.from("discord_posts").select("key").in("key", keys);
  return new Set(((data ?? []) as Array<{ key: string }>).map((r) => r.key));
}

export async function runDiscordAuto(now: Date = new Date()) {
  const db = await admin();
  // Before 0200 is applied the table is missing: do nothing.
  const probe = await db.from("discord_posts").select("key").limit(1);
  if (probe.error) return { skipped: "discord_posts missing" };
  const live = new Set(DISCORD_CHANNELS.filter((c) => webhookFor(c.key)).map((c) => c.key));
  if (!live.size) return { skipped: "no webhooks" };

  const auto = await import("./discord-auto");
  const { easternNow } = await import("./weekly-recap");
  const { easternDayKey } = await import("./sports-config");
  const clock = easternNow(now);
  const sent: string[] = [];
  const fire = async (p: PlannedPost | null) => {
    if (p && live.has(p.channel) && (await postOnce(db, p))) sent.push(p.key);
  };

  // 1. Sunday Sweat: NFL live alerts and finals (any NFL day), Sunday recap.
  if (live.has("sunday_sweat")) {
    const days = [easternDayKey(now, -1), easternDayKey(now)];
    const { data: rows } = await db.from("sport_games").select("*").eq("sport", "nfl").in("game_date", days).in("status", ["in", "post"]);
    const { toGame } = await import("./sports-scores.server");
    const games = ((rows ?? []) as Record<string, unknown>[]).map((r) => toGame(r));
    // Finals only within a few hours of the game, so a first run never floods old results.
    const fresh = games.filter((g) => g.status === "in" || Date.now() - Date.parse(g.updatedAt || "") < 4 * 3_600_000);
    const alerts = auto.sweatAlerts(fresh);
    const done = await posted(db, alerts.map((a) => a.key));
    for (const a of alerts) if (!done.has(a.key)) await fire(a);
    // The Sunday recap goes out after the last Sunday game ends (Sunday night or early Monday).
    const sunday = clock.weekday === 0 ? easternDayKey(now) : clock.weekday === 1 && clock.hour < 12 ? easternDayKey(now, -1) : null;
    if (sunday) await fire(auto.sundayRecap(sunday, games));
  }

  // 2. Weekly Lab posts from the public PPR snapshot.
  const due = auto.weeklyDue(clock);
  if ((due.waivers && live.has("waivers")) || (due.rankings && live.has("rankings_talk")) || (due.startSit && live.has("start_sit"))) {
    const { data: snap } = await db.from("public_lab_snapshots").select("pool, intel").eq("preset", "ppr").maybeSingle();
    const pool = snap?.pool as import("./lab").LabPool | undefined;
    const intel = (snap?.intel ?? null) as import("./lab-boards").LabIntel | null;
    if (pool?.players?.length) {
      const { week, season } = pool;
      const keys = [`waivers:${season}:${week}`, `rankings:${season}:${week}`, `startsit:${season}:${week}`];
      const done = await posted(db, keys);
      const rostered = intel?.rostered ?? {};
      const boards = await import("./lab-boards");

      if (due.rankings && !done.has(keys[1]!)) await fire(auto.rankingsPost(pool.players, week, season));

      if (due.waivers && !done.has(keys[0]!)) {
        const free = pool.players.filter((p) => (rostered[p.id] ?? 0) < 50 && ["QB", "RB", "WR", "TE"].includes(p.pos));
        const movers = boards.waiverRisers(free, intel, 100, pool.weeksLeft);
        const moverIds = new Set(movers.map((m) => m.player.id));
        const picks = [
          ...movers.slice(0, 12).map((m) => ({ player: m.player, rostered: m.rostered ?? rostered[m.player.id] ?? null, note: m.note ?? `${m.kind} up to ${Math.round(m.now)}` })),
          ...free.filter((p) => !moverIds.has(p.id) && p.ros > 0).sort((a, b) => b.ros - a.ros).slice(0, 12).map((p) => ({ player: p, rostered: rostered[p.id] ?? null, note: `${(Math.round(p.perWeek * 10) / 10).toFixed(1)} pts/wk rest of season` })),
        ];
        await fire(auto.waiversPost(picks, week, season));
      }

      if (due.startSit && !done.has(keys[2]!)) {
        const ranks = boards.matchupRanks(intel);
        const rankOf = (p: { opp: string | null; pos: string }) => (p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null);
        const byId = new Map(pool.players.map((p) => [p.id, p]));
        const { starts, sits } = auto.pickStartSit(pool.players, rostered, rankOf, (bp, rank) => {
          const full = byId.get(bp.id)!;
          return boards.startReason(full, boards.usageSummary(intel?.usage[bp.id]), rank);
        });
        await fire(auto.startSitPost(starts, sits, week, season));
      }
    }
  }

  // 3. Show your squad: today's rarest pulls (Hide my pulls is respected by topPulls).
  if (live.has("show_your_squad")) {
    const { topPulls } = await import("./packs.server");
    const { FINISH_LABEL } = await import("./my-week");
    const { pulls } = await topPulls(db, 20).catch(() => ({ pulls: [] as Awaited<ReturnType<typeof topPulls>>["pulls"] }));
    const big = pulls.filter((p) => p.alert && Date.now() - Date.parse(p.card.acquiredAt) < 2 * 3_600_000);
    const posts = big.map((p) => auto.pullPost({
      id: p.id,
      username: p.username || p.displayName,
      finishLabel: FINISH_LABEL[p.card.finish] ?? p.card.finish,
      name: p.card.name,
      team: p.card.team,
      finalScore: p.card.finalScore,
      serial: p.card.serial,
      printRun: p.card.printRun,
      setName: p.card.setName,
    }));
    const done = await posted(db, posts.map((p) => p.key));
    for (const p of posts.slice(0, 5)) if (!done.has(p.key)) await fire(p);
  }

  // 4. Announcements: new What's New lines. First run records the current list without posting it.
  if (live.has("announcements")) {
    const { RECENT_HIGHLIGHTS, visibleHighlights } = await import("./whats-new");
    const { ballerShown } = await import("./baller.server");
    const { readRebuildPublic } = await import("./rebuild-flag.server");
    const rebuildOn = (await readRebuildPublic().catch(() => ({ enabled: false }))).enabled;
    const posts = visibleHighlights(RECENT_HIGHLIGHTS, await ballerShown(db), rebuildOn).map((l) => auto.announcementPost(l));
    const baseline = await posted(db, ["announce:baseline"]);
    if (!baseline.size) {
      await markDone(db, [{ key: "announce:baseline", channel: "announcements" }, ...posts.map((p) => ({ key: p.key, channel: p.channel }))]);
    } else {
      const done = await posted(db, posts.map((p) => p.key));
      // Oldest first, at most two a run.
      for (const p of posts.filter((x) => !done.has(x.key)).reverse().slice(0, 2)) await fire(p);
    }
  }

  return { sent };
}
