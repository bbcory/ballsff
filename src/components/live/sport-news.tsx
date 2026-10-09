import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Newspaper, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedSection } from "@/components/live/live-feed-ui";
import { scoresNewsQuery } from "@/lib/news-queries";
import { sportConfig, type SportKey } from "@/lib/sports-config";

function timeAgo(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

/** Sport news remains visible regardless of the day's game count. */
export function SportNews({ sport, competition }: { sport: SportKey; competition: string }) {
  const news = useQuery(scoresNewsQuery(sport, competition));
  const items = news.data?.items ?? [];
  return (
    <FeedSection
      title={<span className="flex items-center gap-2"><Newspaper className="h-3.5 w-3.5 text-primary" />{sportConfig(sport).label} news</span>}
      className="mt-5"
      action={<Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label="Refresh sport news" title="Refresh news" disabled={news.isFetching} onClick={() => void news.refetch()}><RefreshCw className={news.isFetching ? "animate-spin motion-reduce:animate-none" : ""} /></Button>}
    >
      {news.isPending ? (
        <div className="space-y-4 border-b border-border/60 py-4 motion-safe:animate-pulse" role="status" aria-label="Loading sport news">
          {[0, 1, 2].map((i) => <div key={i} className="space-y-2"><div className="h-2 w-24 rounded bg-muted" /><div className="h-3 w-4/5 rounded bg-muted" /></div>)}
        </div>
      ) : items.length === 0 ? (
        <p className="border-b border-border/60 py-4 text-xs text-muted-foreground">{news.isError ? "News couldn’t load. Try refreshing." : "No recent headlines."}</p>
      ) : (
        <div className="divide-y divide-border/60 border-b border-border/60">
          {items.map((item, index) => {
            const content = <>
              <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
                <span className="font-semibold text-primary">{item.source}</span><span aria-hidden>·</span>
                <time dateTime={item.publishedAt}>{timeAgo(item.publishedAt)}</time>
                {item.severity === "injury" && <span className="font-semibold text-destructive">Injury</span>}
              </div>
              <div className="flex items-start gap-3">
                <p className={`min-w-0 flex-1 break-words font-semibold text-foreground ${index === 0 ? "text-base leading-snug" : "text-[13px] leading-snug"}`}>{item.headline}</p>
                {item.url && <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />}
              </div>
              {index === 0 && item.summary && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.summary}</p>}
            </>;
            return item.url ? <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" className="group block px-1 py-3 transition-colors hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">{content}</a> : <article key={item.id} className="px-1 py-3">{content}</article>;
          })}
        </div>
      )}
    </FeedSection>
  );
}