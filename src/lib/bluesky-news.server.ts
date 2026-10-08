/**
 * Bluesky headlines from the curated Sports Wire follows.
 *
 * Reads each account's public author feed through the unauthenticated
 * public.api.bsky.app endpoint and maps posts onto the same FeedRow shape the
 * ESPN headline feeds use, so sport news pages can merge both sources.
 */

import { SPORTS_WIRE, type WireSport } from "./sports-wire";
import type { FeedRow } from "./news.server";

const API = "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed";

interface BskyPost {
  uri?: string;
  record?: { text?: string; createdAt?: string };
  isRepost?: boolean;
}

interface BskyFeed {
  feed?: { post?: BskyPost }[];
}

const cache = new Map<string, { at: number; rows: FeedRow[] }>();
const CACHE_MS = 5 * 60_000;

function handleOf(url: string): string {
  return url.split("/profile/")[1]?.split(/[/?#]/)[0] ?? "";
}

function postUrl(handle: string, uri: string): string {
  const rkey = uri.split("/").pop() ?? "";
  return rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : `https://bsky.app/profile/${handle}`;
}

const INJURY_RE = /injur|out |questionable|doubtful|sprain|strain|surgery|injured list|\bil\b|day-to-day/i;

async function authorFeed(handle: string, name: string): Promise<FeedRow[]> {
  try {
    const res = await fetch(`${API}?actor=${encodeURIComponent(handle)}&limit=15&filter=posts_no_replies`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as BskyFeed;
    const rows: FeedRow[] = [];
    for (const entry of json.feed ?? []) {
      const post = entry.post;
      const text = (post?.record?.text ?? "").replace(/\s+/g, " ").trim();
      if (!post?.uri || !text) continue;
      rows.push({
        id: post.uri,
        headline: text.length > 180 ? `${text.slice(0, 177)}…` : text,
        summary: name,
        url: postUrl(handle, post.uri),
        severity: INJURY_RE.test(text) ? "injury" : "news",
        publishedAt: post.record?.createdAt ?? new Date().toISOString(),
        source: "Bluesky",
      });
    }
    return rows;
  } catch {
    return [];
  }
}

/** Recent Bluesky posts from the curated follows for one sport (cached 5 minutes). */
export async function blueskyNewsFor(sport: WireSport, limit = 15): Promise<FeedRow[]> {
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows.slice(0, limit);

  const sources = SPORTS_WIRE.filter((s) => s.sport === sport);
  const groups = await Promise.all(sources.map((s) => authorFeed(handleOf(s.url), s.name)));
  const rows = groups
    .flat()
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  cache.set(sport, { at: Date.now(), rows });
  return rows.slice(0, limit);
}

/** Merge two feeds newest-first, de-duplicated by headline text. */
export function mergeFeeds(a: FeedRow[], b: FeedRow[], limit: number): FeedRow[] {
  const seen = new Set<string>();
  const out: FeedRow[] = [];
  for (const row of [...a, ...b].sort(
    (x, y) => new Date(y.publishedAt).getTime() - new Date(x.publishedAt).getTime(),
  )) {
    const key = row.headline.toLowerCase().slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
    if (out.length >= limit) break;
  }
  return out;
}
