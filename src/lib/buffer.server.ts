/**
 * Buffer's GraphQL API (https://api.buffer.com), used by the Post Agent to publish on X and TikTok.
 * Key: BUFFER_API_KEY in Lovable Cloud secrets (Buffer → Settings → API), never in code or logs.
 * Free plan: 1 key, 3,000 requests a month, 10 scheduled posts per channel. The agent hands posts
 * over at most ~20 hours ahead, so it never needs more than 4 queued per channel.
 *
 * Every call returns { ok, ... } and never throws, so one Buffer hiccup can't stop the job.
 */

const ENDPOINT = "https://api.buffer.com";

export type BufferResult<T> = { ok: true; data: T } | { ok: false; error: string };

export interface BufferChannel { id: string; name: string; displayName: string | null; service: string; isDisconnected: boolean; isLocked: boolean; organizationId: string }

export function bufferKey() {
  return process.env["BUFFER_API_KEY"]?.trim() || null;
}

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<BufferResult<T>> {
  const key = bufferKey();
  if (!key) return { ok: false, error: "BUFFER_API_KEY isn't set in Lovable Cloud secrets." };
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, Prefer: "wait=60" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(75_000),
    });
    const text = await res.text();
    let body: { data?: T; errors?: Array<{ message?: string }> } = {};
    try { body = JSON.parse(text); } catch { /* not JSON */ }
    if (!res.ok || body.errors?.length) {
      const msg = body.errors?.map((e) => e.message).filter(Boolean).join("; ") || `HTTP ${res.status}: ${text.slice(0, 160)}`;
      return { ok: false, error: `Buffer: ${msg}`.slice(0, 400) };
    }
    return body.data ? { ok: true, data: body.data } : { ok: false, error: "Buffer sent an empty answer." };
  } catch (e) {
    return { ok: false, error: `Buffer unreachable: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300) };
  }
}

/** Every channel on every organization the key can see. */
export async function bufferChannels(): Promise<BufferResult<BufferChannel[]>> {
  const orgs = await gql<{ account: { organizations: Array<{ id: string }> } }>(`query { account { organizations { id } } }`);
  if (!orgs.ok) return orgs;
  const out: BufferChannel[] = [];
  for (const o of orgs.data.account.organizations) {
    const ch = await gql<{ channels: BufferChannel[] }>(
      `query Channels($org: OrganizationId!) { channels(input: { organizationId: $org }) { id name displayName service isDisconnected isLocked organizationId } }`,
      { org: o.id },
    );
    if (!ch.ok) return ch;
    out.push(...ch.data.channels);
  }
  return { ok: true, data: out };
}

/** The channel for a platform: the saved id if it's still connected, else the first live channel of that service. */
export function pickChannel(channels: BufferChannel[], platform: "x" | "tiktok", savedId: string) {
  const service = platform === "x" ? /^(twitter|x)$/i : /^tiktok$/i;
  const live = channels.filter((c) => service.test(c.service) && !c.isDisconnected && !c.isLocked);
  return (savedId && live.find((c) => c.id === savedId)) || (savedId ? null : live[0] ?? null);
}

export interface NewPost {
  channelId: string;
  text: string;
  mediaUrl: string;
  /** File name Buffer reads the format from (post-1.png / post-1.mp4). */
  fileName: string;
  kind: "image" | "video";
  /** Publish time; null = right now. */
  dueAt: string | null;
  tiktokTitle?: string;
  /** Image description for screen readers (Buffer requires one on every image). */
  altText?: string;
}

export async function bufferCreatePost(p: NewPost): Promise<BufferResult<{ id: string; status: string }>> {
  const asset = p.kind === "video"
    // Buffer's metadata types: video {thumbnailOffset, title}, image {altText (required)}. Unknown fields (like a
    // file name) make Buffer refuse the whole post, which is what stopped the first live post on Dec 16, 2026.
    ? { video: { url: p.mediaUrl, metadata: { thumbnailOffset: 1500 } } }
    : { image: { url: p.mediaUrl, metadata: { altText: (p.altText || "BB Sports graphic").replace(/\s+/g, " ").trim().slice(0, 400) } } };
  const input: Record<string, unknown> = {
    channelId: p.channelId,
    text: p.text,
    schedulingType: "automatic",
    mode: p.dueAt ? "customScheduled" : "shareNow",
    ...(p.dueAt ? { dueAt: p.dueAt } : {}),
    assets: [asset],
    ...(p.tiktokTitle ? { metadata: { tiktok: { title: p.tiktokTitle.slice(0, 90) } } } : {}),
  };
  const r = await gql<{ createPost: { post?: { id: string; status: string }; message?: string } }>(
    `mutation Create($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }`,
    { input },
  );
  if (!r.ok) return r;
  const post = r.data.createPost.post;
  return post ? { ok: true, data: post } : { ok: false, error: `Buffer refused the post: ${r.data.createPost.message ?? "no reason given"}`.slice(0, 400) };
}

export async function bufferPost(id: string): Promise<BufferResult<{ id: string; status: string; externalLink: string | null; sentAt: string | null; dueAt: string | null }>> {
  const r = await gql<{ post: { id: string; status: string; externalLink: string | null; sentAt: string | null; dueAt: string | null } }>(
    `query One($id: PostId!) { post(input: { id: $id }) { id status externalLink sentAt dueAt } }`,
    { id },
  );
  return r.ok ? { ok: true, data: r.data.post } : r;
}

export async function bufferDeletePost(id: string): Promise<BufferResult<true>> {
  const r = await gql<{ deletePost: { __typename?: string; message?: string } }>(
    `mutation Del($id: PostId!) { deletePost(input: { id: $id }) { __typename ... on MutationError { message } } }`,
    { id },
  );
  if (!r.ok) return r;
  return r.data.deletePost?.message ? { ok: false, error: r.data.deletePost.message } : { ok: true, data: true };
}

export interface BufferNumbers { id: string; views: number; watch: number }

/**
 * Views and average seconds watched for a channel's latest sent posts (newest 100, one request). Buffer refreshes
 * them daily and sends 0 for what the network hasn't reported. Personal API keys only.
 */
export async function bufferNumbers(organizationId: string, channelId: string): Promise<BufferResult<BufferNumbers[]>> {
  const r = await gql<{ posts: { edges: Array<{ node: { id: string; metrics: Array<{ type: string; value: number }> | null } }> } }>(
    `query Numbers($input: PostsInput!) { posts(first: 100, input: $input) { edges { node { id metrics { type value } } } } }`,
    { input: { organizationId, filter: { status: ["sent"], channelIds: [channelId] }, sort: [{ field: "dueAt", direction: "desc" }] } },
  );
  if (!r.ok) return r;
  const of = (m: Array<{ type: string; value: number }> | null, type: string) => m?.find((x) => x.type === type)?.value ?? 0;
  return { ok: true, data: r.data.posts.edges.map(({ node }) => ({ id: node.id, views: of(node.metrics, "views"), watch: of(node.metrics, "averageTimeWatched") })) };
}
