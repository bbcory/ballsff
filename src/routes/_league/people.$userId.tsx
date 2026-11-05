import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MapPin, ShieldCheck, Users, ArrowLeft, MoreHorizontal, Flag, Ban, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { ContactMember } from "@/components/account/contact-member";
import { useAuth } from "@/lib/auth";
import { useBlockedUsers, submitReport } from "@/lib/moderation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getMemberProfile, toggleMemberFollow } from "@/lib/public-profile.functions";
import { PROFILE_BANNER_BUCKET, useStoredImage } from "@/lib/images";
import { UserAvatar } from "@/components/league/identity";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { BadgeShowcase } from "@/components/badges/badge-bits";
import { getMemberBadges } from "@/lib/badges.functions";
import { ProfileHonors } from "@/components/honors/profile-honors";
import { MemberStubsShowcase } from "@/components/stubs/stubs-showcase";
import { CardShowcase } from "@/components/cards/card-showcase";

const memberQuery = (userId: string) => queryOptions({
  queryKey: ["member-profile", userId],
  queryFn: () => getMemberProfile({ data: { userId } }),
  staleTime: 20_000,
});

const memberBadgesQuery = (userId: string) => queryOptions({
  queryKey: ["badges", "member", userId],
  queryFn: () => getMemberBadges({ data: { userId } }),
  staleTime: 60_000,
});

export const Route = createFileRoute("/_league/people/$userId")({
  head: () => ({ meta: [
    { title: "Member Profile — BB Sports" },
    { name: "description", content: "Member sports identity and social profile." },
    { property: "og:title", content: "Member Profile — BB Sports" },
    { property: "og:description", content: "Member sports identity and social profile." },
    { property: "og:type", content: "profile" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MemberProfilePage,
});

function MemberProfilePage() {
  const { userId } = Route.useParams();
  const { user } = useAuth();
  const blocked = useBlockedUsers(Boolean(user));
  const queryClient = useQueryClient();
  const toggle = useServerFn(toggleMemberFollow);
  const query = useQuery({ ...memberQuery(userId), queryKey: ["member-profile", user?.id ?? "signed-out", userId] });
  const { data, error, isLoading } = query;
  const memberBadges = useQuery(memberBadgesQuery(userId));
  const [tab, setTab] = useState<"friends" | "followers" | "following">("friends");
  const [limit, setLimit] = useState(20);
  const [busy, setBusy] = useState(false);
  const banner = useStoredImage(PROFILE_BANNER_BUCKET, data?.profile.bannerPath ?? null);
  if (isLoading) return <div className="h-72 animate-pulse rounded-lg bg-surface-2" />;
  if (blocked.isBlocked(userId)) return <div className="py-12 text-center"><p className="mb-3 text-sm text-muted-foreground">You blocked this member.</p><Button variant="outline" onClick={()=>blocked.unblock.mutate(userId,{onSuccess:()=>void query.refetch()})}>Unblock</Button></div>;
  if (error || !data) return <div className="py-12 text-center"><p className="mb-3 text-sm text-muted-foreground">That profile is unavailable.</p><Button variant="outline" onClick={()=>void query.refetch()}>Try again</Button></div>;
  const { profile, social, relationship } = data;
  const list = social[tab].slice(0, limit);
  async function follow() {
    if (!data || busy) return;
    setBusy(true);
    const previous = data;
    const next = !data.relationship.following;
    queryClient.setQueryData(["member-profile", user?.id, userId], { ...data, relationship: { ...data.relationship, following: next } });
    try { await toggle({ data: { userId, follow: next } }); await Promise.all([queryClient.invalidateQueries({queryKey:["member-profile"]}),queryClient.invalidateQueries({queryKey:["friends"]}),queryClient.invalidateQueries({queryKey:["contact-state"]})]); }
    catch { queryClient.setQueryData(["member-profile",user?.id,userId], previous);toast.error("Could not update this connection."); }
    finally {setBusy(false);}
  }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between"><Button asChild variant="ghost" size="sm"><Link to="/friends"><ArrowLeft/>People</Link></Button>{relationship.self?<Button asChild variant="ghost" size="icon"><Link to="/profile-privacy" aria-label="Profile privacy"><Settings2/></Link></Button>:<DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Profile actions"><MoreHorizontal/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={()=>{void submitReport({reportedUserId:userId,reason:"Something else",bodySnapshot:profile.bio??"",note:"Member profile report"}).then(()=>toast.success("Report sent.")).catch(()=>toast.error("Could not send report."));}}><Flag/>Report profile</DropdownMenuItem><DropdownMenuItem onClick={()=>blocked.block.mutate(userId,{onSuccess:()=>{void queryClient.invalidateQueries({queryKey:["member-profile"]});toast.success("Member blocked.");}})}><Ban/>Block member</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}</div>
      <section className="overflow-hidden border-b border-border">
        <div className="h-36 overflow-hidden bg-surface-2">{banner ? <img src={banner} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-end px-6"><ShieldCheck className="h-20 w-20 text-primary/15"/></div>}</div>
        <div className="px-4 pb-4">
          <div className="-mt-9 flex items-end gap-3">
            <UserAvatar name={profile.displayName} path={profile.avatarPath} size={76} className="border-4 border-card" />
            <div className="min-w-0 flex-1 pb-1"><div className="flex flex-wrap items-center gap-1"><h1 className="min-w-0 truncate text-xl">{profile.displayName}</h1><ProfileHonors userId={userId} /></div><p className="text-xs text-muted-foreground">@{profile.username}</p></div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">{relationship.self?<Button asChild size="sm" variant="outline"><Link to="/profile-edit">Edit profile</Link></Button>:<><Button size="sm" disabled={busy} variant={relationship.following?"outline":"default"} onClick={()=>void follow()}>{busy?"Updating…":relationship.following?"Following":relationship.friends?"Follow back":"Follow"}</Button><ContactMember userId={userId} name={profile.displayName}/></>}</div>
          {profile.bio && <p className="mt-3 text-sm">{profile.bio}</p>}
          {profile.location && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{profile.location}</p>}
        </div>
      </section>
      <section className="panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm uppercase text-muted-foreground">Badge showcase</h2>
          <span className="num text-[11px] text-muted-foreground">{memberBadges.data?.badges.length ?? 0} earned</span>
        </div>
        <BadgeShowcase
          badges={(memberBadges.data?.showcase ?? []).flatMap((slug) => {
            const badge = memberBadges.data?.badges.find((item) => item.slug === slug);
            return badge ? [badge] : [];
          })}
        />
      </section>
      <CardShowcase userId={userId} />
      <MemberStubsShowcase userId={userId} />
      <section className="grid grid-cols-3 gap-2">
        {(["friends", "followers", "following"] as const).map((key) => <Button key={key} variant={tab === key ? "secondary" : "ghost"} onClick={() => {setTab(key);setLimit(20);}} className="h-auto flex-col py-2"><span>{social[({friends:"friendCount",followers:"followerCount",following:"followingCount"} as const)[key]] ?? "—"}</span><span className="text-[10px] font-normal uppercase">{key}</span></Button>)}
      </section>
      {social.visible ? <section className="panel divide-y divide-border">{list.map((person) => <Link key={person?.user_id} to="/people/$userId" params={{ userId: person?.user_id ?? "" }} className="flex items-center gap-3 px-3 py-2.5"><UserAvatar name={person?.display_name || person?.username || "Member"} path={person?.avatar_path ?? null} size={34} /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{person?.display_name || person?.username}</span></Link>)}{list.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nothing to show here yet.</p>}</section> : <p className="panel p-4 text-sm text-muted-foreground">Their social connections are private.</p>}
      {social[tab].length>limit&&<Button variant="ghost" onClick={()=>setLimit(n=>n+20)}>Show more people</Button>}
      {profile.featuredPlayers?.length>0&&<section className="border-y border-border py-4"><h2 className="mb-3 text-sm font-semibold">My Guys</h2><div className="divide-y divide-border">{profile.featuredPlayers.map(player=><div key={`${player.sport}:${player.id}`} className="flex items-center justify-between gap-2 py-2"><span className="text-sm font-semibold">{player.name}</span><span className="text-xs uppercase text-muted-foreground">{player.sport}{player.team?` · ${player.team}`:""}</span></div>)}</div></section>}
      {profile.favoriteTeams && Object.keys(profile.favoriteTeams).length > 0 && <section className="panel p-4"><h2 className="mb-3 text-sm uppercase text-muted-foreground">Favorite teams</h2><div className="flex flex-wrap gap-2">{Object.entries(profile.favoriteTeams).map(([sport, team]) => <span key={sport} className="rounded-md border border-border bg-surface-2 px-2 py-1 text-xs"><b className="uppercase text-primary">{sport}</b> · {team}</span>)}</div></section>}
      {data.leagues.length > 0 && <section className="panel p-4"><h2 className="mb-3 flex items-center gap-2 text-sm uppercase text-muted-foreground"><Users className="h-4 w-4" />Leagues</h2>{data.leagues.map((row, index) => <p key={index} className="text-sm">{(row.leagues as { name?: string } | null)?.name ?? "League"} <span className="text-xs text-muted-foreground">· {row.role}</span></p>)}</section>}
      {relationship.friends && <p className="flex items-center justify-center gap-1 text-xs text-primary"><ShieldCheck className="h-3.5 w-3.5" />Friends</p>}
    </div>
  );
}