import { createFileRoute } from "@tanstack/react-router";
import { MemberProfile } from "@/components/profile/member-profile";

export const Route = createFileRoute("/_league/people/$userId")({
  head: () => ({ meta: [
    { title: "Member Profile — BB Sports" },
    { name: "description", content: "Level, titles, leagues, cards and your head-to-head record." },
    { property: "og:title", content: "Member Profile — BB Sports" },
    { property: "og:description", content: "Level, titles, leagues, cards and your head-to-head record." },
    { property: "og:type", content: "profile" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MemberProfilePage,
});

function MemberProfilePage() {
  const { userId } = Route.useParams();
  return <MemberProfile key={userId} userId={userId} />;
}
