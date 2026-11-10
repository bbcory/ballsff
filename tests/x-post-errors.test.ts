import { describe, expect, it } from "vitest";

import { explain, imageMime, readAccountCheck, xErrorDetail } from "../src/lib/x-post";

describe("X error messages", () => {
  it("pulls X's own words out of an error body", () => {
    expect(xErrorDetail(JSON.stringify({ title: "Unsupported Authentication", detail: "Authenticating with OAuth 2.0 Application-Only is forbidden for this endpoint." }))).toBe("Authenticating with OAuth 2.0 Application-Only is forbidden for this endpoint.");
    expect(xErrorDetail(JSON.stringify({ errors: [{ message: "media type unrecognized." }] }))).toBe("media type unrecognized.");
    expect(xErrorDetail("plain text")).toBe("plain text");
  });

  it("says what to do for each failure", () => {
    expect(explain(401, "{}")).toMatch(/rejected the keys/);
    expect(explain(402, "{}")).toMatch(/needs credit/);
    expect(explain(403, JSON.stringify({ detail: "You are not allowed to create a Tweet with duplicate content." }))).toMatch(/duplicate/);
    expect(explain(403, JSON.stringify({ detail: "Your client app is not configured with the appropriate oauth1 app permissions for this endpoint." }))).toMatch(/Read and Write/);
    expect(explain(400, JSON.stringify({ detail: "Invalid media_category" }))).toBe("X didn't accept the post (400): Invalid media_category.");
    expect(explain(429, "")).toMatch(/retry/);
  });

  it("spots JPEG vs PNG from base64", () => {
    expect(imageMime("/9j/4AAQSkZJRg")).toBe("image/jpeg");
    expect(imageMime("iVBORw0KGgo")).toBe("image/png");
  });
});

describe("readAccountCheck", () => {
  it("reports a working, post-capable account", () => {
    const r = readAccountCheck(200, JSON.stringify({ data: { id: "1", username: "BBSportsApp" } }), "read-write");
    expect(r).toMatchObject({ ok: true, username: "BBSportsApp" });
    expect(r.message).toMatch(/@BBSportsApp.*can post/);
  });

  it("flags a read-only token", () => {
    const r = readAccountCheck(200, JSON.stringify({ data: { username: "BBSportsApp" } }), "read");
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/read-only/);
  });

  it("explains a refused check", () => {
    expect(readAccountCheck(401, "{}", null)).toMatchObject({ ok: false, message: expect.stringMatching(/rejected the keys/) });
  });
});
