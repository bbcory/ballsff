import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { updateMyProfile } from "@/lib/profile.functions";
import { getMyStatsVisibility, setMyStatsVisibility } from "@/lib/public-profile.functions";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { BlockedMembers } from "@/components/account/blocked-members";
import { StubsShowcaseToggle } from "@/components/stubs/stubs-showcase";
export const Route = createFileRoute("/_league/profile-privacy")({
  head: () => ({
    meta: [
      { title: "Profile Privacy — BB Sports" },
      { name: "description", content: "Control who can see your BB Sports profile activity." },
      { property: "og:title", content: "Profile Privacy — BB Sports" },
      { property: "og:description", content: "Control your profile visibility." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});
type Visibility = "public" | "friends" | "private";
function PrivacyPage() {
  const { profile, refresh } = useAuth();
  const save = useServerFn(updateMyProfile);
  const [social, setSocial] = useState<Visibility>("public"),
    [leagues, setLeagues] = useState<Visibility>("friends"),
    [activity, setActivity] = useState<Visibility>("friends"),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setSocial(profile?.social_visibility ?? "public");
    setLeagues(profile?.leagues_visibility ?? "friends");
    setActivity(profile?.activity_visibility ?? "friends");
  }, [profile]);
  async function submit() {
    setBusy(true);
    try {
      await save({
        data: {
          socialVisibility: social,
          leaguesVisibility: leagues,
          activityVisibility: activity,
        },
      });
      await refresh();
      toast.success("Privacy saved");
    } catch {
      toast.error("Could not save privacy.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-lg pb-6">
      <PageHeader
        eyebrow="My Account"
        title="Privacy"
        description="Choose who can see each part of your profile."
      />
      <section className="overflow-hidden rounded-lg border border-border bg-surface-1">
        {[
          ["Friends, followers & following", social, setSocial],
          ["League memberships", leagues, setLeagues],
          ["Activity status", activity, setActivity],
        ].map(([label, value, setter]) => (
          <label
            key={label as string}
            className="flex min-h-16 items-center justify-between gap-3 border-b border-border px-3 last:border-0"
          >
            <span className="text-sm font-semibold">{label as string}</span>
            <select
              value={value as Visibility}
              onChange={(e) =>
                (setter as React.Dispatch<React.SetStateAction<Visibility>>)(
                  e.target.value as Visibility,
                )
              }
              className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="public">Public</option>
              <option value="friends">Friends</option>
              <option value="private">Private</option>
            </select>
          </label>
        ))}
        <div className="p-3">
          <Button className="h-11 w-full" disabled={busy} onClick={() => void submit()}>
            {busy ? "Saving…" : "Save privacy"}
          </Button>
        </div>
      </section>
      <StatsVisibilityRow />
      <StubsShowcaseToggle />
      <BlockedMembers />
    </div>
  );
}

/** Who can see your Fantasy Stats on your profile. Saves on change. */
function StatsVisibilityRow() {
  const load = useServerFn(getMyStatsVisibility);
  const save = useServerFn(setMyStatsVisibility);
  const [value, setValue] = useState<Visibility>("public");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void load({}).then((r) => { if (alive) { setValue(r.visibility); setReady(r.ready); } }).catch(() => {});
    return () => { alive = false; };
  }, [load]);
  if (!ready) return null;
  return (
    <section className="mt-3 overflow-hidden rounded-lg border border-border bg-surface-1">
      <label className="flex min-h-16 items-center justify-between gap-3 px-3">
        <span>
          <span className="block text-sm font-semibold">Fantasy stats</span>
          <span className="block text-[11px] text-muted-foreground">Start/sit accuracy, luck and record on your profile.</span>
        </span>
        <select
          value={value}
          onChange={(e) => {
            const next = e.target.value as Visibility;
            const previous = value;
            setValue(next);
            void save({ data: { visibility: next } }).then(() => toast.success("Privacy saved")).catch(() => { setValue(previous); toast.error("Could not save privacy."); });
          }}
          className="h-9 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="public">Public</option>
          <option value="friends">Friends</option>
          <option value="private">Private</option>
        </select>
      </label>
    </section>
  );
}
