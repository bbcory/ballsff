import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Ban, ChevronRight, Flag, Layers, Lock, MapPin, MoreHorizontal, Settings2, ShieldCheck, Swords, Trophy, Users } from "lucide-react";
import { toast } from "sonner";

import { ContactMember } from "@/components/account/contact-member";
import { BadgeShowcase } from "@/components/badges/badge-bits";
import { CardShowcase } from "@/components/cards/card-showcase";
import { GamedayBadges } from "@/components/gameday/badges";
import { ProfileGamesRecord } from "@/components/games/profile-record";
import { ProfileHonors } from "@/components/honors/profile-honors";
import { TeamLogo, UserAvatar } from "@/components/league/identity";
import { LevelBadge } from "@/components/points/level-badge";
import { FrameRing, TitleChip } from "@/components/predict/flex-bits";
import { MemberStubsShowcase } from "@/components/stubs/stubs-showcase";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { getMemberBadges } from "@/lib/badges.functions";
import { smallEspnImage } from "@/lib/espn-image";
import { PROFILE_BANNER_BUCKET, useStoredImage } from "@/lib/images";
import { lastSeenText, memberSince, recordText } from "@/lib/member-profile";
import { REPORT_REASONS, submitReport, useBlockedUsers } from "@/lib/moderation";
import { getMemberOverview, getMemberProfile, toggleMemberFollow, type MemberOverview } from "@/lib/public-profile.functions";
import { cn } from "@/lib/utils";

/**
 * Another member's profile: header (level, title, frame, counts), You vs. them,
 * then Overview / Fantasy / Collection tabs. Every section follows the member's
 * privacy settings (decided on the server in getMemberOverview / getMemberProfile).
 */

type Tab = "overview" | "fantasy" | "collection";
type PeopleTab = "friends" | "followers" | "following";

const memberQuery = (viewerId: string | undefined, userId: string) => queryOptions({
  queryKey: ["member-profile", viewerId ?? "signed-out", userId],
  queryFn: () => getMemberProfile({ data: { userId } }),
  staleTime: 20_000,
});
const overviewQuery = (viewerId: string | undefined, userId: string) => queryOptions({
  queryKey: ["member-overview", viewerId ?? "signed-out", userId],
  queryFn: () => getMemberOverview({ data: { userId } }),
  staleTime: 5 * 60_000,
});
const memberBadgesQuery = (userId: string) => queryOptions({
  queryKey: ["badges", "member", userId],
  queryFn: () => getMemberBadges({ data: { userId } }),
  staleTime: 60_000,
});

const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;

export function MemberProfile({ userId }: { userId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const blocked = useBlockedUsers(Boolean(user));
  const toggle = useServerFn(toggleMemberFollow);
  const query = useQuery(memberQuery(user?.id, userId));
  const overview = useQuery(overviewQuery(user?.id, userId));
  const badges = useQuery(memberBadgesQuery(userId));
  const [tab, setTab] = useState<Tab>("overview");
  const [people, setPeople] = useState<PeopleTab | null>(null);
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [busy, setBusy] = useState(false);
  const banner = useStoredImage(PROFILE_BANNER_BUCKET, query.data?.profile.bannerPath ?? null);

  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else void navigate({ to: "/friends" });
  };

  if (query.isLoading) return <ProfileSkeleton />;
  if (blocked.isBlocked(userId)) {
    return (
      <div className="py-12 text-center">
        <p className="mb-3 text-sm text-muted-foreground">You blocked this member.</p>
        <Button variant="outline" onClick={() => blocked.unblock.mutate(userId, { onSuccess: () => void query.refetch() })}>Unblock</Button>
      </div>
    );
  }
  if (query.error || !query.data) {
    return (
      <div className="py-12 text-center">
        <p className="mb-3 text-sm text-muted-foreground">That profile is unavailable.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  }

  const data = query.data;
  const { profile, social, relationship } = data;
  const o = overview.data;
  const since = memberSince(profile.createdAt);
  const seen = relationship.self ? null : lastSeenText(profile.lastSeenAt as string | null, new Date());
  const key = memberQuery(user?.id, userId).queryKey;

  async function follow() {
    if (busy) return;
    setBusy(true);
    const next = !data.relationship.following;
    queryClient.setQueryData(key, { ...data, relationship: { ...data.relationship, following: next } });
    try {
      await toggle({ data: { userId, follow: next } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["member-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["friends"] }),
        queryClient.invalidateQueries({ queryKey: ["contact-state"] }),
      ]);
    } catch {
      queryClient.setQueryData(key, data);
      toast.error("Could not update this connection.");
    } finally {
      setBusy(false);
    }
  }

  const counts: Array<{ key: PeopleTab; label: string; value: number | null }> = [
    { key: "friends", label: "Friends", value: social.friendCount },
    { key: "followers", label: "Followers", value: social.followerCount },
    { key: "following", label: "Following", value: social.followingCount },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-3 pb-6" data-accent={profile.accent ?? undefined}>
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={back}><ArrowLeft />Back</Button>
        {relationship.self ? (
          <Button asChild variant="ghost" size="icon"><Link to="/profile-privacy" aria-label="Profile privacy"><Settings2 /></Link></Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Profile actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setReporting(true)}><Flag />Report profile</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setBlocking(true)}><Ban />Block member</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Header */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div className="member-banner h-32 overflow-hidden">
          {banner ? <img loading="lazy" decoding="async" src={banner} alt="" className="h-full w-full object-cover" /> : null}
        </div>
        <div className="px-4 pb-4">
          <div className="-mt-10 flex items-end gap-3">
            <span className="relative shrink-0">
              <FrameRing frame={o?.frame}>
                <UserAvatar name={profile.displayName} path={profile.avatarPath} size={84} className="border-4 border-card" />
              </FrameRing>
              {o?.level ? <span className="absolute -bottom-1 -right-1"><LevelBadge level={o.level.level} size="sm" /></span> : null}
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-1">
                <h1 className="min-w-0 truncate text-xl font-bold">{profile.displayName}</h1>
                <ProfileHonors userId={userId} />
              </div>
              <p className="truncate text-xs text-muted-foreground">@{profile.username}{since ? ` · Since ${since}` : ""}</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <TitleChip itemId={o?.title} />
            {relationship.friends && !relationship.self ? <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary"><ShieldCheck className="h-3 w-3" />Friends</span> : null}
            {seen ? <span className="text-[11px] text-muted-foreground">{seen}</span> : null}
          </div>
          <GamedayBadges userId={userId} className="mt-3" />
          {profile.bio && <p className="mt-3 text-sm leading-relaxed">{profile.bio}</p>}
          {profile.location && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{profile.location}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {relationship.self ? (
              <Button asChild size="sm" variant="outline"><Link to="/profile-edit">Edit profile</Link></Button>
            ) : (
              <>
                <Button size="sm" className="min-w-24" disabled={busy} variant={relationship.following ? "outline" : "default"} onClick={() => void follow()}>
                  {busy ? "Updating…" : relationship.following ? "Following" : relationship.friends ? "Follow back" : "Follow"}
                </Button>
                <ContactMember userId={userId} name={profile.displayName} />
                <Button asChild size="sm" variant="outline"><Link to="/games/play" search={{ kind: undefined, code: undefined }}><Swords className="mr-1 h-4 w-4" />Play</Link></Button>
              </>
            )}
          </div>
          <div className="mt-3 grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-surface-2/50">
            {counts.map((c) => (
              <button key={c.key} type="button" disabled={!social.visible} onClick={() => setPeople(c.key)} className="flex min-h-12 flex-col items-center justify-center py-1.5 disabled:opacity-60">
                <span className="font-display text-lg leading-none tabular-nums">{c.value ?? <Lock className="h-3.5 w-3.5" aria-label="Private" />}</span>
                <span className="mt-0.5 text-[10px] font-bold uppercase text-muted-foreground">{c.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Stat strip */}
      <section className="grid grid-cols-4 gap-2" aria-label="At a glance">
        <Stat label="Level" value={o?.level ? String(o.level.level) : "–"} sub={o?.level?.tier} loading={overview.isLoading} />
        <Stat label="Titles" value={o ? String(o.championships.length) : "–"} sub={o && o.runnerUps ? `${o.runnerUps} runner-up` : undefined} loading={overview.isLoading} />
        <Stat label="Cards" value={o?.binder ? String(o.binder.cards) : o ? "0" : "–"} sub={o?.binder ? `${o.binder.players} players` : undefined} loading={overview.isLoading} />
        <Stat label="Binder" value={o?.binder ? `#${o.binder.rank}` : "–"} sub={o?.binder ? `of ${o.binder.of}` : undefined} loading={overview.isLoading} />
      </section>

      {o?.versus ? <Versus v={o.versus} name={profile.displayName} /> : null}

      {/* Tabs */}
      <div role="tablist" aria-label="Profile sections" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
        {(["overview", "fantasy", "collection"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("h-10 rounded-lg text-[12px] font-bold uppercase tracking-wide", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
            {t}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-3">
          {o && o.mutual.count > 0 ? (
            <Section title="Mutual friends" right={`${o.mutual.count}`}>
              <div className="flex flex-wrap gap-2">
                {o.mutual.people.map((p) => (
                  <Link key={p.userId} to="/people/$userId" params={{ userId: p.userId }} className="flex items-center gap-2 rounded-full border border-border bg-surface-2 py-1 pl-1 pr-3">
                    <UserAvatar name={p.name} path={p.avatarPath} size={26} />
                    <span className="max-w-28 truncate text-xs font-semibold">{p.name}</span>
                  </Link>
                ))}
                {o.mutual.count > o.mutual.people.length ? <span className="self-center text-xs text-muted-foreground">+{o.mutual.count - o.mutual.people.length} more</span> : null}
              </div>
            </Section>
          ) : null}
          {profile.featuredPlayers?.length > 0 && (
            <Section title="My guys">
              <div className="grid grid-cols-2 gap-2">
                {profile.featuredPlayers.map((p) => <PlayerTile key={`${p.sport}:${p.id}`} player={p} />)}
              </div>
            </Section>
          )}
          {profile.favoriteTeams && Object.values(profile.favoriteTeams).some(Boolean) && (
            <Section title="Favorite teams">
              <div className="flex flex-wrap gap-2">
                {Object.entries(profile.favoriteTeams).filter(([, team]) => team).map(([sport, team]) => (
                  <span key={sport} className="rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-semibold">
                    <b className="mr-1.5 text-[10px] uppercase text-primary">{sport}</b>{team}
                  </span>
                ))}
              </div>
            </Section>
          )}
          <ProfileGamesRecord userId={userId} />
          <MemberStubsShowcase userId={userId} />
          {o && !o.mutual.count && !profile.featuredPlayers?.length && !(profile.favoriteTeams && Object.values(profile.favoriteTeams).some(Boolean)) ? (
            <p className="px-1 text-center text-xs text-muted-foreground">{relationship.self ? "Add your guys and favorite teams in Edit profile." : `${profile.displayName} hasn't added favorite players or teams yet.`}</p>
          ) : null}
        </div>
      )}

      {tab === "fantasy" && <FantasyTab o={o} loading={overview.isLoading} name={profile.displayName} self={relationship.self} />}

      {tab === "collection" && (
        <div className="space-y-3">
          {o?.binder ? (
            <Link to="/cards" search={{ view: "binder", u: userId }} className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-surface-1 p-3">
              <Layers className="h-7 w-7 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase text-primary">Binder · #{o.binder.rank} of {o.binder.of}</span>
                <span className="block font-display text-2xl leading-none tabular-nums">{o.binder.value.toLocaleString()} <span className="text-sm text-muted-foreground">value</span></span>
                {o.binder.best ? <span className="mt-1 block truncate text-[11px] text-muted-foreground">Best card: {o.binder.best.name} · {o.binder.best.finish}{o.binder.best.serial ? ` #${o.binder.best.serial}` : ""}</span> : null}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ) : null}
          <CardShowcase userId={userId} mine={relationship.self} />
          <Section title="Badge showcase" right={`${badges.data?.badges.length ?? 0} earned`}>
            <BadgeShowcase
              badges={(badges.data?.showcase ?? []).flatMap((slug) => {
                const badge = badges.data?.badges.find((item) => item.slug === slug);
                return badge ? [badge] : [];
              })}
            />
          </Section>
        </div>
      )}

      {/* Friends / followers / following */}
      <Sheet open={people !== null} onOpenChange={(open) => { if (!open) setPeople(null); }}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-3xl pb-[max(1.5rem,var(--safe-bottom))]">
          <SheetHeader className="text-left">
            <SheetTitle>{profile.displayName}</SheetTitle>
            <SheetDescription>People connected to this profile.</SheetDescription>
          </SheetHeader>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
            {counts.map((c) => (
              <button key={c.key} type="button" onClick={() => setPeople(c.key)} className={cn("h-9 rounded-lg text-[11px] font-bold uppercase", people === c.key ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                {c.label} {c.value ?? ""}
              </button>
            ))}
          </div>
          <div className="mt-3 divide-y divide-border">
            {(people ? social[people] : []).map((person) => (
              <Link key={person.user_id} to="/people/$userId" params={{ userId: person.user_id }} onClick={() => setPeople(null)} className="flex min-h-12 items-center gap-3 py-2">
                <UserAvatar name={person.display_name || person.username || "Member"} path={person.avatar_path ?? null} size={36} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{person.display_name || person.username}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
            {people && social[people].length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nobody here yet.</p> : null}
          </div>
        </SheetContent>
      </Sheet>

      {/* Report */}
      <Sheet open={reporting} onOpenChange={setReporting}>
        <SheetContent side="bottom" className="rounded-t-3xl pb-[max(1.5rem,var(--safe-bottom))]">
          <SheetHeader className="text-left">
            <SheetTitle>Report {profile.displayName}</SheetTitle>
            <SheetDescription>Pick what's wrong. Reports go to BB Sports, not to this member.</SheetDescription>
          </SheetHeader>
          <div className="mt-3 grid gap-2">
            {REPORT_REASONS.map((reason) => (
              <Button
                key={reason}
                variant="outline"
                className="h-11 justify-start"
                onClick={() => {
                  setReporting(false);
                  void submitReport({ reportedUserId: userId, reason, bodySnapshot: profile.bio ?? "", note: "Member profile report" })
                    .then(() => toast.success("Report sent. Thanks for flagging it."))
                    .catch(() => toast.error("Could not send report."));
                }}
              >
                {reason}
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {/* Block */}
      <AlertDialog open={blocking} onOpenChange={setBlocking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {profile.displayName}?</AlertDialogTitle>
            <AlertDialogDescription>You won't see their messages or profile, and they won't be able to message you. You can unblock them in Privacy.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => blocked.block.mutate(userId, {
                onSuccess: () => {
                  void queryClient.invalidateQueries({ queryKey: ["member-profile"] });
                  toast.success("Member blocked.");
                },
              })}
            >
              Block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ label, value, sub, loading }: { label: string; value: string; sub?: string | undefined; loading: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface-1 px-1.5 py-2.5 text-center">
      <p className={cn("font-display text-2xl leading-none tabular-nums", loading && "animate-pulse text-muted-foreground")}>{loading ? "–" : value}</p>
      <p className="mt-1 text-[10px] font-bold uppercase text-muted-foreground">{label}</p>
      {sub ? <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function Section({ title, right, children }: { title: string; right?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface-1 p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{title}</h2>
        {right ? <span className="text-[11px] tabular-nums text-muted-foreground">{right}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Versus({ v, name }: { v: NonNullable<MemberOverview["versus"]>; name: string }) {
  const h = v.h2h;
  const lead = h.w > h.l ? "text-success" : h.w < h.l ? "text-destructive" : "text-primary";
  return (
    <section className="rounded-2xl border border-primary/40 bg-surface-1 p-3.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-primary">You vs. {name}</p>
      {h.games > 0 ? (
        <div className="mt-1.5 flex items-end gap-3">
          <p className={cn("font-display text-5xl leading-[0.85] tabular-nums", lead)}>{recordText(h)}</p>
          <div className="min-w-0 pb-0.5 text-[12px] leading-snug text-muted-foreground">
            <p>{h.games} meeting{h.games === 1 ? "" : "s"}{h.playoffs ? ` · ${h.playoffs} in the playoffs` : ""}</p>
            {h.last ? <p className="truncate">Last: {h.last.mine > h.last.theirs ? "W" : h.last.mine < h.last.theirs ? "L" : "T"} {h.last.mine.toFixed(1)}–{h.last.theirs.toFixed(1)} · {h.last.season} Wk {h.last.week}</p> : null}
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-sm">You haven't played each other yet.</p>
      )}
      <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Users className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{v.sharedLeagues.length} shared league{v.sharedLeagues.length === 1 ? "" : "s"}: {v.sharedLeagues.join(", ")}</span>
      </p>
    </section>
  );
}

function FantasyTab({ o, loading, name, self }: { o: MemberOverview | undefined; loading: boolean; name: string; self: boolean }) {
  const { switchLeague, activeLeagueId } = useActiveLeague();
  const navigate = useNavigate();
  if (loading || !o) return <div className="h-48 animate-pulse rounded-2xl bg-surface-2" aria-label="Loading fantasy" />;
  const f = o.fantasy;
  const size = 84, r = (size - 12) / 2, circ = 2 * Math.PI * r, v = Math.max(0, Math.min(1, f?.accuracy ?? 0));
  const open = (leagueId: string) => {
    if (leagueId !== activeLeagueId) switchLeague(leagueId);
    void navigate({ to: "/" });
  };
  return (
    <div className="space-y-3">
      <Section title="Résumé">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Mini label="Titles" value={String(o.championships.length)} />
          <Mini label="Runner-up" value={String(o.runnerUps)} />
          <Mini label="All-time" value={o.career ? recordText(o.career) : "–"} />
        </div>
        {o.championships.length > 0 ? (
          <ul className="mt-2.5 space-y-1">
            {o.championships.map((c) => (
              <li key={`${c.league}:${c.season}`} className="flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-2 text-xs">
                <Trophy className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate font-semibold">{c.league}</span>
                <span className="tabular-nums text-muted-foreground">{c.season} champion</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>

      {f ? (
        <Section title={`Fantasy stats · ${f.season} season`}>
          <div className="flex items-center gap-3">
            <div className="relative shrink-0" style={{ width: size, height: size }}>
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={8} className="stroke-surface-2" />
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={8} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - v)} className="stroke-primary" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl leading-none tabular-nums">{pct(f.accuracy)}</span>
                <span className="mt-0.5 text-[8px] font-bold uppercase text-muted-foreground">Start/sit</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl leading-none tabular-nums">{recordText(f.record)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">across {f.leagues} football league{f.leagues === 1 ? "" : "s"}</p>
              {f.accuracy != null ? <p className="mt-1.5 text-xs leading-snug">Right player in {f.right} of {f.spots} lineup spots.</p> : null}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Mini label="Left on bench" value={f.leftPerWeek.toFixed(1)} sub="a week" />
            <Mini label="Gut calls" value={`${f.gut.ahead}-${f.gut.behind}`} sub={f.gut.weeks ? `${signed(f.gut.net)} pts` : "none yet"} />
            <Mini label="Luck" value={signed(f.luck)} sub="wins" />
          </div>
        </Section>
      ) : o.fantasyHidden ? (
        <Hidden text={`${name} keeps fantasy stats private.`} />
      ) : null}

      {o.leagues.length > 0 ? (
        <Section title="Leagues" right={`${o.leagues.length}`}>
          <ul className="space-y-1.5">
            {o.leagues.map((l) => {
              const body = (
                <>
                  <TeamLogo name={l.team} path={l.logo} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{l.team}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{l.name} · {l.sport.toUpperCase()}{l.shared && !self ? " · You're in this league" : ""}</span>
                  </span>
                  <span className="shrink-0 font-display text-xl tabular-nums">{recordText(l.record)}</span>
                  {l.shared ? <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
                </>
              );
              return (
                <li key={l.leagueId}>
                  {l.shared ? (
                    <button type="button" onClick={() => open(l.leagueId)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-surface-2/50 px-2.5 py-2 text-left">{body}</button>
                  ) : (
                    <div className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface-2/50 px-2.5 py-2">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      ) : o.leaguesHidden ? (
        <Hidden text={`${name} keeps their leagues private.`} />
      ) : (
        <p className="px-1 text-center text-xs text-muted-foreground">No leagues yet.</p>
      )}
    </div>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-1.5 py-2">
      <p className="font-display text-xl leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase text-muted-foreground">{label}</p>
      {sub ? <p className="text-[10px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function Hidden({ text }: { text: string }) {
  return (
    <p className="flex items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface-1 p-4 text-xs text-muted-foreground">
      <Lock className="h-3.5 w-3.5" />{text}
    </p>
  );
}

const PLAYER_PAGE_SPORTS = new Set(["nfl", "nba", "mlb", "nhl", "wnba", "ncaaf", "ncaamb"]);

function PlayerTile({ player }: { player: { sport: string; id: string; name: string; team?: string; headshot?: string } }) {
  const [failed, setFailed] = useState(false);
  const src = player.headshot ? smallEspnImage(player.headshot, 44) : null;
  const body = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 text-xs font-bold text-muted-foreground">
        {src && !failed ? <img decoding="async" src={src} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setFailed(true)} /> : player.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{player.name}</span>
        <span className="block truncate text-[11px] uppercase text-muted-foreground">{player.sport}{player.team ? ` · ${player.team}` : ""}</span>
      </span>
    </>
  );
  const cls = "flex min-h-14 items-center gap-2.5 rounded-xl border border-border bg-surface-2/50 px-2.5 py-2";
  return PLAYER_PAGE_SPORTS.has(player.sport) ? (
    <Link to="/live/player/$sport/$playerId" params={{ sport: player.sport, playerId: player.id }} search={{ date: undefined }} className={cls}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-xl space-y-3" aria-label="Loading profile">
      <div className="h-9 w-20 animate-pulse rounded-lg bg-surface-2" />
      <div className="overflow-hidden rounded-2xl border border-border">
        <div className="h-32 animate-pulse bg-surface-2" />
        <div className="space-y-3 p-4">
          <div className="-mt-12 h-20 w-20 animate-pulse rounded-full border-4 border-card bg-surface-2" />
          <div className="h-5 w-40 animate-pulse rounded bg-surface-2" />
          <div className="h-3 w-28 animate-pulse rounded bg-surface-2" />
          <div className="h-12 animate-pulse rounded-xl bg-surface-2" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-surface-2" />)}</div>
      <div className="h-10 animate-pulse rounded-xl bg-surface-2" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface-2" />
    </div>
  );
}
