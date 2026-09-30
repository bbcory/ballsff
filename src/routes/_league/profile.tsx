import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  Camera,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  ImagePlus,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { deleteMyAccount, soleCommishLeagues, usernameToEmail } from "@/lib/account.functions";
import { updateMyProfile } from "@/lib/profile.functions";
import { getSportPrefs, saveSportPrefs } from "@/lib/sports-scores.functions";
import { AVATAR_BUCKET, PROFILE_BANNER_BUCKET, forgetImage, shrinkImage, useStoredImage } from "@/lib/images";
import { SPORTS } from "@/lib/sports-config";
import { UserAvatar } from "@/components/league/identity";
import { TeamEditDialog } from "@/components/league/team-edit-sheet";
import { PageHeader } from "@/components/league/page-header";
import { PushToggle } from "@/components/league/push-toggle";
import { PredictionRecordCard } from "@/components/league/prediction-record-card";
import { IfPredict } from "@/components/predict/predict-gate";
import { BadgeShowcase } from "@/components/badges/badge-bits";
import { badgeCaseQuery } from "@/lib/predict-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_league/profile")({
  head: () => ({
    meta: [
      { title: "Profile — BB Sports" },
      { name: "description", content: "Your BB Sports account, picture, team and password." },
      { property: "og:title", content: "Profile — BB Sports" },
      { property: "og:description", content: "Manage your BB Sports account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function passwordScore(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}

function Secret({
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        type={show ? "text" : "password"}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="pr-11"
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        aria-label={show ? "Hide password" : "Show password"}
        onClick={() => setShow((s) => !s)}
        className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-muted-foreground"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function ProfilePage() {
  const { user, profile, isCommish, isSiteAdmin, refresh, signOut } = useAuth();
  const { activeLeague, activeLeagueId } = useActiveLeague();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const saveProfileFn = useServerFn(updateMyProfile);
  const getSportPrefsFn = useServerFn(getSportPrefs);
  const saveSportPrefsFn = useServerFn(saveSportPrefs);
  const checkSole = useServerFn(soleCommishLeagues);
  const runDelete = useServerFn(deleteMyAccount);
  const fileRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);

  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const badgeCase = useQuery(badgeCaseQuery());
  const myTeam = useMemo(() => {
    const teams = bundle.data?.teams ?? [];
    return teams.find((t) => t.id === bundle.data?.myTeamId) ?? null;
  }, [bundle.data]);
  const [teamOpen, setTeamOpen] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [favoriteTeams, setFavoriteTeams] = useState<Record<string, string>>({});
  const [preferredSports, setPreferredSports] = useState<string[]>(SPORTS.map((sport) => sport.key));
  const [accent, setAccent] = useState<"blue" | "green" | "gold" | "red" | "pink" | "ice">("blue");
  const [density, setDensity] = useState<"compact" | "comfortable">("compact");
  const [socialVisibility, setSocialVisibility] = useState<"public" | "friends" | "private">("friends");
  const [leaguesVisibility, setLeaguesVisibility] = useState<"public" | "friends" | "private">("friends");
  const [activityVisibility, setActivityVisibility] = useState<"public" | "friends" | "private">("friends");
  const [busy, setBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [delBusy, setDelBusy] = useState(false);
  const [soleLeagues, setSoleLeagues] = useState<string[]>([]);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
    setUsername(profile?.username ?? "");
    setBio(profile?.bio ?? "");
    setLocation(profile?.location ?? "");
    setFavoriteTeams(profile?.favorite_teams ?? {});
    setAccent((profile?.profile_accent as typeof accent) ?? "blue");
    setDensity(profile?.display_density === "comfortable" ? "comfortable" : "compact");
    setSocialVisibility(profile?.social_visibility ?? "friends");
    setLeaguesVisibility(profile?.leagues_visibility ?? "friends");
    setActivityVisibility(profile?.activity_visibility ?? "friends");
  }, [profile]);

  useEffect(() => {
    let alive = true;
    void getSportPrefsFn({})
      .then((prefs) => {
        if (!alive) return;
        const synced = Object.fromEntries(
          Object.entries(prefs.favorites).flatMap(([sport, teams]) => teams[0] ? [[sport, teams[0]]] : []),
        );
        setFavoriteTeams((current) => ({ ...synced, ...current }));
        if (prefs.order.length > 0) setPreferredSports(prefs.order);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [getSportPrefsFn]);
  const bannerUrl = useStoredImage(PROFILE_BANNER_BUCKET, profile?.banner_path);

  useEffect(() => {
    let alive = true;
    void checkSole({})
      .then((r) => {
        if (alive) setSoleLeagues(r.leagues ?? []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [checkSole]);

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : null;

  async function uploadAvatar(file: File) {
    if (!user) return;
    setBusy(true);
    try {
      const blob = await shrinkImage(file, 512);
      const path = `${user.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(error.message);
      forgetImage(AVATAR_BUCKET, path);
      await saveProfileFn({ data: { avatarPath: path } });
      await refresh();
      toast.success("Picture updated");
    } catch {
      toast.error("That photo didn't upload.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    setBusy(true);
    try {
      await saveProfileFn({ data: { avatarPath: null } });
      await refresh();
      toast.success("Picture removed");
    } catch {
      toast.error("Couldn't remove that.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadBanner(file: File) {
    if (!user) return;
    setBusy(true);
    try {
      const blob = await shrinkImage(file, 1400);
      const path = `${user.id}/banner-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from(PROFILE_BANNER_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(error.message);
      forgetImage(PROFILE_BANNER_BUCKET, path);
      await saveProfileFn({ data: { bannerPath: path } });
      await refresh();
      toast.success("Banner updated");
    } catch {
      toast.error("That banner didn't upload.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    setBusy(true);
    try {
      await saveProfileFn({
        data: { displayName, username, bio, favoriteNflTeam: favoriteTeams["nfl"] || null, location, favoriteTeams, preferredSports, profileAccent: accent, displayDensity: density, socialVisibility, leaguesVisibility, activityVisibility },
      });
      await saveSportPrefsFn({
        data: {
          order: preferredSports,
          favorites: Object.fromEntries(
            Object.entries(favoriteTeams).map(([sport, team]) => [sport, team.trim() ? [team.trim()] : []]),
          ),
        },
      });
      await refresh();
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword() {
    if (!profile) return;
    if (newPassword.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("The two new passwords don't match.");
      return;
    }
    setBusy(true);
    const check = await supabase.auth.signInWithPassword({
      email: usernameToEmail(profile.username),
      password: currentPassword,
    });
    if (check.error) {
      setBusy(false);
      toast.error("That current password isn't right.");
      return;
    }
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
      current_password: currentPassword,
    } as Parameters<typeof supabase.auth.updateUser>[0]);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password updated");
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    void navigate({ to: "/login", replace: true });
  }

  async function handleDelete() {
    setDelBusy(true);
    try {
      await runDelete({});
      await supabase.auth.signOut();
      toast.success("Your account has been deleted.");
      void navigate({ to: "/login" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete the account.");
    } finally {
      setDelBusy(false);
    }
  }

  const score = passwordScore(newPassword);
  const strengthLabel = ["Too short", "Weak", "Okay", "Strong", "Very strong"][score];

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="My Account"
        description={profile ? `@${profile.username}` : "Your account"}
      />

      <section className="panel space-y-4 p-4">
        <button type="button" onClick={() => bannerRef.current?.click()} className="relative -mx-4 -mt-4 h-28 w-[calc(100%+2rem)] overflow-hidden rounded-t-lg bg-surface-2">
          {bannerUrl ? <img src={bannerUrl} alt="Profile banner" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground"><ImagePlus className="h-4 w-4" /> Add profile banner</span>}
        </button>
        <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void uploadBanner(file); }} />
        <div className="flex items-center gap-4">
          <button type="button" className="relative" onClick={() => fileRef.current?.click()}>
            <UserAvatar name={displayName || profile?.username || "You"} path={profile?.avatar_path ?? null} size={76} />
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface-2 text-primary">
              <Camera className="h-4 w-4" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold">{displayName || profile?.username}</p>
            <p className="text-xs text-muted-foreground">
              {memberSince ? `Member since ${memberSince}` : "Welcome in"}
            </p>
            {profile?.avatar_path && (
              <Button
                variant="link"
                className="h-auto p-0 text-xs text-destructive"
                disabled={busy}
                onClick={() => void removeAvatar()}
              >
                Remove photo
              </Button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void uploadAvatar(f);
            }}
          />
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Display name
          </span>
          <Input value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Username
          </span>
          <Input value={username} maxLength={24} onChange={(e) => setUsername(e.target.value)} />
          <span className="block text-[11px] text-muted-foreground">
            This is how you sign in. You can change it once every 30 days.
          </span>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Bio
          </span>
          <Textarea
            value={bio}
            maxLength={160}
            rows={3}
            placeholder="Two-time champ. Never drafting a kicker early again."
            onChange={(e) => setBio(e.target.value)}
          />
          <span className="block text-right text-[11px] text-muted-foreground">{bio.length}/160</span>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 block space-y-1.5 sm:col-span-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Location
            </span>
            <Input value={location} maxLength={60} placeholder="City, State" onChange={(e) => setLocation(e.target.value)} />
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Favorite teams</p>
          <div className="grid grid-cols-2 gap-2">
            {SPORTS.filter((sport) => sport.key !== "ufc").map((sport) => (
              <label key={sport.key} className="space-y-1"><span className="text-[10px] font-semibold uppercase text-muted-foreground">{sport.label}</span><Input value={favoriteTeams[sport.key] ?? ""} maxLength={40} placeholder="Team" onChange={(e) => setFavoriteTeams((current) => ({ ...current, [sport.key]: e.target.value }))} /></label>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Scores sport order</p>
          <p className="text-[11px] text-muted-foreground">Move your most-followed sports to the front.</p>
          <div className="flex flex-wrap gap-1.5">
            {preferredSports.map((key, index) => {
              const sport = SPORTS.find((item) => item.key === key);
              if (!sport) return null;
              return (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 px-2 text-xs"
                  disabled={index === 0}
                  onClick={() => setPreferredSports((current) => {
                    const next = [...current];
                    const previous = next[index - 1];
                    if (!previous) return current;
                    next[index - 1] = key;
                    next[index] = previous;
                    return next;
                  })}
                >
                  {index + 1}. {sport.label}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5"><span className="text-xs font-semibold uppercase text-muted-foreground">App accent</span><select value={accent} onChange={(e) => setAccent(e.target.value as typeof accent)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{["blue", "green", "gold", "red", "pink", "ice"].map((color) => <option key={color} value={color}>{color[0]?.toUpperCase()}{color.slice(1)}</option>)}</select></label>
          <label className="space-y-1.5"><span className="text-xs font-semibold uppercase text-muted-foreground">Spacing</span><select value={density} onChange={(e) => setDensity(e.target.value as typeof density)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="compact">Compact</option><option value="comfortable">Comfortable</option></select></label>
        </div>

        <Button className="h-11 w-full" disabled={busy} onClick={() => void saveProfile()}>
          Save profile
        </Button>
      </section>

      <section className="panel mt-4 space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase text-muted-foreground">Profile privacy</h2>
        {([['Friends, followers & following', socialVisibility, setSocialVisibility], ['League memberships', leaguesVisibility, setLeaguesVisibility], ['Activity status', activityVisibility, setActivityVisibility]] as const).map(([label, value, setter]) => <label key={label} className="flex items-center justify-between gap-3"><span className="text-sm">{label}</span><select value={value} onChange={(e) => setter(e.target.value as "public" | "friends" | "private")} className="h-9 rounded-md border border-input bg-background px-2 text-xs"><option value="public">Public</option><option value="friends">Friends</option><option value="private">Private</option></select></label>)}
        <Button variant="outline" className="w-full" onClick={() => void saveProfile()} disabled={busy}>Save privacy</Button>
      </section>

      <section className="panel mt-4 space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Your team</h2>
        <div className="rounded-lg border border-border bg-surface-2 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
            <Users className="h-4 w-4 text-primary" /> {activeLeague?.name ?? "No league yet"}
          </p>
          <p className="mt-1 font-semibold">{myTeam?.name ?? activeLeague?.myTeamName ?? "No team claimed"}</p>
          {myTeam?.slogan && <p className="text-xs text-muted-foreground">“{myTeam.slogan}”</p>}
          <div className="mt-2 flex gap-2">
            {myTeam && activeLeagueId && (
              <Button variant="outline" size="sm" onClick={() => setTeamOpen(true)}>
                <Pencil className="mr-1.5 h-4 w-4" /> Edit team
              </Button>
            )}
            <Button variant="ghost" size="sm" asChild>
              <Link to="/leagues">Manage leagues</Link>
            </Button>
          </div>
        </div>
        {myTeam && activeLeagueId && (
          <TeamEditDialog
            leagueId={activeLeagueId}
            team={myTeam}
            open={teamOpen}
            onOpenChange={setTeamOpen}
          />
        )}
      </section>

      <IfPredict><PredictionRecordCard /></IfPredict>

      <section className="panel mt-4 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase text-muted-foreground">Badge showcase</h2>
            <p className="text-[11px] text-muted-foreground">Your three pinned achievements.</p>
          </div>
          <Button variant="ghost" size="sm" asChild><Link to="/badges">Edit</Link></Button>
        </div>
        <BadgeShowcase
          badges={(badgeCase.data?.showcase ?? []).flatMap((slot) => {
            const badge = badgeCase.data?.badges.find((item) => item.slug === slot.slug);
            return badge ? [badge] : [];
          })}
          empty="Pin badges from your badge case."
        />
      </section>

      <section className="panel mt-4 space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Notifications
        </h2>
        <p className="text-xs text-muted-foreground">
          Get an alert on this device for trades, waiver results and league chat.
        </p>
        <PushToggle />
        <Button variant="outline" className="h-11 w-full" asChild>
          <Link to="/settings/notifications">Choose what you get alerted about</Link>
        </Button>
      </section>

      <section className="panel mt-4 space-y-3 p-4">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Password &amp; security
        </h2>
        <Secret
          value={currentPassword}
          onChange={setCurrentPassword}
          placeholder="Current password"
          autoComplete="current-password"
        />
        <Secret
          value={newPassword}
          onChange={setNewPassword}
          placeholder="New password"
          autoComplete="new-password"
        />
        {newPassword.length > 0 && (
          <div className="space-y-1">
            <div className="flex gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${i < score ? "bg-primary" : "bg-border"}`}
                />
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">{strengthLabel}</p>
          </div>
        )}
        <Secret
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Confirm new password"
          autoComplete="new-password"
        />
        <Button
          variant="outline"
          className="h-11 w-full"
          disabled={busy || !currentPassword || !newPassword}
          onClick={() => void changePassword()}
        >
          Update password
        </Button>
        <p className="text-xs text-muted-foreground">
          We check your current password before anything changes. Forgot it? The commissioner can set
          a new one for you.
        </p>
      </section>

      <section className="panel mt-4 p-4">
        <Button variant="outline" className="h-11 w-full" asChild>
          <Link to="/settings">All settings</Link>
        </Button>
      </section>

      {isCommish && (
        <Link
          to="/commish"
          className="panel mt-4 flex items-center gap-2 p-4 text-sm font-semibold"
        >
          <ShieldCheck className="h-4 w-4 text-primary" /> Commissioner Settings
        </Link>
      )}

      {isSiteAdmin && (
        <Link
          to="/admin"
          className="panel mt-4 flex items-center gap-2 p-4 text-sm font-semibold"
        >
          <ShieldCheck className="h-4 w-4 text-primary" /> Site Admin
        </Link>
      )}

      <Link to="/trophy-room" className="panel mt-4 flex items-center gap-2 p-4 text-sm font-semibold">
        <Trophy className="h-4 w-4 text-primary" /> Trophy room
      </Link>

      <Link to="/badges" className="panel mt-3 flex items-center gap-2 p-4 text-sm font-semibold">
        <Trophy className="h-4 w-4 text-primary" /> Badge case
      </Link>

      <Button variant="outline" className="mt-4 h-11 w-full" onClick={() => void handleSignOut()}>
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>

      <section className="panel mt-4 space-y-3 border-destructive/40 p-4">
        <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-widest text-destructive">
          <Trash2 className="h-4 w-4" /> Delete account
        </h2>
        <p className="text-xs text-muted-foreground">
          This removes your login, your profile and your personal details right away. Your team is
          released so the commissioner can reassign it, and your chat messages show as “Deleted
          user”. Your league, its history and its scores stay.
        </p>

        {soleLeagues.length > 0 && (
          <p className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              You're the only commissioner of {soleLeagues.join(", ")}. Hand that over to someone
              else first, or the league will have no one in charge.
            </span>
          </p>
        )}

        {!confirming ? (
          <Button
            variant="outline"
            className="h-11 w-full border-destructive/50 text-destructive"
            onClick={() => setConfirming(true)}
          >
            Delete account
          </Button>
        ) : (
          <>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type DELETE to confirm"
              autoCapitalize="characters"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-11 flex-1"
                onClick={() => {
                  setConfirming(false);
                  setConfirmText("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="h-11 flex-1"
                disabled={delBusy || confirmText.trim().toUpperCase() !== "DELETE"}
                onClick={() => void handleDelete()}
              >
                Delete forever
              </Button>
            </div>
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Need help instead?{" "}
          <Link to="/support" hash="delete-account" className="underline">
            Support
          </Link>
        </p>
      </section>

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
