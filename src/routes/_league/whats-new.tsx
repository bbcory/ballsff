import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/league/page-header";
import { UpdateCard } from "@/components/whats-new/update-card";
import type { UpdateNote } from "@/lib/whats-new";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/whats-new")({
  head: () => ({
    meta: [
      { title: "What's New — BB Sports" },
      { name: "description", content: "Every BB Sports update, newest first." },
      { property: "og:title", content: "What's New — BB Sports" },
      { property: "og:description", content: "Every BB Sports update, newest first." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WhatsNewPage,
});

function WhatsNewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["whats-new", "archive"],
    queryFn: async () => {
      const { data } = await supabase.from("app_updates").select("id,title,bullets,status,published_at")
        .eq("status", "published").order("published_at", { ascending: false });
      return (data ?? []) as UpdateNote[];
    },
  });
  return (
    <div className="mx-auto max-w-lg space-y-3 pb-8">
      <PageHeader title="What's new" description="Every app update, newest first." />
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}
      {data?.length === 0 && <p className="panel p-4 text-sm text-muted-foreground">No updates posted yet.</p>}
      {data?.map((n) => <div key={n.id} className="panel p-4"><UpdateCard note={n} /></div>)}
    </div>
  );
}
