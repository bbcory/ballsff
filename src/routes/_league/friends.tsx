import { createFileRoute } from "@tanstack/react-router";
import { FriendsDirectory } from "@/components/account/friends-directory";
import { PageHeader } from "@/components/league/page-header";

export const Route = createFileRoute("/_league/friends")({
  head: () => ({ meta: [
    { title: "Friends — BB Sports" },
    { name: "description", content: "Your friends, followers and connections on BB Sports." },
    { property: "og:title", content: "Friends — BB Sports" },
    { property: "og:description", content: "Find your league mates and manage your BB Sports connections." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FriendsPage,
});

function FriendsPage() {
  return <div className="mx-auto max-w-lg pb-6"><PageHeader eyebrow="My Account" title="Friends" /><FriendsDirectory /></div>;
}