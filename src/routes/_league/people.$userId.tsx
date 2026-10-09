import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MapPin, MessageCircle, ShieldCheck, Users } from "lucide-react";
import { getMemberProfile, toggleMemberFollow } from "@/lib/public-profile.functions";
import { PROFILE_BANNER_BUCKET, useStoredImage } from "@/lib/images";
import { UserAvatar } from "@/components/league/identity";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { BadgeShowcase } from "@/components/badges/badge-bits";
import { getMemberBadges } from "@/lib/badges.functions";
import { ProfileHonors } from "@/components/honors/profile-honors";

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
  const queryClient = useQueryClient();
  const toggle = useServerFn(toggleMemberFollow);
  const { data, error, isLoading } = useQuery(memberQuery(userId));
  const memberBadges = useQuery(memberBadgesQuery(userId));
  const [tab, setTab] = useState<"friends" | "followers" | "following">("friends");
  const banner = useStoredImage(PROFILE_BANNER_BUCKET, data?.profile.bannerPath ?? null);
  if (isLoading) return <div className="h-72 animate-pulse rounded-lg bg-surface-2" />;
  if (error || !data) return <p className="py-12 text-center text-sm text-muted-foreground">That profile could not be loaded.</p>;
  const { profile, social, relationship } = data;
  const list = social[tab];
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Profile" description={`@${profile.username}`} />
      <section className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="h-28 overflow-hidden bg-surface-2">{banner ? <img src={banner} alt="" className="h-full w-full object-cover" /> : null}</div>
        <div className="px-4 pb-4">
          <div className="-mt-9 flex items-end gap-3">
            <UserAvatar name={profile.displayName} path={profile.avatarPath} size={76} className="border-4 border-card" />
            <div className="min-w-0 flex-1 pb-1"><div className="flex flex-wrap items-center gap-1"><h1 className="min-w-0 truncate text-xl">{profile.displayName}</h1><ProfileHonors userId={userId} /></div><p className="text-xs text-muted-foreground">@{profile.username}</p></div>
            {!relationship.self && <Button size="sm" variant={relationship.following ? "outline" : "default"} onClick={async () => { await toggle({ data: { userId, follow: !relationship.following } }); await queryClient.invalidateQueries({ queryKey: ["member-profile", userId] }); }}>{relationship.following ? "Following" : "Follow"}</Button>}
          </div>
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
      <section className="grid grid-cols-3 gap-2">
        {(["friends", "followers", "following"] as const).map((key) => <Button key={key} variant={tab === key ? "default" : "outline"} onClick={() => setTab(key)} className="h-auto flex-col py-2"><span>{social[`${key.slice(0, -1)}Count` as "friendCount" | "followerCount" | "followingCount"]}</span><span className="text-[10px] font-normal uppercase">{key}</span></Button>)}
      </section>
      {social.visible ? <section className="panel divide-y divide-border">{list.map((person) => <Link key={person?.user_id} to="/people/$userId" params={{ userId: person?.user_id ?? "" }} className="flex items-center gap-3 px-3 py-2.5"><UserAvatar name={person?.display_name || person?.username || "Member"} path={person?.avatar_path ?? null} size={34} /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{person?.display_name || person?.username}</span></Link>)}{list.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nothing to show here yet.</p>}</section> : <p className="panel p-4 text-sm text-muted-foreground">Their social connections are private.</p>}
      {profile.favoriteTeams && Object.keys(profile.favoriteTeams).length > 0 && <section className="panel p-4"><h2 className="mb-3 text-sm uppercase text-muted-foreground">Favorite teams</h2><div className="flex flex-wrap gap-2">{Object.entries(profile.favoriteTeams).map(([sport, team]) => <span key={sport} className="rounded-md border border-border bg-surface-2 px-2 py-1 text-xs"><b className="uppercase text-primary">{sport}</b> · {team}</span>)}</div></section>}
      {data.leagues.length > 0 && <section className="panel p-4"><h2 className="mb-3 flex items-center gap-2 text-sm uppercase text-muted-foreground"><Users className="h-4 w-4" />Leagues</h2>{data.leagues.map((row, index) => <p key={index} className="text-sm">{(row.leagues as { name?: string } | null)?.name ?? "League"} <span className="text-xs text-muted-foreground">· {row.role}</span></p>)}</section>}
      {relationship.friends && <p className="flex items-center justify-center gap-1 text-xs text-primary"><ShieldCheck className="h-3.5 w-3.5" />Friends</p>}
      {!relationship.self && <Button variant="outline" asChild className="w-full"><Link to="/chat"><MessageCircle className="mr-2 h-4 w-4" />Open chats</Link></Button>}
    </div>
  );
}