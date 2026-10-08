import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/league/page-header";
import { AppearanceEditor } from "@/components/account/appearance-editor";

export const Route = createFileRoute("/_league/profile-appearance")({ head: () => ({ meta: [{ title: "Appearance — BB Sports" }, { name: "description", content: "Choose your BB Sports colors and spacing." }, { property: "og:title", content: "Appearance — BB Sports" }, { property: "og:description", content: "Choose your BB Sports colors and spacing." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: AppearancePage });
function AppearancePage() {
  return <div className="mx-auto max-w-lg pb-6">
    <PageHeader eyebrow="My Account" title="Appearance" />
    <AppearanceEditor />
  </div>;
}
