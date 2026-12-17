/**
 * Checks GitHub's signed OIDC token (see github-oidc.ts for why). The signature is checked against GitHub's
 * published keys with WebCrypto (works on Cloudflare Workers); keys are kept for an hour per server copy and
 * fetched again when a token names a key we don't have.
 */
import { GITHUB_ISSUER, b64urlBytes, oidcClaimsProblem, splitJwt, type OidcRule } from "./github-oidc";

type Jwk = JsonWebKey & { kid?: string };
let keys: { at: number; list: Jwk[] } | null = null;

async function githubKeys(force: boolean): Promise<Jwk[]> {
  if (!force && keys && Date.now() - keys.at < 3_600_000) return keys.list;
  const res = await fetch(`${GITHUB_ISSUER}/.well-known/jwks`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`GitHub keys ${res.status}`);
  const body = (await res.json()) as { keys?: Jwk[] };
  keys = { at: Date.now(), list: Array.isArray(body.keys) ? body.keys : [] };
  return keys.list;
}

/** Null when the token is a valid GitHub token for this rule, otherwise why not. */
export async function githubOidcProblem(token: string, rule: OidcRule): Promise<string | null> {
  const jwt = splitJwt(token);
  if (!jwt) return "not a token";
  if (jwt.header["alg"] !== "RS256") return "wrong algorithm";
  const kid = String(jwt.header["kid"] ?? "");
  let jwk = (await githubKeys(false)).find((k) => k.kid === kid);
  if (!jwk) jwk = (await githubKeys(true)).find((k) => k.kid === kid);
  if (!jwk) return "unknown key";
  const pub: JsonWebKey = { kty: String(jwk.kty), n: String(jwk.n), e: String(jwk.e) };
  const key = await crypto.subtle.importKey("jwk", pub, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const sig = b64urlBytes(jwt.sig);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig.buffer.slice(sig.byteOffset, sig.byteOffset + sig.byteLength) as ArrayBuffer, new TextEncoder().encode(jwt.signed));
  if (!ok) return "bad signature";
  return oidcClaimsProblem(jwt.claims, rule, Math.floor(Date.now() / 1000));
}

/** Null when the request carries a valid GitHub token for this rule (Authorization: Bearer …). */
export async function requireGithubOidc(request: Request, rule: OidcRule): Promise<Response | null> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!token) return new Response("Unauthorized", { status: 401 });
  try {
    const problem = await githubOidcProblem(token, rule);
    if (problem) return new Response(`Unauthorized: ${problem}`, { status: 401 });
  } catch (e) {
    return new Response(`Unauthorized: ${e instanceof Error ? e.message : "check failed"}`, { status: 401 });
  }
  return null;
}
