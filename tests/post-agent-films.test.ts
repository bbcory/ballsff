import { beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in database (rows in memory) and a stand-in Buffer: nothing real is read, written or sent.
const store = vi.hoisted(() => ({ rows: [] as Record<string, any>[], gameOpen: false, sent: [] as { text: string }[] }));
vi.mock("@/integrations/supabase/client.server", () => {
  const from = (table: string) => {
    const ok: ((r: Record<string, any>) => boolean)[] = [];
    let patch: Record<string, unknown> | null = null, one = false;
    const run = () => {
      if (table === "site_settings") return { data: { value: { enabled: true, platforms: ["tiktok"], gameOpen: store.gameOpen } }, error: null };
      const hit = store.rows.filter((r) => ok.every((f) => f(r)));
      if (patch) for (const r of hit) Object.assign(r, patch);
      const data = hit.map((r) => ({ ...r }));
      return { data: one ? (data[0] ?? null) : data, error: null };
    };
    const q: any = {
      select: () => q, order: () => q, limit: () => q, maybeSingle: () => ((one = true), q),
      update: (p: Record<string, unknown>) => ((patch = p), q),
      eq: (k: string, v: unknown) => (ok.push((r) => r[k] === v), q), in: (k: string, v: unknown[]) => (ok.push((r) => v.includes(r[k])), q),
      lt: (k: string, v: string) => (ok.push((r) => r[k] != null && r[k] < v), q), lte: (k: string, v: string) => (ok.push((r) => r[k] != null && r[k] <= v), q), gte: (k: string, v: string) => (ok.push((r) => r[k] != null && r[k] >= v), q),
      then: (done: (x: unknown) => unknown) => Promise.resolve(run()).then(done),
    };
    return q;
  };
  const bucket = { createSignedUploadUrl: async () => ({ data: { signedUrl: "https://upload.invalid", token: "t" }, error: null }), createSignedUrl: async () => ({ data: { signedUrl: "https://file.invalid" }, error: null }) };
  return { supabaseAdmin: { from, storage: { from: () => bucket } } };
});
vi.mock("@/lib/buffer.server", () => ({
  bufferKey: () => "k",
  bufferChannels: async () => ({ ok: true, data: [] }),
  pickChannel: () => ({ id: "c", organizationId: "o" }),
  bufferCreatePost: async (p: { text: string }) => (store.sent.push(p), { ok: true, data: { id: "b" } }),
}));

import { addDays, checkPost, planDay } from "../src/lib/post-agent";
import { FILM_REPEAT_DAYS, FILMS, fillCaption, freshFilms, type Film, type FilmUse } from "../src/lib/post-agent-films";
import { claimRenders, queueDue } from "../src/lib/post-agent.server";

const ALL = ["little-brother", "the-kicker", "who-lamar-2026", "coachs-son", "big-guy", "who-love-2026", "miss-on-purpose", "who-puka-2026", "my-line", "is-he-ok", "who-rodgers-2023", "number-1"];
const FANTASY = ALL.filter((id) => id.startsWith("who-"));
const START = "2027-01-04";

/** The way ensurePlan lays the days out: a fresh film takes the day's film slot. */
function month(days: number, values: Record<string, number> = {}) {
  const used: FilmUse[] = [], out: { day: string; film: string; time: string; all: number }[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(START, i), film = freshFilms(FILMS, used, day)[0];
    const plan = planDay(day, [], [], undefined, { videos: 5, film: Boolean(film), hours: values }).filter((p) => p.template === "promo-film");
    expect(plan.length, day).toBe(film ? 1 : 0);
    if (!film) continue;
    used.push({ film: film.id, day });
    out.push({ day, film: film.id, time: plan[0]!.time, all: plan.length });
  }
  return out;
}
const sunday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay() === 0;

describe("the twelve films", () => {
  it("are the ones that were said yes to, in the list's order, from their releases, with captions that pass", () => {
    expect(FILMS.map((f) => f.id)).toEqual(ALL);
    for (const f of FILMS) {
      const fantasy = FANTASY.includes(f.id);
      expect(f.file).toBe(`https://github.com/bbcory/ballsff/releases/download/films-${fantasy ? 2 : 1}/${f.id}.mp4`);
      expect(f.fileOpen).toBe(fantasy ? f.file : undefined);
      for (const c of f.captions) {
        if (fantasy) expect(fillCaption(c, false)).toBe(c);
        else expect(fillCaption(c, false)).toContain("coming soon");
        expect(checkPost("promo-film", { caption: fillCaption(c, false) }, { n: [70] }, 3), c).toEqual([]);
      }
    }
  });
  it("come out on twelve days in a row, one a day, in the list's order", () => {
    const first = month(12);
    expect(first.map((x) => x.film)).toEqual(ALL);
    expect(new Set(first.map((x) => x.day)).size).toBe(12);
  });
  it("go out at one of the two best times every day (Sunday: 12:10, before the games)", () => {
    for (const x of month(12)) expect(sunday(x.day) ? ["12:10"] : ["11:46", "20:36"], x.day).toContain(x.time);
    // When the numbers move the best hours, the films move with them, on the every-third-day turns too.
    for (const x of month(12, { "22:24": 0.5, "16:12": 0.4 })) if (!sunday(x.day)) expect(["22:24", "16:12"], x.day).toContain(x.time);
  });
  it("each comes again only after 42 days", () => {
    const all = month(200);
    for (const id of ALL) {
      const days = all.filter((x) => x.film === id).map((x) => Date.parse(x.day));
      expect(days.length).toBeGreaterThan(3);
      for (let i = 1; i < days.length; i++) expect((days[i]! - days[i - 1]!) / 86_400_000).toBeGreaterThanOrEqual(FILM_REPEAT_DAYS);
    }
  });
  it("stop once the game is open, unless they have an available-now cut", () => {
    expect(freshFilms(FILMS, [], START, true).map((f) => f.id)).toEqual(FANTASY);
    const one: Film[] = [...FILMS, { id: "open", file: "a.mp4", fileOpen: "b.mp4", captions: ["{when}"] }];
    expect(freshFilms(one, [], START, true).map((f) => f.id)).toEqual([...FANTASY, "open"]);
  });
});

describe("a film already written when the game opens", () => {
  const now = Date.now(), soon = new Date(now + 3_600_000).toISOString();
  const row = (status: string, more: Record<string, unknown> = {}) => ({ id: "11111111-1", day: "2027-01-05", slot: 12, platform: "tiktok", format: "video", template: "promo-film", kind: "promo-film", status, attempts: 0, post_at: soon,
    data: { file: "x.mp4", caption: "coming soon" }, facts: { film: "the-kicker", ids: [], say: "{when}" }, caption: "coming soon", checks: {}, media_path: "a/b.mp4", claimed_at: null, ...more });
  beforeEach(() => { store.rows = []; store.sent = []; store.gameOpen = false; });

  it("is fetched and sent while the game is not open", async () => {
    store.rows = [row("ready")];
    expect((await claimRenders(4, [], now)).jobs).toHaveLength(1);
    store.rows = [row("rendered")];
    expect((await queueDue(now)).queued).toBe(1);
    expect(store.sent[0]!.text).toBe("coming soon");
  });
  it("is not fetched after: its slot is written again", async () => {
    store.gameOpen = true;
    store.rows = [row("ready")];
    expect((await claimRenders(4, [], now)).jobs).toHaveLength(0);
    expect(store.rows[0]!.status).toBe("planned");
  });
  it("is not sent after, also when it was fetched before", async () => {
    store.gameOpen = true;
    store.rows = [row("rendered", { checks: { openCut: false } })];
    expect((await queueDue(now)).queued).toBe(0);
    expect(store.sent).toHaveLength(0);
    expect(store.rows[0]!.status).toBe("planned");
  });
  it("is sent after when both cuts are one file", async () => {
    store.gameOpen = true;
    store.rows = [row("rendered", { data: { file: "x.mp4", fileOpen: "x.mp4", caption: "c" }, facts: { film: "who-puka-2026", ids: [], say: "c" }, checks: { openCut: false } })];
    expect((await queueDue(now)).queued).toBe(1);
  });
  it("goes with its available-now cut when it has one", async () => {
    store.gameOpen = true;
    store.rows = [row("ready", { data: { file: "x.mp4", fileOpen: "open.mp4", caption: "c" } })];
    const { jobs } = await claimRenders(4, [], now);
    expect(jobs[0]!.data!["file"]).toBe("open.mp4");
    store.rows[0]!.status = "rendered";
    expect((await queueDue(now)).queued).toBe(1);
    expect(store.sent[0]!.text).toBe("available now");
  });
});

describe("a Fleece or Fair written before it became three trades", () => {
  const now = Date.parse("2027-01-03T12:00:00Z");
  const old = (data: Record<string, unknown>) => ({ id: "abcdef123456", day: "2027-01-03", platform: "tiktok", slot: 11, template: "fleece-or-fair", status: "ready", format: "video", attempts: 0, checks: {}, facts: {}, data, post_at: new Date(now + 3_600_000).toISOString() });
  it("isn't handed to the render job: its slot is written again with another video", async () => {
    store.gameOpen = false;
    store.rows = [old({ get: [], give: [], verdict: "FAIR" })];
    expect((await claimRenders(4, [], now)).jobs).toHaveLength(0);
    expect(store.rows[0]!.status).toBe("planned");
    expect(store.rows[0]!.checks.failed).toEqual(["fleece-or-fair"]);
  });
  it("is handed over when it has its three trades", async () => {
    store.gameOpen = false;
    store.rows = [old({ trades: [] })];
    expect((await claimRenders(4, [], now)).jobs).toHaveLength(1);
  });
});

