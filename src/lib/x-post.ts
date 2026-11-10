/**
 * Posting to X (pure signing + one fetch helper). OAuth 1.0a user context:
 * the BB Sports account's own keys, kept in Lovable Cloud secrets
 * (X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET), never in code.
 * JSON bodies are not part of an OAuth 1.0a signature, so only the oauth_*
 * parameters are signed. Works on Cloudflare Workers (Web Crypto, fetch).
 */

export interface XKeys { apiKey: string; apiSecret: string; accessToken: string; accessSecret: string }

export function xKeysFrom(env: Record<string, string | undefined>): XKeys | null {
  const apiKey = env["X_API_KEY"]?.trim(), apiSecret = env["X_API_SECRET"]?.trim(), accessToken = env["X_ACCESS_TOKEN"]?.trim(), accessSecret = env["X_ACCESS_SECRET"]?.trim();
  return apiKey && apiSecret && accessToken && accessSecret ? { apiKey, apiSecret, accessToken, accessSecret } : null;
}

/** RFC 3986 percent-encoding, as OAuth 1.0a requires. */
export function pct(s: string) {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function signatureBase(method: string, url: string, params: Record<string, string>) {
  const sorted = Object.keys(params).sort().map((k) => `${pct(k)}=${pct(params[k]!)}`).join("&");
  return `${method.toUpperCase()}&${pct(url)}&${pct(sorted)}`;
}

async function hmacSha1Base64(key: string, text: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
  let bin = "";
  for (const b of sig) bin += String.fromCharCode(b);
  return btoa(bin);
}

export async function oauthHeader(method: string, url: string, keys: XKeys, extra: Record<string, string> = {}, nonce?: string, timestamp?: string) {
  const oauth: Record<string, string> = {
    oauth_consumer_key: keys.apiKey,
    oauth_nonce: nonce ?? crypto.randomUUID().replace(/-/g, ""),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp ?? String(Math.floor(Date.now() / 1000)),
    oauth_token: keys.accessToken,
    oauth_version: "1.0",
  };
  const base = signatureBase(method, url, { ...oauth, ...extra });
  const signature = await hmacSha1Base64(`${pct(keys.apiSecret)}&${pct(keys.accessSecret)}`, base);
  const all = { ...oauth, oauth_signature: signature };
  return "OAuth " + Object.keys(all).sort().map((k) => `${pct(k)}="${pct(all[k as keyof typeof all])}"`).join(", ");
}

const MEDIA_URL = "https://api.x.com/2/media/upload";
const POST_URL = "https://api.x.com/2/tweets";
/** X's image limit is 5 MB. */
export const X_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** X's own words from an error body ("detail" / "title" / v1 "errors[0].message"), trimmed. */
export function xErrorDetail(body: string) {
  try {
    const j = JSON.parse(body) as { detail?: string; title?: string; errors?: Array<{ message?: string; detail?: string }> };
    const text = j.detail || j.errors?.[0]?.message || j.errors?.[0]?.detail || j.title || "";
    return text.replace(/\s+/g, " ").trim().slice(0, 160);
  } catch {
    return body.replace(/\s+/g, " ").trim().slice(0, 160);
  }
}

export function explain(status: number, body: string) {
  const detail = xErrorDetail(body);
  if (status === 401) return "X rejected the keys. Check the four X_ secrets in Lovable Cloud.";
  if (status === 402 || /credits?|payment|billing|insufficient|balance/i.test(body)) return "X needs credit on the developer account before it will post (console.x.com → Billing).";
  if (status === 403) {
    if (/duplicate/i.test(body)) return "X refused the post as a duplicate of a recent one.";
    if (/oauth1|permission|not permitted|forbidden|read-only|access level/i.test(body)) return "X refused the post: the app's permission must be Read and Write, then make a new access token and update X_ACCESS_TOKEN / X_ACCESS_SECRET.";
    return `X refused the post (403)${detail ? `: ${detail}` : ""}.`;
  }
  if (status === 429) return "X rate limit hit. It will retry on the next run.";
  return `X didn't accept the post (${status})${detail ? `: ${detail}` : ""}.`;
}

/** "image/png" / "image/jpeg" from the first bytes of a base64 image. */
export function imageMime(imageBase64: string) {
  return imageBase64.startsWith("/9j/") ? "image/jpeg" : "image/png";
}

function bytesFromBase64(b64: string) {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Upload one image. JSON (base64) first; if X turns that format down, the same
 * image again as multipart form data (the other format X documents). Neither
 * body is part of the OAuth 1.0a signature.
 */
async function uploadImage(keys: XKeys, imageBase64: string): Promise<string> {
  const media_type = imageMime(imageBase64);
  const asJson = await fetch(MEDIA_URL, {
    method: "POST",
    headers: { Authorization: await oauthHeader("POST", MEDIA_URL, keys), "Content-Type": "application/json" },
    body: JSON.stringify({ media: imageBase64, media_category: "tweet_image", media_type }),
  });
  let text = await asJson.text();
  let res = asJson;
  if (!asJson.ok && [400, 415, 422].includes(asJson.status)) {
    const form = new FormData();
    form.append("media", new Blob([bytesFromBase64(imageBase64)], { type: media_type }), media_type === "image/jpeg" ? "post.jpg" : "post.png");
    form.append("media_category", "tweet_image");
    form.append("media_type", media_type);
    res = await fetch(MEDIA_URL, { method: "POST", headers: { Authorization: await oauthHeader("POST", MEDIA_URL, keys) }, body: form });
    text = await res.text();
  }
  if (!res.ok) throw new Error(`Image upload: ${explain(res.status, text)}`);
  const parsed = JSON.parse(text) as { data?: { id?: string }; media_id_string?: string };
  const mediaId = parsed.data?.id ?? parsed.media_id_string;
  if (!mediaId) throw new Error("X didn't return the uploaded image.");
  return mediaId;
}

/** Upload one image and publish a post with it. Returns the new post's id and link. */
export async function postImageToX(keys: XKeys, imageBase64: string, text: string) {
  const mediaId = await uploadImage(keys, imageBase64);
  const res = await fetch(POST_URL, {
    method: "POST",
    headers: { Authorization: await oauthHeader("POST", POST_URL, keys), "Content-Type": "application/json" },
    body: JSON.stringify({ text, media: { media_ids: [mediaId] } }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(explain(res.status, body));
  const id = (JSON.parse(body) as { data?: { id?: string } }).data?.id ?? "";
  return { id, url: id ? `https://x.com/i/web/status/${id}` : null };
}

export interface XAccountCheck {
  ok: boolean;
  username: string | null;
  /** From X's x-access-level header: "read", "read-write", "read-write-directmessages". */
  access: string | null;
  message: string;
}

/** Pure: turn the account lookup's response into a plain answer. */
export function readAccountCheck(status: number, body: string, access: string | null): XAccountCheck {
  if (status >= 200 && status < 300) {
    let username: string | null = null;
    try { username = (JSON.parse(body) as { data?: { username?: string } }).data?.username ?? null; } catch { /* keep null */ }
    const canPost = !access || /write/i.test(access);
    return {
      ok: canPost,
      username,
      access,
      message: canPost
        ? `Connected${username ? ` as @${username}` : ""}. The keys work and can post.`
        : `Connected${username ? ` as @${username}` : ""}, but the access token is read-only. In the X developer console set the app's permission to Read and Write, make a new access token, and update X_ACCESS_TOKEN / X_ACCESS_SECRET.`,
    };
  }
  return { ok: false, username: null, access, message: explain(status, body) };
}

const ME_URL = "https://api.x.com/2/users/me";

/** Check the keys without posting anything: who they belong to and whether they can post. */
export async function checkXAccount(keys: XKeys): Promise<XAccountCheck> {
  const res = await fetch(ME_URL, { headers: { Authorization: await oauthHeader("GET", ME_URL, keys) } });
  return readAccountCheck(res.status, await res.text(), res.headers.get("x-access-level"));
}

/**
 * Length the way X counts it: every link is 23, most emoji and CJK characters
 * are 2, everything else 1. (Plain .length undercounts emoji and overcounts links.)
 */
export function xLength(text: string): number {
  const withoutUrls = (text ?? "").replace(/https?:\/\/\S+/gi, "");
  const urls = ((text ?? "").match(/https?:\/\/\S+/gi) ?? []).length;
  let n = urls * 23;
  // Count each emoji sequence (with joiners, skin tones and variation selectors) once, as 2.
  const seq = /\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*/gu;
  const emoji = withoutUrls.match(seq) ?? [];
  n += emoji.length * 2;
  for (const ch of withoutUrls.replace(seq, "")) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp === 0xfe0f || cp === 0x200d) continue;
    const light = cp <= 4351 || (cp >= 8192 && cp <= 8205) || (cp >= 8208 && cp <= 8223) || (cp >= 8242 && cp <= 8247);
    n += light ? 1 : 2;
  }
  return n;
}
