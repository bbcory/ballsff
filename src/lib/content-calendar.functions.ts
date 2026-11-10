import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStudioAccess } from "./creator-access";

/**
 * Content calendar for the Creator Studio. The whole team can see it; only the
 * site admin plans, assigns and approves. A creator works the posts assigned
 * to them: edit the graphic, submit it for approval, and mark TikTok posts
 * posted once the admin approved them. X posts publish themselves after
 * approval, so a creator never posts to the BB Sports X account directly.
 */

type Ctx = { userId: string; supabase: { rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> } };

async function roles(context: Ctx) {
  const [{ data: studio, error }, { data: admin }] = await Promise.all([
    context.supabase.rpc("can_access_creator_studio"),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
  ]);
  assertStudioAccess(studio as boolean | null, error);
  return { admin: admin === true };
}

async function load() {
  return await import("./content-calendar.server");
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Plain reason for a failed calendar read: almost always the database update hasn't been applied yet. */
function calendarError(error: { code?: string; message?: string }) {
  console.error("[content-calendar]", error.code, error.message);
  if (error.code === "42P01" || /relation .*content_calendar.* does not exist|Could not find the table/i.test(error.message ?? "")) return "The calendar's database update isn't applied yet. Publish in Lovable (Publish, then Update) and open it again.";
  if (error.code === "42703" || /column .* does not exist/i.test(error.message ?? "")) return "The calendar needs its second database update (0202). Publish in Lovable again and reopen.";
  return `Couldn't load the calendar (${error.code ?? "unknown"}: ${(error.message ?? "").slice(0, 120)}).`;
}

export const getContentCalendar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ from: day, to: day }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    const s = await load();
    const conn = await s.db();
    let { data: rows, error } = await conn.from("content_calendar").select("*").gte("day", data.from).lte("day", data.to).order("post_at");
    if (error) throw new Error(calendarError(error));
    // First visit after setup: plan the next three weeks right away instead of waiting for the job.
    if (admin && !error && !(rows ?? []).length) {
      await s.ensurePlan(21).catch(() => null);
      ({ data: rows, error } = await conn.from("content_calendar").select("*").gte("day", data.from).lte("day", data.to).order("post_at"));
    }
    if (error) throw new Error(calendarError(error));
    let list = (rows ?? []) as import("./content-calendar.server").CalendarRow[];
    // Posts filled before the 4-per-story / 3-per-feed limit get re-picked so they fit a phone.
    const tooFull = list.filter((r) => ["ready", "planned"].includes(r.status) && r.config && typeof r.config === "object" && (() => {
      const c = r.config as { ids?: unknown[]; games?: unknown[]; rows?: unknown[] };
      const max = r.platform === "tiktok" ? 4 : 3, n = Math.max(c.ids?.length ?? 0, c.games?.length ?? 0, c.rows?.length ?? 0);
      return n > (c.games || c.rows ? 4 : max);
    })()).slice(0, 12);
    if (tooFull.length) {
      for (const r of tooFull) await s.prepareUpcoming(Date.now(), r.id).catch(() => null);
      ({ data: rows } = await conn.from("content_calendar").select("*").gte("day", data.from).lte("day", data.to).order("post_at"));
      list = (rows ?? []) as import("./content-calendar.server").CalendarRow[];
    }
    // Posts due within 36 hours that still have nothing on them get filled now, so the screen never depends on the background job.
    const soon = Date.now() + 36 * 3_600_000;
    if (list.some((r) => r.status === "planned" && Date.parse(r.post_at) <= soon && Date.parse(r.post_at) >= Date.now() - 3_600_000)) {
      await s.prepareUpcoming().catch((e) => console.error("[content-calendar] prepare on open failed", e));
      ({ data: rows } = await conn.from("content_calendar").select("*").gte("day", data.from).lte("day", data.to).order("post_at"));
      list = (rows ?? []) as import("./content-calendar.server").CalendarRow[];
    }
    const ids = [...new Set(list.flatMap((r) => [r.assignee, r.approved_by, r.posted_by]).filter((x): x is string => Boolean(x)))];
    const { data: people } = ids.length ? await conn.from("profiles").select("user_id, display_name, username").in("user_id", ids) : { data: [] };
    const names = Object.fromEntries((people ?? []).map((p: { user_id: string; display_name: string | null; username: string | null }) => [p.user_id, p.display_name || p.username || "Creator"]));
    const { xKeysFrom } = await import("./x-post");
    const xConnected = Boolean(xKeysFrom(process.env as Record<string, string | undefined>));
    // Is the every-2-minutes X poster actually running? If it's quiet and posts are due, send them now.
    let publisher: { lastRun: string | null; lastResult: string | null } | null = null;
    if (admin) {
      const { data: lock } = await conn.from("job_locks").select("last_run_at, last_result").eq("job", "social-publish").maybeSingle();
      publisher = { lastRun: (lock?.last_run_at as string | null) ?? null, lastResult: (lock?.last_result as string | null) ?? null };
      const quiet = !publisher.lastRun || Date.now() - Date.parse(publisher.lastRun) > 10 * 60_000;
      if (quiet && xConnected && list.some((r) => r.platform === "x" && r.status === "approved" && Date.parse(r.post_at) <= Date.now())) {
        await s.publishDue().catch((e) => console.error("[content-calendar] publish on open failed", e));
        ({ data: rows } = await conn.from("content_calendar").select("*").gte("day", data.from).lte("day", data.to).order("post_at"));
        list = (rows ?? []) as import("./content-calendar.server").CalendarRow[];
      }
    }
    return { rows: list.map((r) => ({ ...r, image_path: r.image_path ? "saved" : null })), names, me: context.userId, admin, xConnected, publisher };
  });

/** Site admin: the studio team for assigning jobs. */
export const getCalendarTeam = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) return [];
    const { data, error } = await context.supabase.rpc("creator_team_directory", { search_text: "" });
    if (error) throw new Error("Couldn't load the team.");
    return (data ?? []) as { user_id: string; display_name: string; username: string; studio_role: string }[];
  });

async function rowFor(id: string) {
  const s = await load();
  const conn = await s.db();
  const { data } = await conn.from("content_calendar").select("*").eq("id", id).maybeSingle();
  if (!data) throw new Error("That post isn't on the calendar anymore.");
  return { s, conn, row: data as import("./content-calendar.server").CalendarRow };
}

const now = () => new Date().toISOString();

export const updateCalendarItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    assignee: z.string().uuid().nullable().optional(),
    status: z.enum(["planned", "ready", "skipped"]).optional(),
    caption: z.string().max(2200).optional(),
    notes: z.string().max(500).optional(),
    postTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    config: z.unknown().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    const { conn, row } = await rowFor(data.id);
    const mine = row.assignee === context.userId;
    if (!admin && !mine) throw new Error("Only the admin or the assigned creator can change this post.");
    if (!admin && (data.assignee !== undefined || data.status !== undefined || data.postTime !== undefined)) throw new Error("Only the admin can reassign, reschedule or skip posts.");
    if (["posted"].includes(row.status) && data.config !== undefined) throw new Error("This post already went out.");
    const patch: Record<string, unknown> = { updated_at: now() };
    if (data.assignee !== undefined) { patch["assignee"] = data.assignee; patch["reminded_at"] = null; }
    if (data.status !== undefined) patch["status"] = data.status;
    if (data.caption !== undefined) patch["caption"] = data.caption;
    if (data.notes !== undefined) patch["notes"] = data.notes;
    if (data.config !== undefined) patch["config"] = data.config;
    if (data.postTime !== undefined) {
      const { easternToUtc, handScheduled, snapTime } = await import("./content-plan");
      // TikTok Studio only schedules on 5-minute marks.
      const t = handScheduled(row.platform) ? snapTime(data.postTime) : data.postTime;
      patch["post_time"] = t; patch["post_at"] = easternToUtc(row.day, t); patch["reminded_at"] = null;
    }
    // Edits after approval need a fresh approval.
    if (row.status === "approved" && (data.config !== undefined || data.caption !== undefined) && !admin) patch["status"] = "submitted";
    const { error } = await conn.from("content_calendar").update(patch).eq("id", data.id);
    if (error) throw new Error("Couldn't save this post.");
    // The admin left a note or sent the post back: tell the creator, so they don't have to keep checking.
    const noteChanged = admin && data.notes !== undefined && data.notes.trim() && data.notes !== row.notes;
    const sentBack = admin && (data.status === "planned" || data.status === "ready") && (row.status === "submitted" || row.status === "approved");
    if (row.assignee && row.assignee !== context.userId && (noteChanged || sentBack)) {
      const { notify } = await import("./notify.server");
      await notify([row.assignee], "league_announcements", {
        title: sentBack ? `Sent back: ${row.title}` : `New note on ${row.title}`,
        body: (noteChanged ? data.notes!.trim() : "Open the calendar to see what changed.").slice(0, 200),
        path: "/admin/creator",
      }).catch(() => null);
    }
    if (data.assignee && data.assignee !== context.userId) {
      const { notify } = await import("./notify.server");
      await notify([data.assignee], "league_announcements", { title: `New post job: ${row.title}`, body: `${row.platform === "x" ? "X" : row.platform === "tiktok" ? "TikTok" : "Instagram"} · ${row.day} at ${row.post_time} ET. Open the calendar in Creator Studio.`, path: "/admin/creator" }).catch(() => null);
    }
    return { ok: true };
  });

/** Site admin: assign every post on one app in a date range to one person (or nobody). */
export const assignCalendarRange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ from: day, to: day, platform: z.enum(["x", "tiktok", "instagram", "all"]), assignee: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) throw new Error("Only the admin assigns posts.");
    const s = await load();
    const conn = await s.db();
    let q = conn.from("content_calendar").update({ assignee: data.assignee, reminded_at: null, updated_at: now() }).gte("day", data.from).lte("day", data.to).not("status", "in", "(posted,skipped)");
    if (data.platform !== "all") q = q.eq("platform", data.platform);
    const { error } = await q;
    if (error) throw new Error("Couldn't assign those posts.");
    if (data.assignee && data.assignee !== context.userId) {
      const { notify } = await import("./notify.server");
      await notify([data.assignee], "league_announcements", { title: "You have new post jobs", body: `${data.platform === "all" ? "All posts" : data.platform === "x" ? "X posts" : data.platform === "tiktok" ? "TikTok posts" : "Instagram posts"} from ${data.from} to ${data.to}. Open the calendar in Creator Studio.`, path: "/admin/creator" }).catch(() => null);
    }
    return { ok: true };
  });

/** Re-pick players for one post from the latest data. */
export const refreshCalendarItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    const { s, row } = await rowFor(data.id);
    if (!admin && row.assignee !== context.userId) throw new Error("Only the admin or the assigned creator can refresh this post.");
    if (["posted", "approved"].includes(row.status)) throw new Error("Approved or posted posts can't be refreshed.");
    return s.prepareUpcoming(Date.now(), row.id, { different: Boolean(row.config) });
  });

const imageInput = z.object({
  id: z.string().uuid(),
  image: z.string().min(100).max(9_000_000).nullable(),
  mime: z.enum(["image/png", "image/jpeg"]).default("image/png"),
  caption: z.string().max(2200),
  config: z.unknown(),
});

function bytesOf(b64: string) {
  const raw = atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Creator: send the finished post to the admin. */
export const submitCalendarItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => imageInput.omit({ image: true, mime: true }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    const { conn, row } = await rowFor(data.id);
    if (!admin && row.assignee !== context.userId) throw new Error("This post isn't assigned to you.");
    if (["posted"].includes(row.status)) throw new Error("This post already went out.");
    await conn.from("content_calendar").update({ status: "submitted", caption: data.caption, config: data.config, updated_at: now() }).eq("id", data.id);
    const { data: admins } = await conn.from("user_roles").select("user_id").eq("role", "admin");
    const { notify } = await import("./notify.server");
    await notify((admins ?? []).map((a: { user_id: string }) => a.user_id), "league_announcements", { title: `Ready for approval: ${row.title}`, body: `${row.platform === "x" ? "X" : "TikTok"} · ${row.day} at ${row.post_time} ET`, path: `/admin/creator?tab=calendar&post=${row.id}` }).catch(() => null);
    return { ok: true };
  });

/**
 * Site admin: approve a post. For X the rendered graphic is saved privately
 * and posts itself at its time (right away if the time has passed). For
 * TikTok the assignee gets the go-ahead to post it by hand.
 */
export const approveCalendarItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => imageInput.parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) throw new Error("Only the admin approves posts.");
    const { s, conn, row } = await rowFor(data.id);
    if (row.status === "posted") throw new Error("This post already went out.");
    let image_path: string | null = row.image_path;
    if (row.platform === "x") {
      if (!data.image) throw new Error("Render the graphic before approving an X post.");
      const bytes = bytesOf(data.image);
      if (bytes.length > 5 * 1024 * 1024) throw new Error("This image is over X's 5 MB limit.");
      const ext = data.mime === "image/jpeg" ? "jpg" : "png";
      image_path = `${row.id}.${ext}`;
      const { error } = await conn.storage.from(s.BUCKET).upload(image_path, bytes, { contentType: data.mime, upsert: true });
      if (error) throw new Error("Couldn't save the graphic for posting. Try again.");
      const { xLength } = await import("./x-post");
      if (xLength(data.caption) > 280) throw new Error("X posts are 280 characters or fewer (links count as 23, most emoji as 2).");
    }
    await conn.from("content_calendar").update({ status: "approved", caption: data.caption, config: data.config, image_path, approved_by: context.userId, approved_at: now(), error: null, reminded_at: null, updated_at: now() }).eq("id", data.id);
    if (row.assignee && row.assignee !== context.userId && row.platform !== "x") {
      const { notify } = await import("./notify.server");
      await notify([row.assignee], "league_announcements", { title: `Approved: ${row.title}`, body: `Post it on TikTok at ${row.post_time} ET, then tap Mark posted.`, path: `/admin/creator?tab=calendar&post=${row.id}` }).catch(() => null);
    }
    const due = row.platform === "x" && Date.parse(row.post_at) <= Date.now();
    if (due) {
      const { row: fresh } = await rowFor(data.id);
      try {
        const posted = await s.publishX(fresh);
        return { ok: true, posted: posted.url };
      } catch (e) {
        // The 2-minute timer got there first — that's fine, it's going out.
        if (e instanceof s.AlreadySending) return { ok: true, posted: null };
        throw e;
      }
    }
    return { ok: true, posted: null };
  });

/** Site admin: publish an approved X post right now. */
export const postCalendarNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) throw new Error("Only the admin posts to X.");
    const { s, conn, row } = await rowFor(data.id);
    if (row.platform !== "x") throw new Error("Only X posts publish from here.");
    if (!["approved", "failed"].includes(row.status)) throw new Error("Approve this post first.");
    try { return { ok: true, url: (await s.publishX(row)).url }; } catch (e) {
      if (e instanceof s.AlreadySending) throw new Error("This post is already going out. Refresh in a moment.");
      const message = e instanceof Error ? e.message : "X post failed.";
      await conn.from("content_calendar").update({ status: "failed", error: message, updated_at: now() }).eq("id", data.id);
      throw new Error(message);
    }
  });

/** The admin, or the assigned creator after approval, marks a hand-posted (TikTok) post as done. */
export const markCalendarPosted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), url: z.string().url().max(400).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    const { conn, row } = await rowFor(data.id);
    if (!admin && !(row.assignee === context.userId && row.status === "approved")) throw new Error("The admin approves this post before it goes out.");
    if (data.url && !/^https:\/\/(www\.|vm\.|m\.)?(tiktok|instagram|x|twitter)\.com\//i.test(data.url)) throw new Error("That doesn't look like a TikTok, Instagram or X link.");
    await conn.from("content_calendar").update({ status: "posted", posted_by: context.userId, posted_at: now(), post_url: data.url, updated_at: now() }).eq("id", data.id);
    return { ok: true };
  });

/** Site admin: check the X keys without posting (who they belong to, whether they can post) and the auto-poster's state. */
export const checkXConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) throw new Error("Only the admin checks X.");
    const { xKeysFrom, checkXAccount } = await import("./x-post");
    const keys = xKeysFrom(process.env as Record<string, string | undefined>);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: lock } = await supabaseAdmin.from("job_locks").select("last_run_at, last_result").eq("job", "social-publish").maybeSingle();
    const poster = { lastRun: (lock?.last_run_at as string | null) ?? null, lastResult: (lock?.last_result as string | null) ?? null };
    if (!keys) return { ok: false, message: "X isn't connected: add X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN and X_ACCESS_SECRET in Lovable Cloud secrets.", poster };
    const account = await checkXAccount(keys).catch((e) => ({ ok: false, username: null, access: null, message: e instanceof Error ? `Couldn't reach X: ${e.message}` : "Couldn't reach X." }));
    return { ok: account.ok, message: account.message, poster };
  });

/** Site admin: send every failed X post from the last week again (missed ones move to now). */
export const retryFailedXPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) throw new Error("Only the admin posts to X.");
    const s = await import("./content-calendar.server");
    return s.retryFailedX();
  });

/**
 * Site admin: TikToks he scheduled himself in TikTok Studio (from the posting
 * session's pack). They show as Scheduled and switch to Posted at their times;
 * "undo" puts them back to approved.
 */
export const markCalendarScheduled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()).min(1).max(60), undo: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await roles(context as unknown as Ctx);
    if (!admin) throw new Error("Only the admin schedules posts.");
    const s = await load();
    const conn = await s.db();
    const q = conn.from("content_calendar").update({ status: data.undo ? "approved" : "scheduled", updated_at: now() }).in("id", data.ids).neq("platform", "x");
    const { data: rows, error } = await (data.undo ? q.eq("status", "scheduled") : q.in("status", ["ready", "submitted", "approved"])).select("id");
    if (error) throw new Error(error.code === "23514" ? "The calendar's database update (0222) isn't applied yet. Publish in Lovable, then try again." : `Couldn't save: ${error.message}`);
    return { ok: true, count: (rows ?? []).length };
  });
