import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { FriendsDirectory } from "@/components/account/friends-directory";

export const Route = createFileRoute("/_league/friends")({
  head: () => ({ meta: [
    { title: "People — BB Sports" },
    { name: "description", content: "Your friends, followers and connections on BB Sports." },
    { property: "og:title", content: "People — BB Sports" },
    { property: "og:description", content: "Find your league mates and manage your BB Sports connections." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FriendsPage,
});

function FriendsPage() {
  return (
    <div className="mx-auto max-w-2xl pb-6">
      <div className="flex items-center gap-1 pb-3 pt-1">
        <Link to="/chat" aria-label="Back to chats" className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-foreground active:bg-surface-2">
          <ChevronLeft className="h-6 w-6" />
        </Link>
        <h1 className="font-display text-3xl uppercase leading-none">People</h1>
      </div>
      <FriendsDirectory />
    </div>
  );
}
