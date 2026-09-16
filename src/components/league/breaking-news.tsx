import { useQuery } from "@tanstack/react-query";
import { Zap } from "lucide-react";

import { SectionCard } from "./section-card";
import { Badge } from "@/components/ui/badge";
import { breakingNewsQuery } from "@/lib/news-queries";

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (!Number.isFinite(mins)) return "";
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

/** Live league-wide injury and news wire, refreshed in the background. */
export function BreakingNews({ limit = 8 }: { limit?: number }) {
  const { data } = useQuery(breakingNewsQuery(limit));
  const items = data?.items ?? [];
  if (items.length === 0) return null;

  return (
    <SectionCard title="Breaking news" icon={Zap}>
      <div className="space-y-2">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.url || undefined}
            target="_blank"
            rel="noreferrer"
            className="block rounded-lg border border-border bg-surface-2 p-3"
          >
            <div className="mb-1 flex items-center gap-2">
              {item.severity === "injury" ? (
                <Badge variant="destructive" className="text-[10px]">
                  Injury
                </Badge>
              ) : null}
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {timeAgo(item.publishedAt)}
              </span>
            </div>
            <p className="text-sm font-semibold leading-snug">{item.headline}</p>
            {item.summary ? (
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.summary}</p>
            ) : null}
          </a>
        ))}
      </div>
    </SectionCard>
  );
}
