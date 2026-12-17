import { describe, expect, it } from "vitest";

import { GITHUB_ISSUER, POST_RENDER_RULE, oidcClaimsProblem, splitJwt } from "../src/lib/github-oidc";

const now = 1_800_000_000;
const good = {
  iss: GITHUB_ISSUER,
  aud: POST_RENDER_RULE.audience,
  exp: now + 300,
  nbf: now - 10,
  repository_id: POST_RENDER_RULE.repositoryId,
  repository_owner_id: POST_RENDER_RULE.ownerId,
  repository: "bbcory/ballsff",
  ref: "refs/heads/main",
  workflow_ref: POST_RENDER_RULE.workflowRef,
  job_workflow_ref: POST_RENDER_RULE.workflowRef,
};

describe("GitHub OIDC for the render job", () => {
  it("lets the real Post render run on main through", () => {
    expect(oidcClaimsProblem(good, POST_RENDER_RULE, now)).toBeNull();
  });

  it("refuses everything else", () => {
    const cases: [string, Record<string, unknown>][] = [
      ["wrong issuer", { iss: "https://evil.example" }],
      ["wrong audience", { aud: "something-else" }],
      ["expired", { exp: now - 120 }],
      ["not valid yet", { nbf: now + 600 }],
      ["wrong repository", { repository_id: "1" }],
      ["wrong owner", { repository_owner_id: "2" }],
      ["wrong workflow", { workflow_ref: "bbcory/ballsff/.github/workflows/ci.yml@refs/heads/main", job_workflow_ref: "x" }],
      ["wrong workflow", { workflow_ref: "bbcory/ballsff/.github/workflows/post-render.yml@refs/heads/evil", job_workflow_ref: "x" }],
      ["wrong branch", { ref: "refs/heads/feature" }],
      ["wrong branch", { ref: "refs/pull/1/merge" }],
    ];
    for (const [why, change] of cases) expect(oidcClaimsProblem({ ...good, ...change }, POST_RENDER_RULE, now), why).toBe(why);
  });

  it("a fork or a renamed copy with the same name but other ids is refused", () => {
    expect(oidcClaimsProblem({ ...good, repository_id: "999", repository: "bbcory/ballsff" }, POST_RENDER_RULE, now)).toBe("wrong repository");
  });

  it("splits only well-formed tokens", () => {
    const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const t = `${enc({ alg: "RS256", kid: "k" })}.${enc(good)}.c2ln`;
    expect(splitJwt(t)?.claims["aud"]).toBe(POST_RENDER_RULE.audience);
    expect(splitJwt("a.b")).toBeNull();
    expect(splitJwt("a.b.c d")).toBeNull();
    expect(splitJwt("bm90anNvbg.bm90anNvbg.c2ln")).toBeNull();
  });
});
