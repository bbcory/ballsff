/**
 * Who may call the Post render hook without the job token: GitHub's own signed "OIDC" token, which a GitHub
 * Actions run can ask GitHub for (permissions: id-token: write). GitHub signs it and says which repository,
 * workflow and branch the run belongs to, so no password or secret has to be stored in GitHub.
 * Added Dec 17, 2026: Cory couldn't get into the bbcory GitHub account to add the HQ secrets.
 *
 * Pure rules here (tested in tests/github-oidc.test.ts); the signature check is in github-oidc.server.ts.
 */

export const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";

/** One workflow that may call one hook. IDs, not names, so a renamed account or repo can't be impersonated. */
export interface OidcRule {
  audience: string;
  repositoryId: string;
  ownerId: string;
  /** "<owner>/<repo>/.github/workflows/<file>.yml@refs/heads/<branch>" */
  workflowRef: string;
}

export const POST_RENDER_RULE: OidcRule = {
  audience: "bbsports-post-render",
  repositoryId: "1445654374",
  ownerId: "352439890",
  workflowRef: "bbcory/ballsff/.github/workflows/post-render.yml@refs/heads/main",
};

/** Why the claims are refused, or null when they pass. `nowSec` is Unix seconds. */
export function oidcClaimsProblem(claims: Record<string, unknown>, rule: OidcRule, nowSec: number): string | null {
  const skew = 60;
  if (claims["iss"] !== GITHUB_ISSUER) return "wrong issuer";
  const aud = claims["aud"];
  if (!(aud === rule.audience || (Array.isArray(aud) && aud.includes(rule.audience)))) return "wrong audience";
  const exp = Number(claims["exp"]), nbf = Number(claims["nbf"] ?? claims["iat"]);
  if (!Number.isFinite(exp) || exp + skew < nowSec) return "expired";
  if (Number.isFinite(nbf) && nbf - skew > nowSec) return "not valid yet";
  if (String(claims["repository_id"]) !== rule.repositoryId) return "wrong repository";
  if (String(claims["repository_owner_id"]) !== rule.ownerId) return "wrong owner";
  if (claims["job_workflow_ref"] !== rule.workflowRef && claims["workflow_ref"] !== rule.workflowRef) return "wrong workflow";
  if (claims["ref"] !== "refs/heads/main") return "wrong branch";
  return null;
}

/** Splits a JWT into its parts; null when it isn't one. */
export function splitJwt(token: string): { header: Record<string, unknown>; claims: Record<string, unknown>; signed: string; sig: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return null;
  try {
    const header = JSON.parse(b64urlText(parts[0]!)) as Record<string, unknown>;
    const claims = JSON.parse(b64urlText(parts[1]!)) as Record<string, unknown>;
    if (!header || typeof header !== "object" || !claims || typeof claims !== "object") return null;
    return { header, claims, signed: `${parts[0]}.${parts[1]}`, sig: parts[2]! };
  } catch {
    return null;
  }
}

export function b64urlBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlText(s: string) {
  return new TextDecoder().decode(b64urlBytes(s));
}
