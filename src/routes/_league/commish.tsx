import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Archive,
  ArrowLeftRight,

  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  ListOrdered,
  Lock,
  Medal,
  LogOut,
  Newspaper,
  Plus,
  ScrollText,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useCommish, setCommishUnlocked } from "@/lib/commish";
import { checkInsQuery } from "@/lib/league-queries";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import {
  deleteHistoryEntry,
  deleteNewsPost,
  deleteRankingWeek,
  deleteRuleSection,
  resolveTrade,
  saveHistoryEntry,
  saveNewsPost,
  saveRankingWeek,
  saveRuleSection,
  setTeamDues,
  clearCheckIns,
} from "@/lib/league.functions";
import { claimCommish } from "@/lib/account.functions";
import { useAuth } from "@/lib/auth";
import { DUES_LABELS, type DuesStatus, type NewsPost, type RuleSection } from "@/lib/league-types";
import { DuesBadge } from "@/components/league/dues-badge";
import { RecapPanel } from "@/components/league/recap-panel";
import { AwardsPanel } from "@/components/league/awards-panel";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_league/commish")({
  head: () => ({
    meta: [
      { title: "Commissioner Tools — Balls League" },
      {
        name: "description",
        content: "Commissioner-only controls: dues tracking, trade review, power rankings, news and the rulebook.",
      },
      { property: "og:title", content: "Commissioner Tools — Balls League" },
      { property: "og:description", content: "Run the league from one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommishPage,
});

function CommishPage() {
  const unlocked = useCommish();
  return unlocked ? <CommishConsole /> : <PinGate />;
}

/* ---------------- PIN gate ---------------- */

function PinGate() {
  const verify = useServerFn(claimCommish);
  const { refresh } = useAuth();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await verify({ data: { pin } });
      if (result.ok) {
        setCommishUnlocked(true);
        await refresh();
      } else setError("That PIN doesn't match.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm pt-10">
      <div className="panel p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
          <Lock className="h-5 w-5 text-primary" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold">Commissioner tools</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter the commissioner PIN to unlock editing on this device.
        </p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <Input
            type="password"
            value={pin}
            autoFocus
            onChange={(e) => setPin(e.target.value)}
            placeholder="Commissioner PIN"
            className="h-11 bg-surface-2"
          />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button type="submit" className="h-11 w-full" disabled={busy || !pin.trim()}>
            {busy ? "Checking…" : "Unlock"}
          </Button>
        </form>
      </div>
    </div>
  );
}

/* ---------------- Console ---------------- */

function CommishConsole() {
  return (
    <>
      <PageHeader
        eyebrow="Commissioner"
        title="Commissioner Tools"
        description="Everything that only you can change: dues, trades, rankings, news and the rulebook."
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/archive">
                <Archive className="mr-1.5 h-3.5 w-3.5" /> Archive
              </Link>
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCommishUnlocked(false)}>
              <LogOut className="mr-1.5 h-3.5 w-3.5" /> Lock
            </Button>
          </div>
        }

      />

      <Tabs defaultValue="dues">
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface-2 p-1">
          <TabsTrigger value="dues" className="gap-1.5">
            <Wallet className="h-3.5 w-3.5" /> Dues
          </TabsTrigger>
          <TabsTrigger value="trades" className="gap-1.5">
            <ArrowLeftRight className="h-3.5 w-3.5" /> Trade review
          </TabsTrigger>
          <TabsTrigger value="rankings" className="gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" /> Power rankings
          </TabsTrigger>
          <TabsTrigger value="recap" className="gap-1.5">
            <Newspaper className="h-3.5 w-3.5" /> Weekly recap
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <BookOpen className="h-3.5 w-3.5" /> History
          </TabsTrigger>
          <TabsTrigger value="news" className="gap-1.5">
            <Newspaper className="h-3.5 w-3.5" /> News
          </TabsTrigger>
          <TabsTrigger value="rules" className="gap-1.5">
            <ScrollText className="h-3.5 w-3.5" /> Rules
          </TabsTrigger>
          <TabsTrigger value="awards" className="gap-1.5">
            <Medal className="h-3.5 w-3.5" /> Awards
          </TabsTrigger>
          <TabsTrigger value="checkins" className="gap-1.5">
            <UserCheck className="h-3.5 w-3.5" /> Check-ins
          </TabsTrigger>
          <TabsTrigger value="more" className="gap-1.5">
            <Layers className="h-3.5 w-3.5" /> Editors
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dues">
          <DuesPanel />
        </TabsContent>
        <TabsContent value="trades">
          <TradeReviewPanel />
        </TabsContent>
        <TabsContent value="rankings">
          <RankingsPanel />
        </TabsContent>
        <TabsContent value="recap">
          <RecapPanel />
        </TabsContent>
        <TabsContent value="history">
          <HistoryPanel />
        </TabsContent>
        <TabsContent value="news">
          <NewsPanel />
        </TabsContent>
        <TabsContent value="rules">
          <RulesPanel />
        </TabsContent>
        <TabsContent value="awards">
          <AwardsPanel />
        </TabsContent>
        <TabsContent value="checkins">
          <CheckInsPanel />
        </TabsContent>
        <TabsContent value="more">
          <EditorLinks />
        </TabsContent>
      </Tabs>
    </>
  );
}

/* ---------------- Check-ins ---------------- */

function CheckInsPanel() {
  const queryClient = useQueryClient();
  const { data: checkIns = [], isLoading } = useQuery(checkInsQuery);
  const clear = useServerFn(clearCheckIns);

  const uniqueVisitors = new Set(checkIns.map((c) => c.display_name.toLowerCase())).size;

  return (
    <section className="panel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-tight">Check-ins</h2>
          <p className="text-xs text-muted-foreground">
            {isLoading
              ? "Loading…"
              : `${checkIns.length} visit${checkIns.length === 1 ? "" : "s"} · ${uniqueVisitors} people`}
          </p>
        </div>
        {checkIns.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await clear({});
              await queryClient.invalidateQueries({ queryKey: ["check-ins"] });
            }}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Clear log
          </Button>
        )}
      </div>

      {!isLoading && checkIns.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nobody has checked in yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {checkIns.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1 truncate font-semibold">{c.display_name || "—"}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {c.team_name || "No team picked"}
              </span>
              <span className="num shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                {new Date(c.created_at).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Dues ---------------- */

const DUES_OPTIONS: DuesStatus[] = ["paid", "unpaid", "commish"];

function DuesPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const setDues = useServerFn(setTeamDues);

  const paid = data.teams.filter((t) => t.dues_status === "paid").length;
  const covered = data.teams.filter((t) => t.dues_status === "commish").length;
  const unpaid = data.teams.length - paid - covered;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Paid" value={paid} tone="text-emerald-300" />
        <Stat label="Unpaid" value={unpaid} tone="text-red-300" />
        <Stat label="You covered" value={covered} tone="text-amber-300" />
      </div>
      <p className="text-sm text-muted-foreground">
        <span className="num font-semibold text-foreground">${paid * 10}</span> collected of{" "}
        <span className="num">${data.teams.length * 10}</span> league entry fees.
      </p>

      <div className="panel divide-y divide-border">
        {data.teams.map((team) => (
          <div key={team.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-semibold">{team.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {team.owner_name || "Owner not set"}
              </p>
            </div>
            <div className="flex gap-1 rounded-xl border border-border bg-surface-2 p-1">
              {DUES_OPTIONS.map((option) => (
                <button
                  key={option}
                  onClick={() =>
                    run(() => setDues({ data: { id: team.id, dues_status: option } }), "Dues updated.")
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    team.dues_status === option
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {DUES_LABELS[option]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="panel p-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`num mt-1 text-3xl font-extrabold ${tone}`}>{value}</p>
    </div>
  );
}

/* ---------------- Trade review ---------------- */

function TradeReviewPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const resolve = useServerFn(resolveTrade);
  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  const pending = data.trades.filter((t) => t.status === "pending");
  const resolved = data.trades.filter((t) => t.status !== "pending").slice(0, 8);

  return (
    <div className="space-y-4">
      {pending.length === 0 ? (
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">
          No trades waiting on you.
        </p>
      ) : (
        pending.map((trade) => {
          const items = data.tradeItems.filter((i) => i.trade_id === trade.id);
          return (
            <div key={trade.id} className="panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold">
                  {teamById.get(trade.team_a_id)?.abbrev} ↔ {teamById.get(trade.team_b_id)?.abbrev}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => run(() => resolve({ data: { id: trade.id, accept: true } }), "Trade approved.")}
                  >
                    <Check className="mr-1.5 h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => run(() => resolve({ data: { id: trade.id, accept: false } }), "Trade rejected.")}
                  >
                    <X className="mr-1.5 h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Proposed by {trade.proposed_by || "unknown"}
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {items.map((item) => (
                  <li key={item.id} className="text-muted-foreground">
                    <span className="text-foreground">{item.label}</span> ·{" "}
                    {teamById.get(item.from_team_id)?.abbrev} → {teamById.get(item.to_team_id)?.abbrev}
                  </li>
                ))}
              </ul>
              {trade.note && <p className="mt-3 text-sm text-muted-foreground">“{trade.note}”</p>}
            </div>
          );
        })
      )}

      {resolved.length > 0 && (
        <div className="panel divide-y divide-border">
          {resolved.map((trade) => (
            <div key={trade.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                {teamById.get(trade.team_a_id)?.abbrev} ↔ {teamById.get(trade.team_b_id)?.abbrev}
              </span>
              <span
                className={`text-[11px] font-semibold uppercase tracking-widest ${
                  trade.status === "accepted" ? "text-emerald-300" : "text-red-300"
                }`}
              >
                {trade.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- News ---------------- */

const EMPTY_NEWS = { id: undefined as string | undefined, title: "", body: "", pinned: false };

function NewsPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(saveNewsPost);
  const remove = useServerFn(deleteNewsPost);
  const [form, setForm] = useState(EMPTY_NEWS);

  function edit(post: NewsPost) {
    setForm({ id: post.id, title: post.title, body: post.body, pinned: post.pinned });
  }

  async function submit() {
    const ok = await run(
      () => save({ data: { ...(form.id ? { id: form.id } : {}), title: form.title, body: form.body, pinned: form.pinned } }),
      "News posted.",
    );
    if (ok) setForm(EMPTY_NEWS);
  }

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-4">
        <p className="text-sm font-semibold">{form.id ? "Edit post" : "New post"}</p>
        <Input
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Headline"
          className="bg-surface-2"
        />
        <Textarea
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="Drop the news, smack talk, reminders…"
          rows={5}
          className="bg-surface-2"
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={form.pinned}
            onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
            className="h-4 w-4 accent-[hsl(var(--primary))]"
          />
          Pin to the top
        </label>
        <div className="flex gap-2">
          <Button size="sm" onClick={submit} disabled={!form.title.trim()}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> {form.id ? "Save changes" : "Post"}
          </Button>
          {form.id && (
            <Button size="sm" variant="ghost" onClick={() => setForm(EMPTY_NEWS)}>
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3">
        {data.news.map((post) => (
          <div key={post.id} className="panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">
                  {post.pinned && <span className="mr-2 text-xs uppercase text-primary">Pinned</span>}
                  {post.title}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{post.body}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" onClick={() => edit(post)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => run(() => remove({ data: { id: post.id } }), "Post deleted.")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Rules ---------------- */

const EMPTY_RULE = { id: undefined as string | undefined, title: "", body: "", sort_order: 0 };

function RulesPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(saveRuleSection);
  const remove = useServerFn(deleteRuleSection);
  const [form, setForm] = useState(EMPTY_RULE);

  function edit(rule: RuleSection) {
    setForm({ id: rule.id, title: rule.title, body: rule.body, sort_order: rule.sort_order });
  }

  async function submit() {
    const order = form.sort_order || (data.rules.at(-1)?.sort_order ?? 0) + 1;
    const ok = await run(
      () => save({ data: { ...(form.id ? { id: form.id } : {}), title: form.title, body: form.body, sort_order: order } }),
      "Rules updated.",
    );
    if (ok) setForm(EMPTY_RULE);
  }

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-4">
        <p className="text-sm font-semibold">{form.id ? "Edit rule" : "Add rule section"}</p>
        <Input
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Section title"
          className="bg-surface-2"
        />
        <Textarea
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="Write the rule…"
          rows={5}
          className="bg-surface-2"
        />
        <Input
          type="number"
          value={form.sort_order || ""}
          onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
          placeholder="Order (optional)"
          className="w-40 bg-surface-2"
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={submit} disabled={!form.title.trim()}>
            {form.id ? "Save changes" : "Add section"}
          </Button>
          {form.id && (
            <Button size="sm" variant="ghost" onClick={() => setForm(EMPTY_RULE)}>
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="panel divide-y divide-border">
        {data.rules.map((rule) => (
          <div key={rule.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{rule.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{rule.body}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button size="sm" variant="ghost" onClick={() => edit(rule)}>
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => run(() => remove({ data: { id: rule.id } }), "Rule deleted.")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Editor shortcuts ---------------- */

const EDITORS = [
  { to: "/rankings", label: "Power rankings creator", icon: TrendingUp, blurb: "Build and publish a new week." },
  { to: "/rosters", label: "Rosters", icon: Users, blurb: "Rename teams, owners and edit players." },
  { to: "/picks", label: "Draft pick ownership", icon: Layers, blurb: "Reassign any 2026 pick." },
  { to: "/players", label: "Player rankings import", icon: ListOrdered, blurb: "Paste in a ranking list." },
] as const;

function EditorLinks() {
  const data = useLeague();
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {EDITORS.map((item) => (
          <Link key={item.to} to={item.to} className="panel p-4 transition-colors hover:border-primary/60">
            <item.icon className="h-4.5 w-4.5 text-primary" />
            <p className="mt-3 font-bold">{item.label}</p>
            <p className="text-xs text-muted-foreground">{item.blurb}</p>
          </Link>
        ))}
      </div>
      <div className="panel p-4">
        <p className="text-sm font-semibold">Dues at a glance</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {data.teams.map((team) => (
            <span key={team.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs">
              {team.abbrev}
              <DuesBadge status={team.dues_status} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Power rankings ---------------- */

function RankingsPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const saveWeek = useServerFn(saveRankingWeek);
  const removeWeek = useServerFn(deleteRankingWeek);

  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [meta, setMeta] = useState({ season: new Date().getFullYear(), week: 1, intro: "" });
  const [order, setOrder] = useState<{ team_id: string; note: string }[]>([]);

  function startNew() {
    const latest = data.weeks[0];
    const latestEntries = latest
      ? data.entries.filter((e) => e.week_id === latest.id).sort((a, b) => a.rank - b.rank)
      : [];
    setOrder(
      latestEntries.length > 0
        ? latestEntries.map((e) => ({ team_id: e.team_id, note: "" }))
        : data.teams.map((t) => ({ team_id: t.id, note: "" })),
    );
    setMeta({
      season: latest?.season ?? new Date().getFullYear(),
      week: (latest?.week ?? 0) + 1,
      intro: "",
    });
    setEditingId(null);
    setOpen(true);
  }

  function startEdit(weekId: string) {
    const week = data.weeks.find((w) => w.id === weekId);
    if (!week) return;
    const rows = data.entries.filter((e) => e.week_id === week.id).sort((a, b) => a.rank - b.rank);
    setOrder(rows.map((e) => ({ team_id: e.team_id, note: e.note })));
    setMeta({ season: week.season, week: week.week, intro: week.intro });
    setEditingId(week.id);
    setOpen(true);
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...order];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const a = next[index]!;
    const b = next[target]!;
    next[index] = b;
    next[target] = a;
    setOrder(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Build a new week or fix an existing one. Rankings publish instantly to the league.
        </p>
        <Button size="sm" onClick={startNew}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> New week
        </Button>
      </div>

      {open && (
        <section className="panel space-y-3 p-5">
          <p className="text-sm font-semibold">{editingId ? "Edit week" : "New week"}</p>
          <div className="grid gap-3 sm:grid-cols-[110px_110px_1fr]">
            <Input
              type="number"
              value={meta.season}
              onChange={(e) => setMeta({ ...meta, season: Number(e.target.value) })}
              placeholder="Season"
              className="bg-surface-2"
            />
            <Input
              type="number"
              value={meta.week}
              onChange={(e) => setMeta({ ...meta, week: Number(e.target.value) })}
              placeholder="Week"
              className="bg-surface-2"
            />
            <Input
              value={meta.intro}
              onChange={(e) => setMeta({ ...meta, intro: e.target.value })}
              placeholder="Intro blurb (optional)"
              className="bg-surface-2"
            />
          </div>

          <ol className="divide-y divide-border rounded-xl border border-border">
            {order.map((row, index) => (
              <li key={row.team_id} className="flex items-center gap-2 px-3 py-2">
                <span className="num w-6 shrink-0 text-right font-bold text-primary">{index + 1}</span>
                <div className="flex shrink-0 flex-col">
                  <button
                    className="text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                    disabled={index === 0}
                    aria-label="Move up"
                    onClick={() => move(index, -1)}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    className="text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                    disabled={index === order.length - 1}
                    aria-label="Move down"
                    onClick={() => move(index, 1)}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </div>
                <span className="w-28 shrink-0 truncate text-sm font-semibold">
                  {teamById.get(row.team_id)?.name ?? "Team"}
                </span>
                <Input
                  value={row.note}
                  onChange={(e) => {
                    const next = [...order];
                    next[index] = { ...row, note: e.target.value };
                    setOrder(next);
                  }}
                  placeholder="Note (optional)"
                  className="h-9 bg-surface-2"
                />
              </li>
            ))}
          </ol>

          <div className="flex gap-2">
            <Button
              onClick={async () => {
                const ok = await run(
                  () =>
                    saveWeek({
                      data: {
                        ...(editingId ? { id: editingId } : {}),
                        season: meta.season,
                        week: meta.week,
                        intro: meta.intro,
                        entries: order.map((e, i) => ({ team_id: e.team_id, rank: i + 1, note: e.note })),
                      },
                    }),
                  "Rankings published",
                );
                if (ok) setOpen(false);
              }}
            >
              Publish rankings
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </section>
      )}

      <div className="panel divide-y divide-border">
        {data.weeks.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">No weeks posted yet.</p>
        ) : (
          data.weeks.map((week) => (
            <div key={week.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="num font-semibold">
                  {week.season} · Week {week.week}
                </p>
                {week.intro && <p className="truncate text-xs text-muted-foreground">{week.intro}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" onClick={() => startEdit(week.id)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => run(() => removeWeek({ data: { id: week.id } }), "Week deleted")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------- League history ---------------- */

const HISTORY_CATEGORIES = ["Champion", "Record", "Moment", "Rivalry", "Rule"];
const EMPTY_HISTORY = { id: "", title: "", season_year: "", category: "Champion", body: "" };

function HistoryPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(saveHistoryEntry);
  const remove = useServerFn(deleteHistoryEntry);
  const [form, setForm] = useState(EMPTY_HISTORY);

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-5">
        <p className="text-sm font-semibold">{form.id ? "Edit entry" : "Add to league history"}</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_130px]">
          <Input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. 2025 Champion — Team Name"
            className="bg-surface-2"
          />
          <Input
            value={form.season_year}
            onChange={(e) => setForm({ ...form, season_year: e.target.value })}
            placeholder="Season"
            className="bg-surface-2"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {HISTORY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setForm({ ...form, category: cat })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors ${
                form.category === cat
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <Textarea
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="Record, final score, runner-up, or the whole story."
          className="min-h-28 bg-surface-2"
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={!form.title.trim()}
            onClick={async () => {
              const ok = await run(
                () =>
                  save({
                    data: {
                      ...(form.id ? { id: form.id } : {}),
                      title: form.title,
                      season_year: form.season_year ? Number(form.season_year) : null,
                      category: form.category,
                      body: form.body,
                    },
                  }),
                form.id ? "Entry updated" : "Entry added",
              );
              if (ok) setForm(EMPTY_HISTORY);
            }}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> {form.id ? "Save changes" : "Add entry"}
          </Button>
          {form.id && (
            <Button size="sm" variant="ghost" onClick={() => setForm(EMPTY_HISTORY)}>
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="panel divide-y divide-border">
        {data.history.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing in the archive yet.</p>
        ) : (
          data.history.map((entry) => (
            <div key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  <span className="mr-2 text-[10px] uppercase tracking-widest text-primary">{entry.category}</span>
                  {entry.title}
                  {entry.season_year ? <span className="num ml-2 text-muted-foreground">{entry.season_year}</span> : null}
                </p>
                {entry.body && (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{entry.body}</p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setForm({
                      id: entry.id,
                      title: entry.title,
                      season_year: entry.season_year ? String(entry.season_year) : "",
                      category: entry.category,
                      body: entry.body,
                    })
                  }
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => run(() => remove({ data: { id: entry.id } }), "Entry deleted")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
