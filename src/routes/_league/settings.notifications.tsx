import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TeamAlertsCard } from "@/components/live/team-alerts-card";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Moon, Send, Smartphone, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getLiveActivityPrefs, saveLiveActivityPrefs } from "@/lib/live-activities.functions";
import { LIVE_ACTIVITIES_ENABLED, LIVE_ACTIVITY_SPORTS, type LiveActivitySport } from "@/lib/live-activity-contract";

import { sportsFollowsQuery } from "@/lib/sports-players-queries";
import { removeSportsFollow } from "@/lib/sports-follows.functions";

import { PageHeader } from "@/components/league/page-header";
import { PushToggle } from "@/components/league/push-toggle";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { usePredictEnabled } from "@/lib/predict-flag";
import { useAuth } from "@/lib/auth";
import { getAdminAlerts, saveAdminAlerts } from "@/lib/admin-alerts.functions";
import { ADMIN_ALERTS, type AdminAlertKey, type AdminAlertPrefs } from "@/lib/admin-alerts";
import {
  getNotifyPrefs,
  myPushDevices,
  removePushDevice,
  saveNotifyPrefs,
  sendTestPush,
  type NotifyKey,
  type NotifyPrefs,
} from "@/lib/notify.functions";

export const Route = createFileRoute("/_league/settings/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — BB Sports" },
      {
        name: "description",
        content: "Choose which fantasy football alerts reach your phone and when.",
      },
      { property: "og:title", content: "Notification settings — BB Sports" },
      {
        property: "og:description",
        content: "Trade, waiver, draft and chat alerts, on your terms.",
      },
    ],
  }),
  component: NotificationSettingsPage,
});

const GROUPS: { title: string; items: { key: NotifyKey; label: string; hint: string }[] }[] = [
  {
    title: "Chat",
    items: [
      { key: "chat_all", label: "Every league message", hint: "Can be noisy on busy days." },
      { key: "chat_mentions", label: "When someone @s me", hint: "Only messages that tag you." },
      { key: "direct_messages", label: "Direct messages", hint: "One-on-one conversations." },
    ],
  },
  {
    title: "Trades",
    items: [
      {
        key: "trades",
        label: "Trade offers and results",
        hint: "Offers sent to you, plus accepted, rejected or vetoed trades.",
      },
    ],
  },
  {
    title: "Waivers",
    items: [
      { key: "waivers", label: "Claims and pickup tips", hint: "Whether you won or missed a player, plus your best pickup the night before waivers run." },
    ],
  },
  {
    title: "Players",
    items: [
      { key: "player_news", label: "Injury, status and projection news", hint: "For players on your roster, including a big drop in a starter's projection." },
      {
        key: "roster_moves",
        label: "Watched players added or dropped",
        hint: "Anyone on your watchlist changing teams.",
      },
      {
        key: "league_pickups",
        label: "League pickups (push)",
        hint: "Every add and drop in your league already shows in the app. Turn this on to also get a push for each one.",
      },
      {
        key: "projection_moves",
        label: "Projection moves (push)",
        hint: "Monday at 12 AM your players' new projections for next week land in the app. Turn this on to also get a push. Quiet hours still apply.",
      },
    ],
  },
  {
    title: "Lab",
    items: [
      { key: "lab_alerts", label: "Lab alerts for outside leagues", hint: "Sleeper, ESPN and MyFantasyLeague teams you added in the Lab: a starter ruled out before kickoff, and Tuesday's top waiver riser in your league." },
      { key: "friend_polls", label: "Friend polls", hint: "When a friend asks you to vote on a start/sit or trade." },
    ],
  },
  {
    title: "Draft",
    items: [
      { key: "draft", label: "Draft clock", hint: "When you're on the clock and one pick away." },
      {
        key: "draft_reminders",
        label: "Draft starting and finished",
        hint: "When the room opens and when your grade is ready.",
      },
    ],
  },
  {
    title: "Matchups",
    items: [
      {
        key: "lineup_reminders",
        label: "Lineup reminders",
        hint: "Before kickoff if a starter is out, on bye or missing.",
      },
      { key: "matchup_results", label: "Final scores", hint: "Your result once the week is done." },
      { key: "weekly_recap", label: "Weekly recap", hint: "When the new recap is posted." },
      { key: "playoffs", label: "Playoffs", hint: "Clinching, elimination, bracket and the title." },
      { key: "rivalry", label: "Rivalry weeks", hint: "When you face your biggest rival, and Rivalry of the Week." },
      { key: "knockout", label: "Knockout leagues", hint: "Who got cut each week and when you're in danger." },
    ],
  },
  {
    title: "League",
    items: [
      {
        key: "league_announcements",
        label: "Commissioner announcements",
        hint: "League-wide news, rule changes and Game of the Week.",
      },
    ],
  },
  {
    title: "Daily Five",
    items: [
      {
        key: "daily_picks",
        label: "Picks lock and results",
        hint: "A nudge before first game, then how your five finished.",
      },
    ],
  },
  {
    title: "Cards",
    items: [
      {
        key: "cards",
        label: "Player Cards",
        hint: "Your cards leveling up and new Moment Cards for players you own.",
      },
    ],
  },
  {
    title: "BB Points",
    items: [
      { key: "points", label: "Points and levels", hint: "Level-ups, challenge rewards and gifts." },
    ],
  },
  {
    title: "Games",
    items: [
      { key: "games", label: "Games", hint: "Your turn in a 1v1, a friend's challenge, and streak reminders." },
    ],
  },
  {
    title: "Brackets",
    items: [
      { key: "brackets", label: "Bracket challenges", hint: "When a new bracket opens, before picks lock, and how you finished." },
    ],
  },
  {
    title: "Live scores",
    items: [
      { key: "live_picks", label: "Live Picks", hint: "How your calls finished and streak milestones." },
      {
        key: "game_alerts",
        label: "Followed game alerts",
        hint: "Kickoff, every score, close finishes and finals for games you follow.",
      },
    ],
  },
];

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function hourLabel(h: number) {
  const suffix = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:00 ${suffix}`;
}

export function NotificationSettingsPage({ scoresMode = false }: { scoresMode?: boolean } = {}) {
  const predictEnabled = usePredictEnabled();
  const load = useServerFn(getNotifyPrefs);
  const save = useServerFn(saveNotifyPrefs);
  const loadDevices = useServerFn(myPushDevices);
  const dropDevice = useServerFn(removePushDevice);
  const test = useServerFn(sendTestPush);
  const loadLivePrefs = useServerFn(getLiveActivityPrefs);
  const saveLivePrefs = useServerFn(saveLiveActivityPrefs);

  const [prefs, setPrefs] = useState<NotifyPrefs | null>(null);
  const [devices, setDevices] = useState<{ id: string; platform: string; updated_at: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [livePrefs, setLivePrefs] = useState<Record<LiveActivitySport | "enabled", boolean> | null>(null);

  useEffect(() => {
    let alive = true;
    void load({})
      .then((r) => {
        if (alive) setPrefs(r.prefs);
      })
      .catch(() => {});
    void loadDevices({})
      .then((r) => {
        if (alive) setDevices(r.devices);
      })
      .catch(() => {});
    if (LIVE_ACTIVITIES_ENABLED) {
      void loadLivePrefs({})
        .then((r) => {
          if (!alive) return;
          const p = r.prefs;
          setLivePrefs({ enabled: p.enabled, nfl: p.nfl, ncaaf: p.ncaaf, nba: p.nba, ncaam: p.ncaam, ncaaw: p.ncaaw, mlb: p.mlb, nhl: p.nhl, soccer: p.soccer, fantasy: p.fantasy });
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [load, loadDevices, loadLivePrefs]);

  function setLive(key: LiveActivitySport | "enabled", value: boolean) {
    if (!livePrefs) return;
    const next = { ...livePrefs, [key]: value };
    setLivePrefs(next);
    void saveLivePrefs({ data: next }).catch(() => toast.error("Couldn't save that Live Activity setting."));
  }

  async function persist(next: NotifyPrefs) {
    setPrefs(next);
    setSaving(true);
    try {
      await save({
        data: { ...next, timezone_offset_minutes: -new Date().getTimezoneOffset(), time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null },
      });
    } catch {
      toast.error("Couldn't save that setting.");
    } finally {
      setSaving(false);
    }
  }

  function set<K extends keyof NotifyPrefs>(key: K, value: NotifyPrefs[K]) {
    if (!prefs) return;
    void persist({ ...prefs, [key]: value });
  }

  async function removeDevice(id: string) {
    try {
      await dropDevice({ data: { id } });
      setDevices((prev) => prev.filter((d) => d.id !== id));
      toast.success("Device removed.");
    } catch {
      toast.error("Couldn't remove that device.");
    }
  }

  async function runTest() {
    try {
      const res = await test({});
      toast[res.sent > 0 ? "success" : "info"](
        res.sent > 0
          ? "Test alert sent to your devices."
          : res.configured
            ? "No active phone is registered yet. Tap Recheck notifications, then send the test again."
            : "Notification sending is not connected right now.",
      );
    } catch {
      toast.error("Couldn't send a test alert.");
    }
  }

  return (
    <div className="pb-6">
      <Link
        to={scoresMode ? "/live/settings" : "/settings"}
        className="mb-2 inline-flex min-h-[44px] items-center gap-1 text-sm text-muted-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Settings
      </Link>
      {!scoresMode && (
        <PageHeader
          eyebrow="Settings"
          title="Notifications"
          description="Pick exactly what you want to hear about."
        />
      )}

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          This device
        </h2>
        <PushToggle
          onRegistered={() => {
            void loadDevices({}).then((r) => setDevices(r.devices));
          }}
        />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Phone permission alone is not registration. This section will confirm when the app has
          connected this phone to your account.
        </p>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 p-3">
          <div>
            <p className="text-sm font-semibold">All notifications</p>
            <p className="text-[11px] text-muted-foreground">
              Master switch — turn this off and nothing gets sent.
            </p>
          </div>
          <Switch
            checked={prefs?.push_enabled ?? true}
            disabled={!prefs}
            onCheckedChange={(v) => set("push_enabled", v)}
          />
        </div>
        <Button variant="outline" className="h-11 w-full" onClick={() => void runTest()}>
          <Send className="mr-2 h-4 w-4" /> Send a test alert
        </Button>
      </section>

      {LIVE_ACTIVITIES_ENABLED && (
      <section className="panel mt-4 space-y-1 p-4">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          <Smartphone className="h-4 w-4 text-primary" /> Lock-screen Live Activities
        </h2>
        <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border/60 py-2">
          <div>
            <p className="text-sm font-semibold">Live Activities</p>
            <p className="text-[11px] text-muted-foreground">One persistent score banner that updates in place.</p>
          </div>
          <Switch checked={livePrefs?.enabled ?? false} disabled={!livePrefs} onCheckedChange={(v) => setLive("enabled", v)} />
        </div>
        {LIVE_ACTIVITY_SPORTS.map((sport) => (
          <div key={sport} className="flex min-h-[48px] items-center justify-between gap-3 border-b border-border/60 py-2 last:border-0">
            <span className="text-sm font-semibold uppercase">{sport === "fantasy" ? "Fantasy" : sport}</span>
            <Switch checked={livePrefs?.[sport] ?? false} disabled={!livePrefs || !livePrefs.enabled} onCheckedChange={(v) => setLive(sport, v)} />
          </div>
        ))}
        <p className="pt-2 text-[11px] leading-relaxed text-muted-foreground">
          Start a banner from any game or fantasy matchup. The installed iPhone app update is required.
        </p>
      </section>
      )}

      {GROUPS.filter((group) => predictEnabled || group.title !== "Daily Five").map((group) => (
        <section key={group.title} className="panel mt-4 space-y-1 p-4">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-muted-foreground">
            {group.title}
          </h2>
          {group.items.map((item) => (
            <div
              key={item.key}
              className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border/60 py-2 last:border-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold">{item.label}</p>
                <p className="text-[11px] text-muted-foreground">{item.hint}</p>
              </div>
              <Switch
                checked={prefs ? prefs[item.key] : false}
                disabled={!prefs || !(prefs.push_enabled ?? true)}
                onCheckedChange={(v) => set(item.key, v)}
              />
            </div>
          ))}
        </section>
      ))}

      <TeamAlertsCard />

      {!scoresMode && <AdminAlertsSection />}

      <section className="panel mt-4 space-y-3 p-4">
        <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          <Moon className="h-4 w-4 text-primary" /> Quiet hours
        </h2>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-muted-foreground">
            Hold alerts overnight. They still show up in the app.
          </p>
          <Switch
            checked={prefs?.quiet_hours_enabled ?? false}
            disabled={!prefs}
            onCheckedChange={(v) => set("quiet_hours_enabled", v)}
          />
        </div>
        {prefs?.quiet_hours_enabled && (
          <div className="flex items-center gap-2">
            <label className="flex-1 space-y-1">
              <span className="text-[11px] uppercase text-muted-foreground">From</span>
              <select
                className="h-11 w-full rounded-lg border border-border bg-surface-2 px-2 text-sm"
                value={prefs.quiet_start}
                onChange={(e) => set("quiet_start", Number(e.target.value))}
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex-1 space-y-1">
              <span className="text-[11px] uppercase text-muted-foreground">Until</span>
              <select
                className="h-11 w-full rounded-lg border border-border bg-surface-2 px-2 text-sm"
                value={prefs.quiet_end}
                onChange={(e) => set("quiet_end", Number(e.target.value))}
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      <section className="panel mt-4 space-y-2 p-4">
        <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          <Smartphone className="h-4 w-4 text-primary" /> Your devices
        </h2>
        {devices.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            No devices set up for alerts yet.
          </p>
        ) : (
          devices.map((d) => (
            <div
              key={d.id}
              className="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3"
            >
              <div>
                <p className="text-sm font-semibold capitalize">{d.platform}</p>
                <p className="text-[11px] text-muted-foreground">
                  Added {new Date(d.updated_at).toLocaleDateString()}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 text-destructive"
                aria-label="Remove device"
                onClick={() => void removeDevice(d.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </section>

      <FollowingSection />

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        {saving ? "Saving…" : "Changes save automatically."}
      </p>
    </div>
  );
}

/** Teams and players followed from the Scores side, with quick unfollow. */
function FollowingSection() {
  const client = useQueryClient();
  const follows = useQuery(sportsFollowsQuery(true));
  const rows = follows.data?.follows ?? [];

  const drop = useMutation({
    mutationFn: (f: { kind: "player" | "team"; sport: string; refId: string }) =>
      removeSportsFollow({ data: f }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["sports-follows"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="panel mt-4 space-y-2 p-4">
      <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-muted-foreground">
        <Star className="h-4 w-4 text-primary" /> Following in Scores
      </h2>
      {rows.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          Follow a team or player from Scores to get their alerts here.
        </p>
      ) : (
        rows.map((f) => (
          <div
            key={`${f.kind}-${f.sport}-${f.refId}`}
            className="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2"
          >
            <Link
              to={f.kind === "team" ? "/live/team/$sport/$teamId" : "/live/player/$sport/$playerId"}
              params={
                f.kind === "team"
                  ? ({ sport: f.sport, teamId: f.refId } as never)
                  : ({ sport: f.sport, playerId: f.refId } as never)
              }
              search={{ date: undefined } as never}
              className="min-w-0 flex-1"
            >
              <p className="truncate text-sm font-semibold">{f.name}</p>
              <p className="text-[11px] uppercase text-muted-foreground">
                {[f.sport, f.kind, Object.entries(f.alerts).filter(([, v]) => v).map(([k]) => k).join(", ")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 text-destructive"
              aria-label={`Unfollow ${f.name}`}
              onClick={() => drop.mutate({ kind: f.kind, sport: f.sport, refId: f.refId })}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))
      )}
    </section>
  );
}


/** Site admin only: alerts about the app itself. Hidden for everyone else (and refused on the server). */
function AdminAlertsSection() {
  const { isSiteAdmin } = useAuth();
  const load = useServerFn(getAdminAlerts);
  const save = useServerFn(saveAdminAlerts);
  const [prefs, setPrefs] = useState<AdminAlertPrefs | null>(null);
  useEffect(() => {
    if (!isSiteAdmin) return;
    let alive = true;
    void load({}).then((r) => alive && setPrefs(r.prefs)).catch(() => {});
    return () => { alive = false; };
  }, [isSiteAdmin, load]);
  if (!isSiteAdmin) return null;
  const set = (key: AdminAlertKey, v: boolean) => {
    if (!prefs) return;
    const before = prefs;
    setPrefs({ ...prefs, [key]: v });
    void save({ data: { prefs: { [key]: v } } }).then((r) => setPrefs(r.prefs)).catch(() => { setPrefs(before); toast.error("Couldn't save that."); });
  };
  return (
    <section className="panel mt-4 space-y-1 border-primary/40 p-4">
      <h2 className="mb-0.5 text-sm font-bold uppercase tracking-widest text-primary">Admin only</h2>
      <p className="mb-2 text-[11px] text-muted-foreground">Only you see these. They go to your Activity and, with push on, your phone. Quiet hours apply.</p>
      {ADMIN_ALERTS.map((item) => (
        <div key={item.key} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border/60 py-2 last:border-0">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{item.label}</p>
            <p className="text-[11px] text-muted-foreground">{item.hint}</p>
          </div>
          <Switch checked={prefs ? prefs[item.key] : false} disabled={!prefs} onCheckedChange={(v) => set(item.key, v)} />
        </div>
      ))}
    </section>
  );
}
