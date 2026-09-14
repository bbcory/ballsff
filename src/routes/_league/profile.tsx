import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, LogOut, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { deleteMyAccount, soleCommishLeagues } from "@/lib/account.functions";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/profile")({
  head: () => ({
    meta: [
      { title: "Profile — BB Fantasy" },
      { name: "description", content: "Your BB Fantasy account, team and password." },
      { property: "og:title", content: "Profile — BB Fantasy" },
      { property: "og:description", content: "Manage your BB Fantasy account." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, isCommish, refresh, signOut } = useAuth();
  const { activeLeague } = useActiveLeague();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
  }, [profile]);

  const saveProfile = async () => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() })
      .eq("user_id", user.id);
    setBusy(false);
    if (error) {
      toast.error("Couldn't save that.");
      return;
    }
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
        <div className="rounded-lg border border-border bg-surface-2 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground"><Users className="h-4 w-4 text-primary" /> Current team</p>
          <p className="mt-1 font-semibold">{activeLeague?.myTeamName ?? "No team claimed"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{activeLeague?.name ?? "Choose a league"}. Team ownership is managed from Leagues.</p>
          <Button variant="link" className="mt-1 h-auto p-0" asChild><Link to="/leagues">Manage leagues and teams</Link></Button>
        </div>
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
