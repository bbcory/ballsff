import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { dropAgentPost, postAgentQuery, runPostAgentNow, savePostAgentSettings } from "@/lib/post-agent.functions";
import { addDays, type PostAgentSettings } from "@/lib/post-agent";
import { AdminShell } from "@/components/admin/admin-shell";
import { askConfirm } from "@/components/confirm-host";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/posts")({
  head: () => ({ meta: [{ title: "Post Agent — BB Sports Admin" }, { name: "description", content: "The agent that writes, renders and posts to X and TikTok." }] }),
  component: PostAgentAdmin,
});

const TEMPLATE: Record<string, string> = {
  take: "Hot take", list: "List", trade: "Trade verdict", moment: "Big moment",
  "fleece-or-fair": "Fleece or Fair", "blind-rank": "Blind Rank", "random-week-bracket": "Random Week Bracket", "random-year-bracket": "Random Year Bracket",
  "guess-the-player": "Guess the Player", "perfect-season": "Perfect Season", "birthday-picks": "Birthday Picks", "stat-shock": "Stat Shock",
  "sim-10000": "Simmed 10,000 Times", "perfect-lineup": "Perfect Lineup", "stat-by-stat": "Stat by Stat", "points-replay": "Points Replay",
  "would-you-rather": "Would You Rather", "power-12": "Power List", "go-nuclear": "About to Go Nuclear", "odd-one-out": "Odd One Out", "promo-film": "Promo film",
  "draft-clock": "Draft Clock", "trade-chain": "Trade Chain", "four-doors": "Four Doors",
};
/** One line on what each format shows, so a post can be judged before its video exists. */
const WHAT: Record<string, string> = {
  "fleece-or-fair": "Three trades, three seconds each to say yes or no, then the Trade Calculator's verdict.",
  "blind-rank": "Five players shown one at a time, ranked blind, then the real order.",
  "random-week-bracket": "Eight players in a bracket; each matchup is decided by a random real week.",
  "random-year-bracket": "Eight all-time names in a bracket; each matchup spins a random real season of each career.",
  "guess-the-player": "Three clues, five seconds each, then the reveal.",
  "perfect-season": "Eight random real team-seasons drafted one by one, then a 17-game season.",
  "birthday-picks": "Every jersey number 1–31 at one position; find your birthday.",
  "stat-shock": "Two surprising stats: who scored more, then the numbers.",
  "sim-10000": "One game played 10,000 times: the spread, win odds, then fantasy players' odds.",
  "perfect-lineup": "The best possible lineup this week vs the worst lineup of starters.",
  "stat-by-stat": "Two players compared line by line, names hidden until the end.",
  "points-replay": "One big game rebuilt play by play until the points add up.",
  "would-you-rather": "Rounds of two choices with a quick timer each.",
  "power-12": "A countdown of teams to number 1, then the biggest riser and faller.",
  "go-nuclear": "A countdown of five mid-tier players set up for a big week.",
  "odd-one-out": "Three rounds: four players, one doesn't belong.",
  "game-day": "Informative: one game before kickoff. Top players each side, where the points are, a sneaky start, a fade, who's out.",
  "intel-report": "Informative: 3 things to know (a role on the rise, the next man up after an injury, a role slipping).",
  "start-sit": "Informative: 4-5 quick start/sit verdicts, each with the stat behind it.",
  "app-spotlight": "App spotlight: one feature of the app being played for real, recorded from the live app, then where to get it.",
  "promo-film": "A finished promo film from the list, posted as it is.",
  "waiver-wire": "Informative: the week's best waiver adds (Wednesday: deep adds under 25% rostered).",
};
const STATUS: Record<string, { label: string; tone: string }> = {
  planned: { label: "Planned", tone: "text-muted-foreground" },
  ready: { label: "Written", tone: "text-foreground" },
  rendering: { label: "Rendering", tone: "text-foreground" },
  rendered: { label: "Rendered", tone: "text-foreground" },
  queued: { label: "In Buffer", tone: "text-primary" },
  posted: { label: "Posted", tone: "text-primary" },
  dropped: { label: "Dropped", tone: "text-muted-foreground" },
  failed: { label: "Failed", tone: "text-destructive" },
};
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

function PostAgentAdmin() {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ ...postAgentQuery(), enabled: ready && isSiteAdmin });
  const [draft, setDraft] = useState<PostAgentSettings | null>(null);
  useEffect(() => { if (q.data && !draft) setDraft(q.data.settings); }, [q.data, draft]);
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't work.");
  const save = useMutation({
    mutationFn: (s: PostAgentSettings) => savePostAgentSettings({ data: s }),
    onSuccess: (s) => { setDraft(s); void qc.invalidateQueries({ queryKey: ["post-agent"] }); toast.success(s.enabled ? "Post Agent is on" : "Saved"); },
    onError: fail,
  });
  const run = useMutation({
    mutationFn: () => runPostAgentNow(),
    onSuccess: (r) => { void qc.invalidateQueries({ queryKey: ["post-agent"] }); toast.success(r.skipped ? "It's already running. Check back in a minute." : `Done: ${"written" in r ? r.written : 0} written, ${"dropped" in r ? r.dropped : 0} dropped.`); },
    onError: fail,
  });
  const drop = useMutation({
    mutationFn: (id: string) => dropAgentPost({ data: { id } }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["post-agent"] }); toast.success("Dropped"); },
    onError: fail,
  });

  const d = q.data;
  const channels = d?.buffer.ok ? d.buffer.channels : [];
  const xs = channels.filter((c) => /twitter|^x$/i.test(c.service));
  const tts = channels.filter((c) => /tiktok/i.test(c.service));
  const chosen = (list: typeof channels, id: string) => list.find((c) => c.id === id) ?? (id ? null : list.find((c) => c.live) ?? null);
  const xCh = draft ? chosen(xs, draft.xChannel) : null, ttCh = draft ? chosen(tts, draft.tiktokChannel) : null;
  const canTurnOn = Boolean(d?.keys.anthropic && d?.keys.buffer && (xCh || ttCh));
  const days = d ? [...new Set(d.posts.map((p) => p.day))].sort().reverse() : [];
  const dayLabel = (day: string) => (day === d?.today ? "Today" : day > (d?.today ?? "") ? "Tomorrow" : new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));

  return (
    <AdminShell title="Post Agent" description="Writes 4 X posts and 5 TikToks a day from the app's own data, checks every number, renders them and posts through Buffer. No approvals. You get one summary push a night.">
      {q.isLoading ? <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine> : null}
      {q.error ? <p className="text-sm text-destructive">{q.error.message}</p> : null}
      {d && draft ? (
        <div className="space-y-3">
          <section className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-extrabold">{draft.enabled ? "On: posting by itself" : "Off: writing only, nothing posts"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Off still plans and writes posts, so you can see what it would do.</p>
              </div>
              <button type="button" role="switch" aria-checked={draft.enabled} disabled={save.isPending || (!draft.enabled && !canTurnOn)}
                onClick={() => save.mutate({ ...draft, enabled: !draft.enabled })}
                className={`h-8 w-14 shrink-0 rounded-full p-1 transition disabled:opacity-40 ${draft.enabled ? "bg-primary" : "bg-surface-2"}`}>
                <span className={`block h-6 w-6 rounded-full bg-background shadow transition ${draft.enabled ? "translate-x-6" : ""}`} />
              </button>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              <Check ok={d.keys.anthropic} text="AI writer key (ANTHROPIC_API_KEY)" />
              <Check ok={d.keys.buffer} text={d.keys.buffer ? "Buffer key (BUFFER_API_KEY)" : "Buffer key: add BUFFER_API_KEY in Lovable Cloud → Secrets"} />
              {d.buffer.ok ? null : d.keys.buffer ? <li className="text-xs text-destructive">{d.buffer.error}</li> : null}
            </ul>
            {d.buffer.ok ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <ChannelPick label="Posts to X as" list={xs} value={draft.xChannel} picked={xCh} on={draft.platforms.includes("x")}
                  onChange={(id) => setDraft({ ...draft, xChannel: id })} onToggle={(on) => setDraft({ ...draft, platforms: on ? [...new Set([...draft.platforms, "x" as const])] : draft.platforms.filter((p) => p !== "x") })} />
                <ChannelPick label="Posts to TikTok as" list={tts} value={draft.tiktokChannel} picked={ttCh} on={draft.platforms.includes("tiktok")}
                  onChange={(id) => setDraft({ ...draft, tiktokChannel: id })} onToggle={(on) => setDraft({ ...draft, platforms: on ? [...new Set([...draft.platforms, "tiktok" as const])] : draft.platforms.filter((p) => p !== "tiktok") })} />
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={save.isPending} onClick={() => save.mutate(draft)} className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">Save accounts</button>
              <button type="button" disabled={run.isPending} onClick={() => run.mutate()} className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm font-semibold disabled:opacity-50">{run.isPending ? "Writing…" : "Run it now"}</button>
            </div>
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-card p-3 text-sm">
            <label className="flex items-center justify-between gap-3">
              <span><b>The game is open to everybody</b><span className="block text-xs text-muted-foreground">Videos and captions say "available now" instead of "coming soon".</span></span>
              <input type="checkbox" className="h-5 w-5" checked={draft.gameOpen} disabled={save.isPending} onChange={(e) => save.mutate({ ...draft, gameOpen: e.target.checked })} />
            </label>
            <div className="flex items-center justify-between gap-3">
              <span><b>{draft.perDay} TikToks a day</b><span className="block text-xs text-muted-foreground">{trialLine(draft, d.trial)}</span></span>
              {!draft.trialFrom ? (
                <button type="button" disabled={save.isPending} className="shrink-0 rounded-md border border-border bg-surface-2 px-3 py-2 font-semibold"
                  onClick={async () => { if (await askConfirm({ title: "Try 7 a day?", description: "Four weeks, 5 and 7 taking turns by week. It stops by itself if 7 clearly hurts." })) save.mutate({ ...draft, trialFrom: addDays(d.today, 2) }); }}>Try 7</button>
              ) : (
                <div className="flex shrink-0 gap-2">
                  {d.trial.state === "keep7" && draft.perDay === 5 ? <button type="button" disabled={save.isPending} className="rounded-md bg-primary px-3 py-2 font-semibold text-primary-foreground" onClick={() => save.mutate({ ...draft, perDay: 7, trialFrom: "" })}>Use 7</button> : null}
                  <button type="button" disabled={save.isPending} className="rounded-md border border-border bg-surface-2 px-3 py-2 font-semibold" onClick={() => save.mutate({ ...draft, trialFrom: "" })}>{["running", "off"].includes(d.trial.state) ? "Stop" : "Clear"}</button>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Promo films in the list: {d.films}.</p>
          </section>

          {days.map((day) => (
            <section key={day} className="space-y-2">
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{dayLabel(day)}</h2>
              {d.posts.filter((p) => p.day === day).sort((a, b) => a.post_at.localeCompare(b.post_at)).map((p) => {
                const st = STATUS[p.status] ?? { label: p.status, tone: "text-muted-foreground" };
                return (
                  <article key={p.id} className="rounded-lg border border-border bg-card p-3">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{clock(p.post_at)} · {p.platform === "x" ? "X" : "TikTok"} · {TEMPLATE[p.template] ?? p.template}</span>
                      <span className={st.tone}>{st.label}</span>
                    </div>
                    {p.format === "video" && WHAT[p.template] ? <p className="mt-1 text-xs text-muted-foreground">{WHAT[p.template]}</p> : null}
                    {p.status === "planned" ? <p className="mt-1 text-xs text-muted-foreground">Written about 6 hours before it posts, so the numbers in it are current.</p> : null}
                    {p.cast?.length ? <p className="mt-1 text-xs"><span className="font-semibold text-muted-foreground">In it: </span>{p.cast.join(", ")}</p> : null}
                    {!p.media_url && p.format === "video" && ["ready", "rendering"].includes(p.status) ? <p className="mt-1 text-xs text-muted-foreground">The video shows here once it's made (usually a few hours before it posts).</p> : null}
                    {p.media_url ? (p.format === "video"
                      ? <video src={p.media_url} controls playsInline preload="none" className="mt-2 max-h-96 w-auto rounded-md border border-border" />
                      : <img src={p.media_url} alt="" loading="lazy" className="mt-2 w-full max-w-xs rounded-md border border-border" />) : null}
                    {p.caption ? <p className="mt-2 whitespace-pre-line text-sm">{p.caption}</p> : null}
                    {p.error ? <p className="mt-2 text-xs text-muted-foreground">{p.error}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
                      {p.post_url ? <a href={p.post_url} target="_blank" rel="noreferrer" className="text-primary underline">Open the post</a> : null}
                      {!["posted", "dropped", "failed"].includes(p.status) ? (
                        <button type="button" disabled={drop.isPending} className="text-destructive"
                          onClick={async () => { if (await askConfirm({ title: "Drop this post?", description: "It won't go out. If it's already in Buffer it's pulled from there too." })) drop.mutate(p.id); }}>Drop it</button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
          {!d.posts.length ? <p className="text-sm text-muted-foreground">Nothing planned yet. Tap Run it now, or wait for the next half-hour run.</p> : null}
        </div>
      ) : null}
    </AdminShell>
  );
}

function trialLine(s: PostAgentSettings, t: { state: string; five?: { views: number }; seven?: { views: number } }) {
  if (!s.trialFrom) return s.perDay === 5 ? "Whether 7 would do as well hasn't been tried." : "Set after the trial.";
  const views = t.five && t.seven && t.seven.views ? ` So far a video gets ${Math.round(t.five.views)} views at 5 a day and ${Math.round(t.seven.views)} at 7.` : "";
  const said = t.state === "stop" ? "Stopped: 7 clearly hurt, it's 5 again." : t.state === "keep7" ? "Done: 7 did as well. Your choice." : t.state === "keep5" ? "Done: 7 didn't earn it." : `Trial running from ${s.trialFrom}.`;
  return said + views;
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return <li className={`flex gap-2 ${ok ? "" : "text-destructive"}`}><span aria-hidden>{ok ? "✓" : "✕"}</span><span>{text}</span></li>;
}

function ChannelPick({ label, list, value, picked, on, onChange, onToggle }: {
  label: string; list: Array<{ id: string; name: string; live: boolean }>; value: string; picked: { name: string } | null; on: boolean;
  onChange: (id: string) => void; onToggle: (on: boolean) => void;
}) {
  return (
    <div className="rounded-md border border-border bg-surface-2 p-2 text-sm">
      <label className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span>{label}</span>
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} aria-label={`${label} on`} />
      </label>
      {list.length ? (
        <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1.5 w-full rounded border border-border bg-background px-2 py-1.5">
          <option value="">First connected account{picked && !value ? ` (${picked.name})` : ""}</option>
          {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.live ? "" : " (disconnected)"}</option>)}
        </select>
      ) : <p className="mt-1.5 text-xs text-destructive">None connected in Buffer.</p>}
      {picked ? <p className="mt-1 text-xs text-muted-foreground">Check this is the right account: <b>{picked.name}</b></p> : null}
    </div>
  );
}
