import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { BadgeCard, BadgeMark, BadgeShowcase } from "@/components/badges/badge-bits";
import { badgeCaseQuery } from "@/lib/predict-queries";
import { setShowcase } from "@/lib/badges.functions";
import { SOURCE_LABEL, sortByPrestige, TIERS, TIER_STYLE, type BadgeSource } from "@/lib/badges";

export const Route = createFileRoute("/_league/badges")({
  head: () => ({
    meta: [
      { title: "Badge Case — BB Sports" },
      { name: "description", content: "Track and showcase fantasy, live scores and prediction achievements." },
      { property: "og:title", content: "Badge Case — BB Sports" },
      { property: "og:description", content: "Track and showcase achievements across BB Sports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BadgeCasePage,
});

const SOURCES: (BadgeSource | "all")[] = ["all", "fantasy", "scores", "predict"];

function BadgeCasePage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery(badgeCaseQuery());
  const [source, setSource] = useState<BadgeSource | "all">("all");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  const badges = data?.badges ?? [];
  const earned = useMemo(() => badges.filter((b) => b.earnedAt).sort(sortByPrestige), [badges]);
  const showcaseSlugs = picking ? picked : (data?.showcase ?? []).map((s) => s.slug);
  const showcase = showcaseSlugs
    .map((slug) => earned.find((b) => b.slug === slug))
    .filter(Boolean)
    .map((b) => ({ slug: b!.slug, name: b!.name, tier: b!.tier, source: b!.source, icon: b!.icon }));

  const save = useMutation({
    mutationFn: () => setShowcase({ data: { slugs: picked } }),
    onSuccess: () => {
      toast.success("Showcase updated.");
      setPicking(false);
      void qc.invalidateQueries({ queryKey: ["badges"] });
    },
  });

  const list = badges
    .filter((b) => source === "all" || b.source === source)
    .sort((a, b) => {
      const ea = a.earnedAt ? 0 : 1;
      const eb = b.earnedAt ? 0 : 1;
      if (ea !== eb) return ea - eb;
      return TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier);
    });

  const toggle = (slug: string, isEarned: boolean) => {
    if (!picking || !isEarned) return;
    setPicked((cur) =>
      cur.includes(slug) ? cur.filter((s) => s !== slug) : cur.length >= 3 ? cur : [...cur, slug],
    );
  };

  return (
    <div className="space-y-3">
      <PageHeader title="Badge case" description={`${earned.length} of ${badges.length} earned`} />

      <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
        <div className="mb-2 flex items-center gap-2">
          <p className="flex-1 text-[11px] uppercase text-muted-foreground">Showcase · 3 slots</p>
          {picking ? (
            <>
              <button
                type="button"
                onClick={() => setPicking(false)}
                className="text-[12px] text-muted-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => save.mutate()}
                className="rounded-md bg-primary px-3 py-1 text-[12px] font-semibold text-primary-foreground"
              >
                Save
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setPicked((data?.showcase ?? []).map((s) => s.slug));
                setPicking(true);
              }}
              className="text-[12px] text-primary"
            >
              Edit
            </button>
          )}
        </div>
        <BadgeShowcase
          badges={showcase}
          empty={picking ? "Tap up to three badges below." : "Pin your best three here."}
        />
      </div>

      <div className="grid grid-cols-4 gap-1">
        {SOURCES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSource(s)}
            className={`flex h-10 min-w-0 items-center justify-center gap-1 rounded-md px-1 text-[10px] font-semibold uppercase ${
              source === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {s === "all" ? "All" : <><BadgeMark name={SOURCE_LABEL[s]} tier="common" source={s} size="chip" /><span className="truncate">{SOURCE_LABEL[s]}</span></>}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-[10px] uppercase">
        {TIERS.map((t) => (
          <span key={t} className={`rounded-md border px-2 py-0.5 ${TIER_STYLE[t].ring} ${TIER_STYLE[t].text}`}>
            {TIER_STYLE[t].label}
          </span>
        ))}
      </div>

      {isLoading && <p className="py-8 text-center text-[12px] text-muted-foreground">Loading your case…</p>}

      <div className="space-y-2 pb-4">
        {list.map((b) => (
          <div key={b.slug} className={picking && picked.includes(b.slug) ? "rounded-xl ring-2 ring-primary" : ""}>
            <BadgeCard badge={b} onPick={() => toggle(b.slug, Boolean(b.earnedAt))} />
          </div>
        ))}
      </div>
    </div>
  );
}
