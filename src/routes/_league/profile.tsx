import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { setMyTeamId } from "@/lib/my-team";
import { espnLeagueQuery } from "@/lib/espn-queries";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Balls League" },
      { name: "description", content: "Your Balls League account, team and password." },
      { property: "og:title", content: "Profile — Balls League" },
      { property: "og:description", content: "Manage your Balls League account." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, isCommish, refresh, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: espn } = useQuery(espnLeagueQuery);

  const [displayName, setDisplayName] = useState("");
  const [teamId, setTeamId] = useState<number | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
    setTeamId(profile?.espn_team_id ?? null);
  }, [profile]);

  const saveProfile = async () => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim(), espn_team_id: teamId })
      .eq("user_id", user.id);
    setBusy(false);
    if (error) {
      toast.error("Couldn't save that.");
      return;
    }
    setMyTeamId(teamId);
    await refresh();
    toast.success("Saved");
  };

  const changePassword = async () => {
    if (newPassword.length < 6) {
      toast.error("Pick a password with at least 6 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
      ...(currentPassword ? { current_password: currentPassword } : {}),
    } as Parameters<typeof supabase.auth.updateUser>[0]);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    toast.success("Password updated");
  };

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    void navigate({ to: "/login", replace: true });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description={profile ? `Signed in as ${profile.username}` : "Your account"}
      />

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">You</h2>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Display name
          </span>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Your team
          </span>
          <select
            value={teamId ?? ""}
            onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : null)}
            className="h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm"
          >
            <option value="">Pick your team…</option>
            {(espn?.teams ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <Button className="h-11 w-full" disabled={busy} onClick={() => void saveProfile()}>
          Save
        </Button>
      </section>

      <section className="panel mt-4 space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Password
        </h2>
        <Input
          type="password"
          value={currentPassword}
          autoComplete="current-password"
          placeholder="Current password"
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Input
          type="password"
          value={newPassword}
          autoComplete="new-password"
          placeholder="New password"
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <Button
          variant="outline"
          className="h-11 w-full"
          disabled={busy}
          onClick={() => void changePassword()}
        >
          Update password
        </Button>
        <p className="text-xs text-muted-foreground">
          Forgot it? The commissioner can set a new one for you.
        </p>
      </section>

      {isCommish && (
        <Link
          to="/commish"
          className="panel mt-4 flex items-center gap-2 p-4 text-sm font-semibold"
        >
          <ShieldCheck className="h-4 w-4 text-primary" /> Commissioner tools
        </Link>
      )}

      <Button
        variant="outline"
        className="mt-4 h-11 w-full"
        onClick={() => void handleSignOut()}
      >
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        <Link to="/privacy" className="underline">
          Privacy
        </Link>
        {" · "}
        <Link to="/terms" className="underline">
          Terms
        </Link>
        {" · "}
        <Link to="/support" className="underline">
          Support
        </Link>
      </p>
    </div>
  );
}
