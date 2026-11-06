import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminCardsTools } from "@/components/cards/admin-cards-tools";
import { SetStudio } from "@/components/cards/set-studio";

export const Route = createFileRoute("/_league/admin_/cards")({
  head: () => ({ meta: [
    { title: "Cards — BB Sports Admin" },
    { name: "description", content: "Card database health, the explainer image, Set Studio and pack pull rates." },
    { property: "og:title", content: "Cards — BB Sports Admin" },
    { property: "og:description", content: "Manage Player Cards, packs and sets." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: CardsAdminPage,
});

function CardsAdminPage() {
  return (
    <AdminShell title="Cards">
      <AdminCardsTools />
      <SetStudio />
    </AdminShell>
  );
}
